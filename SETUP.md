# Loyola PEM — Project Evaluation Management Portal Setup

Department of Data Science · Loyola College, Chennai.

Permanent academic project evaluation portal built around a `Batch → Students → Reviews` hierarchy, toggleable temporary QR/link student registration & review submission forms, Firebase Storage document uploads (`PPT/PPTX/PDF/DOC/DOCX`), and multi-faculty rubric grading.

## 1. Local Development

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # produces dist/
npm run lint       # eslint + tsc checks
```

The app uses `firebase-applet-config.json` (public client Firebase config; security is enforced by `firestore.rules` and `storage.rules`).

## 2. Firebase Console Setup (One-Time)

Project: `smartpresence-4011d`.
Named Firestore Database: `ai-studio-loyolapem-957c2549-e654-46f0-a199-b3cde11c5ff5`.

1. **Authentication → Sign-in method**:
   - Enable **Google** sign-in.
   - Add `localhost` and your deployed domain under **Authentication → Settings → Authorized domains**.
2. **Firestore Database**:
   - Confirm named database `ai-studio-loyolapem-957c2549-e654-46f0-a199-b3cde11c5ff5` exists in native mode.
3. **Firebase Storage (Required for Student PPT/PDF/DOC Uploads)**:
   - Open **Storage** in Firebase Console and click **Get Started** to initialize the default bucket (`smartpresence-4011d.firebasestorage.app`).
   - Deploy both Firestore and Storage rules using Firebase CLI:
     ```bash
     npm install -g firebase-tools
     firebase login
     firebase deploy --only firestore:rules,storage
     ```
4. **Primary Admin Account**:
   - Sign in via Google using `sylvesterjones557@gmail.com` (`PRIMARY_ADMIN_EMAIL` in `src/data/defaults.ts` and `firestore.rules`).
   - On first sign-in, `/admins/{uid}`, `portalConfig/public`, and `facultyDirectory/current` are initialized automatically.
5. **Faculty Panel**:
   - Add up to 7 faculty evaluators (`f1`–`f7`) under **Faculty Panel** with their official `@loyolacollege.edu` Google email addresses (default designation: `Assistant Professor`).

## 3. Security Notes

- Students do not have an always-on student portal; they can only access `?link=TOKEN` temporary forms when the Admin turns the specific registration or review link **ON**.
- Student `Name` and `Reg. No.` are prefilled from the Admin-managed batch roster and locked read-only.
- Storage uploads restrict document types to `.pdf`, `.ppt`, `.pptx`, `.doc`, `.docx` up to 25 MB.
