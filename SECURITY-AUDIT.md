# Loyola PEM — Security Audit

**Date:** 2026-12-16
**Target:** https://loyola-pemp.vercel.app (Vercel) + Firebase project `loyola-pemp`
**Method:** source review of every trust boundary + live unauthenticated attack attempts against production
**Result:** no authentication bypass, no unauthorised data read, no token forgery. 3 issues fixed in this pass; 9 hardening items remain.

---

## 1. Architecture / trust boundaries

```
Browser (React SPA)
 ├─ Firebase Auth .......... Google popup only, ID token (1 h)
 ├─ Firestore (client SDK) .. ALL authorization enforced by firestore.rules
 └─ /api/storage/* .......... Express (api/index.ts) → Supabase S3
                               auth = Firebase ID token verified with Google JWKS,
                               then re-checked against Firestore rules using the
                               caller's own token (no service account on the server)
```

Two independent authorization layers, both keyed to the same identity:

| Layer | Enforced by | Bypassable by client? |
|---|---|---|
| Data reads/writes | `firestore.rules` (server-side) | No |
| File upload/download | `api/index.ts` JWT verify + Firestore rules re-check | No |
| Admin UI visibility | React state | Yes — irrelevant, rules still deny |

Client-side role checks (`isAdminAccount`, `isRootAdminAccount`) are cosmetic only. Verified: every data path is re-authorised in rules.

---

## 2. Live attack attempts (unauthenticated, against production)

| # | Attack | Result |
|---|---|---|
| 1 | `GET /api/storage/download?path=…` no token | **401** |
| 2 | `GET /api/storage/signed-url?path=…` no token | **401** |
| 3 | `POST /api/storage/upload` no token | **401** |
| 4 | Forged JWT (`alg: none`) | **403** |
| 5 | Path traversal `../../.env`, `batches/b/../../x/…` | **400 / 401** (regex, no `..`) |
| 6 | 6 MB unauth upload (memory DoS) | **413** |
| 7 | `PUT/DELETE/PATCH` on API | **404** |
| 8 | `TRACE` | **405** |
| 9 | CORS from `https://evil.example` | **no `Access-Control-Allow-Origin`** |
| 10 | OPTIONS preflight | **404** |
| 11 | Anonymous Firebase sign-up | **400 `ADMIN_ONLY_OPERATION`** (provider disabled) |
| 12 | Email/password sign-up as root admin address | **400 `EMAIL_EXISTS`** (see F11) |
| 13 | Unauth Firestore `batches` list | **403 PERMISSION_DENIED** |
| 14 | Unauth `batches/{id}/students/{id}` | **403** |
| 15 | Unauth `adminSettings/access` | **403** |
| 16 | Unauth `linkTokens/{token}` | **404** (rule is public — token is the secret, 28 chars / 168 bits) |
| 17 | Unauth `portalConfig/public` | **200** — intended public metadata only |
| 18 | Static probes `/.env`, `/firestore.rules`, `/server.ts`, `/package.json`, `/api/index.ts` | **404 / SPA HTML** — no source or secret leak |
| 19 | Source maps in production bundle | **none shipped** |
| 20 | Secrets in git history (`git log --all -- .env`) | **never committed** |

**Could not be broken:** anonymous data access, IDOR across students, cross-batch access, rule bypass, ID-token forgery, traversal, open CORS, secret disclosure.

---

## 3. Findings

Severity: **H** = exploit path to harm, **M** = meaningful risk / cost, **L** = hardening.

| ID | Sev | Finding | Status |
|---|---|---|---|
| F1 | **H** | Student-controlled `uploadedFiles[].downloadUrl` could redirect staff to attacker-controlled vendor-hosted content. | **FIXED** — the client never navigates to student-controlled URLs; downloads go through the authenticated storage-path API. Firestore rules also anchor file paths to the submission's batch/review/student prefix |
| F2 | **M** | `auditLogs` `create` had **no `isAdmin()` check** — any verified Google account could forge audit entries (log integrity). | **FIXED** — `isAdmin()` added; rules deployed |
| F3 | **L** | Admin upload authorization could drift from the portal's role model. | **FIXED** — `/api/storage/upload` requires the exact current admin email in `adminSettings/access` (bootstrap fallback only on a genuine 404); Google provider is verified server-side |
| F4 | **M** | No upload quota. A signed-in student can loop uploads; keys are `Date.now()_name` so objects are never overwritten → storage grows with every upload. | **ACCEPTED** — every file upload is hard-capped at **3 MB** (API multer limit + client clamp + review-builder clamp; env can only lower it). No cumulative quota by product decision. Residual risk: many small uploads, bounded only by the 3 MB × uploads ceiling — revisit with a per-student bucket counter if storage cost matters |
| F5 | **M** | `GET /api/storage/health?verify=1` could issue a real `ListObjectsV2` to S3 without authorization. | **FIXED** — valid Google ID token + exact current-admin check required before the billable probe |
| F6 | **M** | No CSP / no framing protection on the SPA (admin console could be clickjacked). | **PARTIAL** — `X-Frame-Options: SAMEORIGIN` added in `vercel.json`; full CSP still open |
| F7 | **M** | Admin transfer metadata was readable to all verified users. | **FIXED** — access doc reads are limited to the current admin, pending invitee, or bootstrap admin when the doc does not exist; role resolution fails closed if the read is denied |
| F8 | **M** | `xlsx@0.18.5` — prototype pollution + ReDoS, **no npm fix available**. Reached through admin CSV/XLSX import. | **OPEN** — use SheetJS ≥ 0.20.2 from `cdn.sheetjs.com`, or accept CSV only |
| F9 | **L-M** | Staff could submit marks above the allowed review total. | **PARTIAL** — Firestore rules enforce `totalMarks <= maxMarks` and `maxMarks == review.totalMaxMarks`; criterion-by-criterion score values are not fully cross-validated against the rubric |
| F10 | **L** | A student could put another student's object path in their `uploadedFiles` metadata. | **FIXED** — Firestore validates up to 10 file paths and anchors each to `batches/{batchId}/reviews/{reviewId}/{studentId}/` |
| F11 | **L** | Firebase email enumeration: `accounts:signUp` returns `EMAIL_EXISTS` for the root admin. | **OPEN** — enable *Email enumeration protection* in Firebase Console → Authentication → Settings |
| F12 | **L** | Review reads by ID were allowed to any verified Google user when a review was open/published. | **FIXED** — student review reads require the exact matching open review link token; admins/staff retain scoped access |
| F13 | **L** | Live Supabase S3 keys sit in plaintext in `E:\LOYOLA-PEM\.env` (gitignored, never committed) with full bucket read/write. | **OPEN** — rotate after any screen-share/recording; scope the key to this bucket |

---

## 4. What is correct (keep it that way)

- `isAdmin()` = verified Google identity equal to `adminSettings/access.adminEmail` (bootstrap fallback until that document exists). There is exactly one admin; `/admins/{uid}` is audit-only.
- Admin transfer is single-seat: current admin stages an invite, invited Google account claims it on sign-in, previous admin is locked out. No test-mode backdoor exists.
- ID tokens verified with Google JWKS, `issuer`, `audience`, `email_verified === true`, and Firebase `sign_in_provider == google.com`; `sub`+`email` required.
- Uploads: extension allowlist + **magic-byte** check (PDF `%PDF-`, OOXML `PK`, OLE2 `D0CF11E0`), 3 MB cap, `ContentType`/`ContentDisposition` forced from the extension map, filename sanitised to `[A-Za-z0-9._-]`.
- Downloads are proxied with `attachment` + `nosniff`; signed URLs expire in 120 s and are never persisted.
- Storage path regex anchors batch/review/student IDs to `[A-Za-z0-9_-]{1,80}` and rejects `..`.
- Students can only touch their own active student/submission docs (`email == userEmail()`), only while the registration/review window is open, and only the `affectedKeys` whitelist.
- Staff access also requires the current admin's short-lived Firestore session lease (3m TTL, renewed every 60s); a closed/crashed admin client cannot leave staff access enabled indefinitely.
- Evaluations cannot be edited by staff after `status == 'Submitted'`; `facultyId`/`facultyEmail` are immutable.
- React escaping everywhere; **no `dangerouslySetInnerHTML`**, no `innerHTML`, no `localStorage` token storage.
- HSTS preload, `nosniff`, `x-powered-by` disabled, `Cache-Control: no-store` on `/api/*`.

---

## 5. Recommended next steps (priority order)

1. **F8** replace or safely isolate the vulnerable `xlsx@0.18.5` parser. No compatible, vulnerability-free npm replacement was confirmed; keep spreadsheet imports under review and use trusted files only.
2. **F6** add a tested CSP (carefully allow Firebase, Google auth, Supabase, fonts, and required inline styles/scripts).
3. **F9** validate each `criterionScores` value against its corresponding rubric criterion (total/max consistency is already enforced).
4. **F11/F13** enable Firebase email-enumeration protection and rotate/scope Supabase S3 credentials as appropriate.

## 6. Re-run this audit

```powershell
# unauthenticated surface
Invoke-WebRequest https://loyola-pemp.vercel.app/api/storage/health -UseBasicParsing
# firestore rules (expect 403 on batches)
Invoke-WebRequest "https://firestore.googleapis.com/v1/projects/loyola-pemp/databases/ai-studio-loyolapem-957c2549-e654-46f0-a199-b3cde11c5ff5/documents/batches" -UseBasicParsing
npm audit --omit=dev
```
