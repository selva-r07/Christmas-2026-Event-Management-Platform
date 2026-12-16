# Loyola PEM — Project Evaluation Management Portal Setup

Department of Data Science · Loyola College, Chennai.

Permanent academic project evaluation portal built around a `Batch → Students → Reviews` hierarchy, toggleable temporary QR/link student registration & review submission forms, private Supabase S3 document uploads (`PPT/PPTX/PDF/DOC/DOCX`), and per-batch multi-faculty rubric grading.

## 1. Local Development

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # produces dist/
npm run lint       # eslint + tsc checks
```

The app uses `firebase-applet-config.json` (public client Firebase config; security is enforced by `firestore.rules` and server-side Firebase token verification for `/api/storage/*`).

## 2. Firebase & Supabase S3 Setup (One-Time)

Project: `loyola-pemp`.
Named Firestore Database: `ai-studio-loyolapem-957c2549-e654-46f0-a199-b3cde11c5ff5`.

1. **Authentication → Sign-in method**:
   - Enable **Google** sign-in and configure the **Support email for project**.
   - Add `localhost` and your AI Studio / deployed domains under **Authentication → Settings → Authorized domains**.
2. **Firestore Database & Security Rules**:
   - Confirm named database `ai-studio-loyolapem-957c2549-e654-46f0-a199-b3cde11c5ff5` exists in native mode.
   - Publish `firestore.rules` in Firebase Console (**Firestore Database → Rules**) or via Firebase CLI:
     ```bash
     npm install -g firebase-tools
     firebase login
     firebase deploy --only firestore:rules
     ```
3. **Supabase S3 Storage (Server-Side Secrets)**:
   - Configure `SUPABASE_S3_ENDPOINT`, `SUPABASE_S3_REGION`, `SUPABASE_S3_BUCKET`, `SUPABASE_S3_ACCESS_KEY_ID`, and `SUPABASE_S3_SECRET_ACCESS_KEY` in AI Studio **Settings → Secrets**.
4. **Primary Admin Account**:
   - Sign in via Google (`sylvesterjones557@gmail.com` or any testing Google account while testing mode is active).
5. **Per-Batch Staff Panel**:
   - Inside each batch's Admin Workspace, add up to 7 faculty evaluators (`f1`–`f7`) with their Google email addresses.

## 3. Security Notes

- Students do not have an always-on student portal; they can only access `?link=TOKEN` temporary forms when the Admin turns the specific registration or review link **ON**.
- Student `Name` and `Reg. No.` are prefilled from the Admin-managed batch roster and locked read-only.
- Storage uploads restrict document types to `.pdf`, `.ppt`, `.pptx`, `.doc`, `.docx` up to 25 MB.
