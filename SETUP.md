# Christmas 2026 — Event Management & Judging Platform

Transformed from the Loyola PEMP repository into the Christmas 2026 Event Management & Judging Platform (23 official events, 3 independent judge accounts, 4 roles, offline-first IndexedDB judging, live projector display, emergency controls, audit logs, and PWA).

## 1. Extract & Run Locally
1. Extract the ZIP contents into your `Christmas-2026-Event-Management-Platform` folder (replacing the old PEMP files while keeping your `.git` folder intact).
2. Install dependencies and start the dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Open `http://localhost:3000` in your browser.

## 2. Connect Firebase (₹0 Free Tier)
1. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials.
2. Update the bootstrap admin email in `.env` (`VITE_PRIMARY_ADMIN_EMAIL`) and `firestore.rules`.
3. Deploy Firestore rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

## 3. Commit to GitHub
```bash
git status
git add .
git commit -m "Refactor PEMP portal into Christmas 2026 Event Management & Judging Platform"
git push origin main
```

## 4. Before Event Day (Confirm Pending Items)
- Update the 23 official event names, descriptions, and team sizes inside **Admin -> 23 Events** from the approved Christmas Games poster.
- Configure exact scoring criteria, max marks, weights, and tie-breaking rules per event.
- Assign the 3 judge accounts (`Judge 1`, `Judge 2`, `Judge 3`) to their official events.
