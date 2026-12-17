import express, { type Request, type Response } from 'express';

// Simple in-memory login rate limiter (per IP/email) to protect against brute force
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 10 * 60 * 1000; // 10 minutes

// In-memory idempotency cache for evaluation sync acknowledgements
const processedSyncKeys = new Map<string, { syncedAtIso: string; evaluationId: string }>();

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      platform: 'Christmas 2026 Event Management & Judging Platform',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/auth/check-rate-limit', (req: Request, res: Response) => {
    const key = String(req.body?.email || req.ip || 'unknown').toLowerCase().trim();
    const record = loginAttempts.get(key);
    const now = Date.now();

    if (record && record.lockedUntil > now) {
      return res.status(429).json({
        allowed: false,
        retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000),
        message: 'Too many login attempts. Account temporarily locked.',
      });
    }

    return res.json({ allowed: true });
  });

  app.post('/api/auth/record-attempt', (req: Request, res: Response) => {
    const key = String(req.body?.email || req.ip || 'unknown').toLowerCase().trim();
    const success = Boolean(req.body?.success);
    if (success) {
      loginAttempts.delete(key);
      return res.json({ ok: true });
    }
    const existing = loginAttempts.get(key) ?? { count: 0, lockedUntil: 0 };
    const nextCount = existing.count + 1;
    const lockedUntil = nextCount >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
    loginAttempts.set(key, { count: nextCount, lockedUntil });
    return res.status(lockedUntil ? 429 : 200).json({
      attemptsRemaining: Math.max(0, MAX_ATTEMPTS - nextCount),
      locked: Boolean(lockedUntil),
    });
  });

  // Server-side idempotency verification for offline judge evaluation sync
  app.post('/api/evaluations/ack', (req: Request, res: Response) => {
    const { idempotencyKey, evaluationId } = req.body ?? {};
    if (!idempotencyKey || !evaluationId) {
      return res.status(400).json({ error: 'Missing idempotencyKey or evaluationId' });
    }
    const existing = processedSyncKeys.get(String(idempotencyKey));
    if (existing) {
      return res.json({
        acknowledged: true,
        duplicate: true,
        ...existing,
      });
    }
    const record = {
      syncedAtIso: new Date().toISOString(),
      evaluationId: String(evaluationId),
    };
    processedSyncKeys.set(String(idempotencyKey), record);
    return res.json({
      acknowledged: true,
      duplicate: false,
      ...record,
    });
  });

  return app;
}

const app = createApp();
export default app;
