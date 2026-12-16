// Self-contained Vercel serverless entrypoint for the Loyola PEM API.
// Vercel's Node runtime detects a default-exported Express app and bridges
// requests to it (the original request URL, including /api/..., is preserved).
// This file intentionally has NO local imports outside api/ — Vercel does not
// bundle sibling root files into the function output.
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createRemoteJWKSet, jwtVerify } from 'jose';

function loadLocalEnvFile() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      if (!/^[A-Z0-9_]+$/i.test(key)) continue;
      if (process.env[key] !== undefined && process.env[key] !== '') continue;
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
        (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch {
    // Ignore unreadable local .env and rely on process.env
  }
}

loadLocalEnvFile();

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

// Public client config. Used as a fallback when firebase-applet-config.json is
// not present in the serverless function bundle (Vercel only ships api/ + deps).
const FALLBACK_FIREBASE_CONFIG: FirebaseAppletConfig = {
  projectId: 'loyola-pemp',
  firestoreDatabaseId: 'ai-studio-loyolapem-957c2549-e654-46f0-a199-b3cde11c5ff5',
};

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  )
);

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,80}$/;
const STORAGE_PATH_REGEX =
  /^batches\/([a-zA-Z0-9_-]{1,80})\/reviews\/([a-zA-Z0-9_-]{1,80})\/([a-zA-Z0-9_-]{1,64})\/([a-zA-Z0-9][a-zA-Z0-9._-]{0,179})$/;
const ALLOWED_EXTENSIONS = new Set(['pdf', 'ppt', 'pptx', 'doc', 'docx']);
const SAFE_MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
// Vercel serverless functions cap request bodies at ~4.5 MB. Every file upload
// is hard-capped at 3 MB regardless of review or field configuration; an env
// value may lower it but never raise it above HARD_MAX_UPLOAD_MB.
const HARD_MAX_UPLOAD_MB = 3;
const MAX_UPLOAD_MB = Math.max(
  1,
  Math.min(
    HARD_MAX_UPLOAD_MB,
    Number(process.env.MAX_UPLOAD_MB) || HARD_MAX_UPLOAD_MB
  )
);
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

// Hard storage quota per student: every document across every review of the
// review, combined. An upload that would exceed it is rejected - so a student
// can never occupy more than this per review in the bucket.
const STUDENT_QUOTA_MB = Math.max(1, Number(process.env.STUDENT_QUOTA_MB) || 4);
const STUDENT_QUOTA_BYTES = STUDENT_QUOTA_MB * 1024 * 1024;
const MAX_QUOTA_PAGES = 25;

/** Object keys are batches/{batchId}/reviews/{reviewId}/{studentId}/{file}. */
function keySegment(key: string, index: number): string {
  return key.split('/')[index] ?? '';
}

/**
 * Sums the bytes a student already occupies for ONE review. Stops as soon as the
 * running total proves the new upload cannot fit, so the common rejection is
 * cheap. Keys that would be replaced by this upload (`fieldId__` prefix) are
 * excluded because they are deleted right after a successful put.
 */
async function studentUsageBytes(
  client: S3Client,
  bucket: string,
  batchId: string,
  reviewId: string,
  studentId: string,
  incomingBytes: number,
  replacingFieldId: string,
  replacingFileName: string
): Promise<{ usedBytes: number; replacedKeys: string[]; exceeded: boolean }> {
  const prefix = `batches/${batchId}/reviews/${reviewId}/`;
  const replacePrefix = replacingFieldId ? `${replacingFieldId}__` : '';
  const legacySuffix = replacingFileName ? `_${replacingFileName}` : '';
  let usedBytes = 0;
  let token: string | undefined;
  let pages = 0;
  const replacedKeys: string[] = [];

  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        MaxKeys: 1000,
        ContinuationToken: token,
      })
    );

    for (const item of page.Contents ?? []) {
      const key = item.Key ?? '';
      if (!key) continue;
      if (!key.startsWith(prefix)) continue;
      if (keySegment(key, 0) !== 'batches' || keySegment(key, 1) !== batchId) continue;
      if (keySegment(key, 4) !== studentId) continue;
      const name = keySegment(key, 5);
      // Same form field (new key layout) or the same file name (legacy keys).
      const isReplaced =
        (replacePrefix !== '' && name.startsWith(replacePrefix)) ||
        (legacySuffix !== '' && name.endsWith(legacySuffix));
      if (isReplaced) {
        replacedKeys.push(key);
        continue;
      }
      usedBytes += Number(item.Size) || 0;
      if (usedBytes + incomingBytes > STUDENT_QUOTA_BYTES) {
        return { usedBytes, replacedKeys, exceeded: true };
      }
    }

    pages += 1;
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token && pages < MAX_QUOTA_PAGES);

  return { usedBytes, replacedKeys, exceeded: false };
}

function matchesExpectedSignature(ext: string, buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  if (ext === 'pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === 'pptx' || ext === 'docx') {
    // OOXML files are ZIP containers starting with PK\x03\x04
    return (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
      (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
    );
  }
  if (ext === 'ppt' || ext === 'doc') {
    // Legacy OLE2 compound binary signature D0 CF 11 E0 A1 B1 1A E1
    return (
      buffer.length >= 8 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0 &&
      buffer[4] === 0xa1 &&
      buffer[5] === 0xb1 &&
      buffer[6] === 0x1a &&
      buffer[7] === 0xe1
    );
  }
  return false;
}

function readFirebaseConfig(): FirebaseAppletConfig {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
    }
  } catch {
    // fall through to public fallback config
  }
  return FALLBACK_FIREBASE_CONFIG;
}

function getS3Config() {
  const endpoint = (process.env.SUPABASE_S3_ENDPOINT || '').trim();
  const region = (process.env.SUPABASE_S3_REGION || 'ap-southeast-1').trim();
  const bucket = (process.env.SUPABASE_S3_BUCKET || '').trim();
  const accessKeyId = (process.env.SUPABASE_S3_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.SUPABASE_S3_SECRET_ACCESS_KEY || '').trim();

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  const client = new S3Client({
    forcePathStyle: true,
    region,
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return { client, bucket };
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  idToken: string;
}

async function verifyFirebaseBearer(
  authHeader: string | undefined
): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;

  const cfg = readFirebaseConfig();
  if (!cfg.projectId) return null;

  try {
    const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${cfg.projectId}`,
      audience: cfg.projectId,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const verified = payload.email_verified === true;
    if (!uid || !email || !verified) return null;
    return { uid, email, idToken };
  } catch {
    return null;
  }
}

interface FirestoreFieldValue {
  stringValue?: string;
  booleanValue?: boolean;
  arrayValue?: { values?: Array<{ stringValue?: string }> };
}

interface FirestoreRestDoc {
  fields?: Record<string, FirestoreFieldValue>;
}

async function fetchFirestoreDocWithToken(
  docPath: string,
  idToken: string
): Promise<{ status: number; doc: FirestoreRestDoc | null }> {
  const cfg = readFirebaseConfig();
  const dbId = cfg.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/${docPath}`;

  const resp = await fetch(url, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (!resp.ok) {
    return { status: resp.status, doc: null };
  }

  const json = (await resp.json()) as FirestoreRestDoc;
  return { status: resp.status, doc: json };
}

function extractExtension(filename: string): string {
  const parts = filename.trim().toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function formatMegabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

/** Build the Express app with all API routes. Does not listen or serve the SPA. */
export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (preserve iframe embed compatibility for preview)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.get('/api/storage/health', async (req, res) => {
    const s3 = getS3Config();
    if (!s3) {
      res.json({ configured: false, accessible: false });
      return;
    }

    if (req.query.verify !== '1') {
      res.json({ configured: true });
      return;
    }

    try {
      await s3.client.send(
        new ListObjectsV2Command({
          Bucket: s3.bucket,
          MaxKeys: 1,
        })
      );
      res.json({ configured: true, accessible: true });
    } catch {
      res.status(502).json({
        configured: true,
        accessible: false,
      });
    }
  });

  app.post('/api/storage/upload', upload.single('file'), async (req, res) => {
    try {
      const user = await verifyFirebaseBearer(req.headers.authorization);
      if (!user) {
        res.status(401).json({ error: 'Valid Firebase Google authentication is required.' });
        return;
      }

      const s3 = getS3Config();
      if (!s3) {
        res.status(503).json({
          error:
            'Supabase S3 storage secrets are not configured on the server. Add SUPABASE_S3_ENDPOINT, SUPABASE_S3_BUCKET, SUPABASE_S3_ACCESS_KEY_ID, and SUPABASE_S3_SECRET_ACCESS_KEY in Settings -> Secrets or .env.',
        });
        return;
      }

      const batchId = String(req.body?.batchId || '').trim();
      const reviewId = String(req.body?.reviewId || '').trim();
      const studentId = String(req.body?.studentId || '').trim();
      const file = req.file;

      if (
        !SAFE_ID_REGEX.test(batchId) ||
        !SAFE_ID_REGEX.test(reviewId) ||
        !SAFE_ID_REGEX.test(studentId)
      ) {
        res.status(400).json({ error: 'Invalid batch, review, or student identifier.' });
        return;
      }

      if (!file || !file.buffer || file.size === 0) {
        res.status(400).json({ error: 'A non-empty document file is required.' });
        return;
      }

      const ext = extractExtension(file.originalname);
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: 'Unsupported file type. Only PDF, PPT, PPTX, DOC, and DOCX files are allowed.',
        });
        return;
      }

      if (!matchesExpectedSignature(ext, file.buffer)) {
        res.status(400).json({
          error: `File content does not match the ".${ext}" document format.`,
        });
        return;
      }

      // Authorize via Firestore rules using caller's Firebase ID token
      const [studentRes, reviewRes] = await Promise.all([
        fetchFirestoreDocWithToken(`batches/${batchId}/students/${studentId}`, user.idToken),
        fetchFirestoreDocWithToken(`batches/${batchId}/reviews/${reviewId}`, user.idToken),
      ]);

      if (studentRes.status !== 200 || !studentRes.doc || reviewRes.status !== 200 || !reviewRes.doc) {
        res.status(403).json({
          error: 'You are not authorized to upload files for this student and review.',
        });
        return;
      }

      const studentEmail = (studentRes.doc.fields?.email?.stringValue || '').trim().toLowerCase();
      const studentActive = studentRes.doc.fields?.active?.booleanValue === true;
      const reviewOpen = reviewRes.doc.fields?.submissionLinkOpen?.booleanValue === true;

      if (studentEmail === user.email) {
        if (!studentActive || !reviewOpen) {
          res.status(403).json({
            error: 'This review submission window is closed or your student record is inactive.',
          });
          return;
        }
      } else {
        // Non-student caller must be a portal admin: the batch owner, or any
        // allowlisted admin (root + companion admins share all admin powers).
        const [batchRes, allowlistRes] = await Promise.all([
          fetchFirestoreDocWithToken(`batches/${batchId}`, user.idToken),
          fetchFirestoreDocWithToken('adminSettings/allowlist', user.idToken),
        ]);
        const ownerUid = batchRes.doc?.fields?.ownerAdminUid?.stringValue || '';
        const ownerEmail = (batchRes.doc?.fields?.ownerAdminEmail?.stringValue || '').toLowerCase();
        const allowlisted = (
          allowlistRes.doc?.fields?.emails?.arrayValue?.values || []
        ).some((entry) => (entry.stringValue || '').trim().toLowerCase() === user.email);
        if (
          batchRes.status !== 200 ||
          (ownerUid !== user.uid && ownerEmail !== user.email && !allowlisted)
        ) {
          res.status(403).json({
            error: 'Only the matching active student or Batch Admin can upload submission files.',
          });
          return;
        }
      }

      const sanitized = file.originalname
        .replace(/[^a-zA-Z0-9._-]+/g, '_')
        .replace(/^\.+/, '')
        .slice(0, 120);
      const safeFileName = sanitized || `submission.${ext}`;
      const rawFieldId = String(req.body?.fieldId || '').trim();
      const fieldId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(rawFieldId) ? rawFieldId : '';
      const safeContentType = SAFE_MIME_BY_EXT[ext] || 'application/octet-stream';

      // Per-student storage quota (all reviews combined). A re-upload of the same
      // form field replaces its previous object, so the old bytes are excluded
      // from the check and deleted after the new object is stored.
      const usage = await studentUsageBytes(
        s3.client,
        s3.bucket,
        batchId,
        reviewId,
        studentId,
        file.size,
        fieldId,
        safeFileName
      );
      if (usage.exceeded) {
        res.status(413).json({
          error:
            `Storage limit reached: each student may store at most ${STUDENT_QUOTA_MB} MB ` +
            `per review (${formatMegabytes(usage.usedBytes)} MB already used in this review, ` +
            `this file is ${formatMegabytes(file.size)} MB). Replace or remove an earlier document, ` +
            `or upload a smaller file.`,
          quota: { usedBytes: usage.usedBytes, limitBytes: STUDENT_QUOTA_BYTES },
        });
        return;
      }

      const storagePath = `batches/${batchId}/reviews/${reviewId}/${studentId}/${
        fieldId ? `${fieldId}__` : ''
      }${Date.now()}_${safeFileName}`;

      await s3.client.send(
        new PutObjectCommand({
          Bucket: s3.bucket,
          Key: storagePath,
          Body: file.buffer,
          ContentType: safeContentType,
          ContentDisposition: `attachment; filename="${safeFileName}"`,
        })
      );

      // Free the bytes of the document this upload replaces.
      if (usage.replacedKeys.length > 0) {
        await Promise.allSettled(
          usage.replacedKeys
            .filter((key) => key !== storagePath)
            .map((key) =>
              s3.client.send(new DeleteObjectCommand({ Bucket: s3.bucket, Key: key }))
            )
        );
      }

      res.json({
        storagePath,
        downloadUrl: `/api/storage/download?path=${encodeURIComponent(storagePath)}`,
        quota: {
          usedBytes: usage.usedBytes + file.size,
          limitBytes: STUDENT_QUOTA_BYTES,
        },
      });
    } catch {
      res.status(500).json({ error: 'Document upload failed.' });
    }
  });

  app.get('/api/storage/signed-url', async (req, res) => {
    try {
      const user = await verifyFirebaseBearer(req.headers.authorization);
      if (!user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const s3 = getS3Config();
      if (!s3) {
        res.status(503).json({ error: 'Supabase S3 storage secrets are not configured.' });
        return;
      }

      const rawPath = String(req.query.path || '').trim();
      const match = STORAGE_PATH_REGEX.exec(rawPath);
      if (!match || rawPath.includes('..')) {
        res.status(400).json({ error: 'Invalid storage path.' });
        return;
      }

      const [, batchId, , studentId] = match;
      const studentRes = await fetchFirestoreDocWithToken(
        `batches/${batchId}/students/${studentId}`,
        user.idToken
      );
      if (studentRes.status !== 200) {
        res.status(403).json({ error: 'You are not authorized to access this document.' });
        return;
      }

      const url = await getSignedUrl(
        s3.client,
        new GetObjectCommand({
          Bucket: s3.bucket,
          Key: rawPath,
        }),
        { expiresIn: 120 }
      );

      res.json({ url });
    } catch {
      res.status(500).json({ error: 'Failed to generate download link.' });
    }
  });

  app.get('/api/storage/download', async (req, res) => {
    try {
      const user = await verifyFirebaseBearer(req.headers.authorization);
      if (!user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const s3 = getS3Config();
      if (!s3) {
        res.status(503).json({ error: 'Supabase S3 storage secrets are not configured.' });
        return;
      }

      const rawPath = String(req.query.path || '').trim();
      const match = STORAGE_PATH_REGEX.exec(rawPath);
      if (!match || rawPath.includes('..')) {
        res.status(400).json({ error: 'Invalid storage path.' });
        return;
      }

      const [, batchId, , studentId, fileName] = match;
      const studentRes = await fetchFirestoreDocWithToken(
        `batches/${batchId}/students/${studentId}`,
        user.idToken
      );
      if (studentRes.status !== 200) {
        res.status(403).json({ error: 'You are not authorized to download this document.' });
        return;
      }

      const obj = await s3.client.send(
        new GetObjectCommand({
          Bucket: s3.bucket,
          Key: rawPath,
        })
      );

      if (!obj.Body) {
        res.status(404).json({ error: 'File not found in storage.' });
        return;
      }

      const bytes = await obj.Body.transformToByteArray();
      const ext = extractExtension(fileName);
      const safeContentType = SAFE_MIME_BY_EXT[ext] || 'application/octet-stream';
      const safeHeaderName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '_');
      res.setHeader('Content-Type', safeContentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeHeaderName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(Buffer.from(bytes));
    } catch {
      res.status(500).json({ error: 'Download failed.' });
    }
  });

  // Unknown API endpoints return JSON 404 rather than SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Multer file-size error handler
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: `File exceeds the ${MAX_UPLOAD_MB} MB limit.` });
        return;
      }
      next(err);
    }
  );

  return app;
}

export default createApp();
