# Loyola PEM — Project Evaluation Management Portal

Department of Data Science · Loyola College, Chennai.

Academic project evaluation portal built around a `Batch → Students → Reviews` hierarchy, toggleable temporary QR/link student registration & review submission forms, private Supabase S3 document uploads (`PPT/PPTX/PDF/DOC/DOCX`), and per-batch multi-faculty rubric grading.

---

## 1. Local Development Setup (After Cloning From GitHub)

**Prerequisites:** Node.js `v20.12+` (recommended `v22+`), `npm`, and access to your `loyola-pemp` Firebase project and Supabase S3 bucket.

```bash
# 1. Install dependencies
npm install

# 2. Create your local .env file from the template (never commit .env)
cp .env.example .env
```

Edit `.env` and fill in your Supabase S3 Storage values:

```env
SUPABASE_S3_ENDPOINT=https://<project-ref>.storage.supabase.co/storage/v1/s3
SUPABASE_S3_REGION=ap-southeast-1
SUPABASE_S3_BUCKET=loyola-pem_ai_studio
SUPABASE_S3_ACCESS_KEY_ID=<your-s3-access-key-id>
SUPABASE_S3_SECRET_ACCESS_KEY=<your-s3-secret-access-key>
```

Run locally:

```bash
# Development mode (Express API + Vite on http://localhost:3000)
npm run dev

# Or build & run production server locally
npm run build
npm start
```

---

## 2. Firebase Console Configuration (`loyola-pemp`)

Client configuration in `firebase-applet-config.json` points to:
- **Project**: `loyola-pemp`
- **Firestore Database**: `ai-studio-loyolapem-957c2549-e654-46f0-a199-b3cde11c5ff5`

1. **Authentication → Sign-in method**:
   - Keep **Google** sign-in enabled with your project Support Email saved.
2. **Authentication → Settings → Authorized domains**:
   - Confirm `localhost` is listed (default) so local login at `http://localhost:3000` works, along with your deployed domain(s).
3. **Firestore Database → Rules**:
   - Publish `firestore.rules` (via Firebase Console or `firebase deploy --only firestore:rules`).

---

## 3. Admin Access (Single Admin + Invitation Transfer)

There is **exactly ONE admin at a time**. Admin access is identity-based: the signed-in Google account must equal `adminSettings/access.adminEmail` (enforced in `firestore.rules` → `currentAdminEmail()` / `isAdmin()`). `/admins/{uid}` is an audit record only — it never grants privileges.

| Item | Where it lives | Who can change it |
|---|---|---|
| **Current admin** | Firestore `adminSettings/access` → `adminEmail` (mirrored in `firestore.rules` → `currentAdminEmail()`) | Changed only by accepting an admin invitation |
| **Pending invitation** | Firestore `adminSettings/access` → `pendingInviteEmail` | Current admin, from Admin → Admin Settings in the app |
| **Bootstrap admin** | `src/data/defaults.ts` → `PRIMARY_ADMIN_EMAIL` and `firestore.rules` → `bootstrapAdminEmail()` (must be identical). Used only until `adminSettings/access` exists. | Code change + rules publish |

**To hand the admin seat to another person:**
1. Sign in as the current admin.
2. Admin → Admin Settings → enter the next admin's valid Google email → **Send Admin Invite**.
3. That person signs in with that exact Google account (Admin login). The app accepts the invitation, sets `adminSettings/access.adminEmail` to them, and the previous admin is locked out immediately (open sessions are signed out; rules reject writes at once).
4. Any other Google account trying to sign in through the admin login is rejected.

The current admin can cancel a pending invitation from Admin Settings before it is accepted.

**Staff sign-in** is separate from admin: staff can only sign in while the admin is active (`batches.adminSessionActive === true`, set on admin sign-in and cleared on admin sign-out or the "Pause Staff Login" toggle) and only for the staff profiles the admin assigned to that batch (`staffEmails`).

To change the bootstrap admin (rare):
1. Update `PRIMARY_ADMIN_EMAIL` in `src/data/defaults.ts` and `bootstrapAdminEmail()` in `firestore.rules`.
2. `npm run build` and push, then publish the rules: `npx firebase deploy --only firestore:rules --project loyola-pemp`

Any `/admins/{uid}` documents created during testing are inert (they grant nothing).
