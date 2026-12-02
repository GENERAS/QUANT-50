# Kigali Quant - Errors, Fixes, and Status Report

Generated: 2026-12-02 (local session)
Repo: `C:\Users\PC\kigali-quant-system`

## Scope

This report covers errors encountered during scaffold/wiring/startup/debug in this session, their causes, fixes applied, verification status, and remaining gaps/risks.

## Errors Encountered and Handling

| # | Error / Symptom | Where Observed | Root Cause | Fix Applied | Verification | Status |
|---|---|---|---|---|---|---|
| 1 | `npm install` failed with `ENOSPC` / no space left on device | `bot-engine/`, `admin-dashboard/`, `firebase/functions/` installs on `C:` | Low disk space on `C:` | Re-ran installs using npm cache on `D:` (`--cache D:\npm-cache`) | Installs completed | **Resolved** |
| 2 | `admin-dashboard` Vite/Rolldown build failure after scaffold: dependency resolution issue involving `react-router-dom@7.x` | `admin-dashboard` build/dev | `react-router-dom@7.18.7` caused Vite/Rolldown resolution failure in this environment | Pinned/downgraded to `react-router-dom@6.30.1` | `npm run build` passed after pin | **Resolved** |
| 3 | Bot engine startup crash: `TypeError: Cannot read properties of undefined (reading 'cert')` at `bot-engine/src/lib/firebaseAdmin.js` | `node src/index.js` in `bot-engine/` | ESM/CJS interop issue with `firebase-admin` import shape in this Node runtime (`admin.credential` undefined on imported object) | Patched `firebaseAdmin.js` to resolve admin export (`admin.default ?? admin`), guard missing credential API, and reuse existing app | `node --check src/lib/firebaseAdmin.js` and `node --check src/index.js` pass; startup smoke test no longer crashed on import/init path (timed out later while running, expected for long-running process) | **Resolved (import/init)**; runtime behavior still needs full env validation |
| 4 | Dashboard build failure: `Logical expressions and coalesce expressions cannot be mixed` at `src/components/dashboard/LivePosition.jsx:11` | `admin-dashboard` `npm run build` | Mixed `??` and `&&` without parentheses: `open?.qty ?? open?.positionSizeUSD && entry ? ...` | Replaced with parenthesized expression: `open?.qty ?? (open?.positionSizeUSD && entry ? Number(open.positionSizeUSD) / entry : 0)` | `npm run build` passed | **Resolved** |
| 5 | Browser showed black screen / unclear startup state | `http://localhost:5174/` | Dark theme can look blank on loading; runtime/Firestore errors were not surfaced clearly in UI | Added `ErrorBoundary` in `admin-dashboard/src/main.jsx`; added visible settings/Firestore error UI in `App.jsx`; confirmed dev server serves updated modules | Updated modules served by Vite; errors now render visibly instead of silent black screen in those cases | **Mitigated** |
| 6 | `FirebaseError: Firebase: Error (auth/invalid-api-key)` in browser console | `admin-dashboard` login/auth | `admin-dashboard/.env` had quoted values; Vite included quotes in `import.meta.env`, making Firebase API key invalid | Rewrote `admin-dashboard/.env` without quotes | Partial; revealed another env-loading issue (BOM) | **Partially resolved -> see #7** |
| 7 | `auth/invalid-api-key` persisted after quote fix; served `import.meta.env` missing `VITE_FIREBASE_API_KEY` | Vite served `/src/lib/firebase.js` | `admin-dashboard/.env` had UTF-8 BOM; Vite did not expose `VITE_FIREBASE_API_KEY` properly | Rewrote `.env` as UTF-8 without BOM (no quotes), killed stale Vite processes, restarted dev server | Served module now includes `VITE_FIREBASE_API_KEY` and full Firebase env values; `http://127.0.0.1:5174/` returns 200 | **Resolved** |
| 8 | Vite restart blocked: "Found another Vite dev process..." / port 5174 already in use (PID 1304, later 27996/1464 during restarts) | `npm run dev` / restart attempts | Existing Vite process held project lock/port; `.env` changes are not hot-reloaded by Vite | Identified PID, terminated stale process, restarted Vite on 5174 | New Vite process serving updated env confirmed | **Resolved** |

## Key Fixes / Changes Made

- `bot-engine/src/lib/firebaseAdmin.js`: ESM-safe Firebase Admin initialization.
- `admin-dashboard/src/components/dashboard/LivePosition.jsx`: fixed expression precedence; live position card wired.
- `admin-dashboard/src/main.jsx`: added React `ErrorBoundary` for visible UI crash output.
- `admin-dashboard/src/App.jsx`: added `settingsError` handling and visible loading/error states.
- `admin-dashboard/.env`: normalized to UTF-8 no-BOM, unquoted `VITE_FIREBASE_*` values.
- `bot-engine/.env`: contains `GOOGLE_APPLICATION_CREDENTIALS`, `MASTER_ENCRYPTION_KEY`, `NODE_ENV`; user-provided `GEMINI_API_KEY` added for Gemini coach (backend only).
- Removed stale `admin-dashboard/tailwind.config.js` (Tailwind v4 setup).

## Verification Run

- `npm run build` (`admin-dashboard/`) - **PASS** (chunk-size warning only).
- `node --check bot-engine/src/lib/firebaseAdmin.js` - **PASS**.
- `node --check bot-engine/src/index.js` - **PASS**.
- `node src/index.js` (`bot-engine/`, smoke test with timeout) - **no firebase-admin cert crash**; process remained running until timeout (long-running service). Full functional verification not completed.
- Vite dev server - **RUNNING** on `http://127.0.0.1:5174/`; served Firebase env includes API key.

## Still Not Verified / Potentially Unresolved

1. **Firestore rules not deployed in this session**. `firebase/firestore.rules` exists, but I did not complete `npx firebase-tools deploy --only firestore:rules` with authenticated Firebase CLI in your environment.
2. **Admin custom claim not confirmed**. `bot-engine/scripts/grantAdmin.js` exists and `npm run grant-admin -- <email>` is configured, but I did not execute it against Firebase Admin with confirmed success in-session. Without `request.auth.token.admin == true`, UI Firestore reads/writes will fail with permission errors.
3. **Post-claim token refresh required**. Even after granting claim, user must sign out/in to refresh ID token.
4. **Bot engine end-to-end runtime not validated**. Need to run `bot-engine` with valid Firebase credentials, env, and Binance Testnet connectivity; confirm WS streams, Firestore writes, command handling, and no runtime exceptions.
5. **Firebase Auth/Project config validity not externally confirmed**. The API key now loads into Vite; actual Firebase Auth sign-in depends on Firebase Console config (Email/Password enabled, authorized domains, correct project).
6. **Dashboard data paths depend on Firestore permissions/indexes/data**. Empty/permissioned collections may show empty UI; this is expected but should be validated after auth+rules+admin claim.
7. **Vite dev server launched in background by automation**. If you need logs in foreground, stop background process and run `npm run dev` in a terminal.

## Missing / Recommended Next Steps

1. **Deploy Firestore rules** (required for secure/admin-gated access):
   ```powershell
   cd C:\Users\PC\kigali-quant-system
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules
   ```
2. **Grant admin claim and refresh auth token**:
   ```powershell
   cd C:\Users\PC\kigali-quant-system\bot-engine
   npm run grant-admin -- generaskagiraneza@gmail.com
   ```
   Then sign out/in on `http://localhost:5174/`.
3. **Start bot engine and observe logs**:
   ```powershell
   cd C:\Users\PC\kigali-quant-system\bot-engine
   node src/index.js
   ```
   Confirm heartbeat/settings snapshot, no credential errors, WS connects, and commands respond.
4. **Rotate sensitive keys if exposed**. API keys/secrets were shared in chat during debugging. Rotate Firebase/Gemini keys as appropriate and update `.env` files; never commit `.env` or `serviceAccountKey.json`.
5. **Run lint/typecheck if available**. No explicit lint/typecheck scripts were identified in this pass; add or run project-standard checks before production changes.
6. **Production hardening checks** (per AGENTS/ARCHITECTURE): verify exchange-side SL/TP placement, kill-switch/cooldown behavior, idempotency lock, rate-limit guard, and that admin-dashboard has no direct Binance/private-key handling.

## Security Notes

- `admin-dashboard/.env` and `bot-engine/.env` contain secrets/config and should remain gitignored.
- `bot-engine/serviceAccountKey.json` must remain gitignored and never exposed to frontend.
- Gemini key must remain backend-only (`bot-engine/.env`); do not add `VITE_GEMINI_*`.
- Firestore `/encrypted_vault/{doc}` must remain client-inaccessible (`allow read, write: if false`).
