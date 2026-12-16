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

## 3. Admin Allowlist (Locked Down)

Admin access is allowlist-only. `ADMIN_TEST_MODE_ALLOW_ANY_GOOGLE` is `false`, and `/admins/{uid}` is an audit record — it no longer grants privileges.

**The allowlist lives in two places and they must stay identical:**
1. `src/data/defaults.ts` → `PRODUCTION_ADMIN_EMAILS`
2. `firestore.rules` → `isProductionMainAdminEmail()`

To add/remove an admin:
1. Edit both lists (currently 1 email: `sylvesterjones557@gmail.com`; two slots are commented out).
2. `npm run build` and push — Vercel redeploys the frontend.
3. Publish the rules: `npx firebase deploy --only firestore:rules --project loyola-pemp`
   (or Firebase Console → Firestore → Rules → paste `firestore.rules`).

Any `/admins/{uid}` documents created during testing are now inert (they grant nothing). They can be deleted from the Firebase Console for cleanliness.
