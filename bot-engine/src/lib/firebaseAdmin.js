import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { readFileSync } from "node:fs";
import path from "node:path";

let app;

function resolveServiceAccount() {
  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || "./serviceAccountKey.json";
  const resolved = path.isAbsolute(credPath) ? credPath : path.resolve(process.cwd(), credPath);
  return JSON.parse(readFileSync(resolved, "utf8"));
}

export function initFirebaseAdmin() {
  if (getApps().length === 0) {
    app = initializeApp({ credential: cert(resolveServiceAccount()) });
  } else {
    app = getApps()[0];
  }
  return app;
}

export function getDb() {
  initFirebaseAdmin();
  return getFirestore(app);
}

export function getAuth() {
  initFirebaseAdmin();
  return getAdminAuth(app);
}

export const db = getDb();
export const auth = getAuth();

export { FieldValue, Timestamp };

export default { app: initFirebaseAdmin(), db, auth, FieldValue, Timestamp, getDb, getAuth, initFirebaseAdmin };
