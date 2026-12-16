# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Production Routing Crash | `server.ts` | 409 | Express 5 rejected the legacy `*` wildcard fallback route when booting in production mode. | High | Fixed | Replaced `*` with Express 5 `/{*splat}` SPA routing and an explicit JSON 404 handler for unknown `/api/*` routes. |
| Uploaded File Type Spoofing | `server.ts` | 53 | Upload checks inspected filename extensions and trusted client-supplied MIME headers. | High | Fixed | Added binary file-header validation (`%PDF-`, OOXML ZIP, and OLE2 signatures) plus an allowlisted MIME map keyed by extension. |
| Health Endpoint Error Leakage | `server.ts` | 169 | `/api/storage/health?verify=1` returned raw upstream SDK error codes and messages publicly. | Medium | Fixed | Removed raw upstream error details from the unauthenticated health response, returning only `{ configured, accessible }`. |
| Spreadsheet Formula Injection | `src/utils/reportExports.ts` | 7 | Student names, project titles, and domains starting with `=`, `+`, `-`, or `@` were written raw into Excel exports. | Medium | Fixed | Added `safeExcelText` to neutralize leading formula characters before generating `.xlsx` sheets. |
| Temporary Link Scope | `firestore.rules` & `src/context/PortalContext.tsx` | 544 / 571 | Any Admin account could list or update all `linkTokens` documents rather than only those they created. | Medium | Fixed | Scoped `linkTokens` list, create, update, and delete rules and queries to `createdByEmail == userEmail()` (plus production main admins). |
| Local GitHub `.env` Loading | `server.ts` & `package.json` | 11 / 9 | Running locally from `.env` did not load environment variables automatically, and `NODE_ENV=production` failed on Windows shells. | Medium | Fixed | Added safe `.env` loading at server startup (without overriding existing runtime variables) and switched `npm start` to `node server.ts --prod`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & S3 Secrets | `server.ts` & `.env.example` | Supabase S3 credentials are read strictly from server-side `process.env` and ignored from git via `.gitignore`; never prefixed with `VITE_`. |
| Token & RBAC Enforcement | `server.ts` | Every `/api/storage/*` request verifies the caller's Firebase Google ID token via Google's public JWKS against `loyola-pemp` and checks Firestore permissions using the caller's token. |
| Storage Path Confinement | `server.ts` | Download and signed-URL endpoints validate keys against a strict `batches/{id}/reviews/{id}/{studentId}/{file}` regex and block `..` segments. |
| Browser Rendering & Imports | `src/` | React renders all user input safely as text without raw HTML injection; roster spreadsheet parsing enforces a 10 MB file cap and 2,000-row limit. |

---

## PoC Verification

### 1. Spoofed Document Upload (`evil.pdf` containing HTML/script payload)

#### Summary
| Field | Value |
|---|---|
| Issue Type | File Type Spoofing on Upload |
| Impact | High |
| Affected File | `server.ts:53-81`, `server.ts:218-223` |
| Test Scenario | Authenticated `POST /api/storage/upload` with filename `report.pdf` and body `<html><script>alert(1)</script></html>`. |

#### How It Was Fixed
Upload validation inspects the leading bytes of the uploaded buffer against known signatures for PDF, OOXML (`.pptx`/`.docx`), and OLE2 (`.ppt`/`.doc`) and always sets `Content-Type` from a fixed allowlist rather than trusting the client upload header.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request reaches `POST /api/storage/upload` and passes Firebase Google token verification at `server.ts:183`. | Authenticated caller verified |
| 2 | Extension `.pdf` matches `ALLOWED_EXTENSIONS` at `server.ts:212`. | Extension check passes |
| 3 | `matchesExpectedSignature('pdf', file.buffer)` at `server.ts:218` checks `buffer.subarray(0, 5).toString('ascii') === '%PDF-'`. | Returns `false` and rejects with HTTP `400` before touching S3 |

#### Conclusion
**Fix Verified** — Disguised HTML or executable payloads renamed to `.pdf`, `.ppt`, `.pptx`, `.doc`, or `.docx` are rejected before storage upload.

---

### 2. Storage Path Traversal & Cross-Batch Access

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthorized File Access / Path Traversal |
| Impact | High |
| Affected File | `server.ts:46-47`, `server.ts:346-359` |
| Test Scenario | `GET /api/storage/download?path=batches/other/reviews/r1/s1/../../secret.pdf` with a signed-in non-member token. |

#### How It Was Fixed
Download endpoints validate `path` against `STORAGE_PATH_REGEX`, explicitly reject `..`, and query `batches/{batchId}/students/{studentId}` via Firestore REST API using the caller's Firebase ID token.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `STORAGE_PATH_REGEX.exec(rawPath)` and `rawPath.includes('..')` run at `server.ts:347-348`. | Traversal string rejected with HTTP `400` |
| 2 | Even for a syntactically valid key in another batch, `fetchFirestoreDocWithToken` at `server.ts:354` forwards the caller's token to Firestore. | `firestore.rules` returns `403`, blocking S3 access |

#### Conclusion
**Fix Verified** — Cross-batch file reads and path traversal attempts are blocked by regex validation and Firestore role checks before S3 is queried.

---

### 3. Production Express 5 SPA Routing Boot Check

#### Summary
| Field | Value |
|---|---|
| Issue Type | Production Server Startup Failure |
| Impact | High |
| Affected File | `package.json:9`, `server.ts:415-426` |
| Test Scenario | Build with `npm run build` and launch `npm start` (`node server.ts --prod`). |

#### How It Was Fixed
Replaced the incompatible Express 5 bare `*` route with `app.use('/api', ...)` JSON 404 handling and `app.get('/{*splat}', ...)` SPA fallback.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `npm start` executes `node server.ts --prod` (works across Windows, macOS, and Linux). | `isProduction` evaluates to `true` |
| 2 | Express registers `/api/*` handlers, `app.use('/api', ...)`, `express.static(distDir)`, and `app.get('/{*splat}', ...)`. | Server binds port `3000` without `PathError` |

#### Conclusion
**Fix Verified** — Local and production builds start cleanly and serve both the React SPA and `/api/storage/*` endpoints.
