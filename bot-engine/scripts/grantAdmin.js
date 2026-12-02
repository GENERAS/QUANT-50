import "dotenv/config";
import { initFirebaseAdmin, getAuth } from "../src/lib/firebaseAdmin.js";

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/grantAdmin.js <email>");
  process.exit(1);
}

try {
  initFirebaseAdmin();
  const auth = getAuth();
  const user = await auth.getUserByEmail(email);
  await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: true });
  console.log(`Granted admin claim to ${email} (uid=${user.uid})`);
  process.exit(0);
} catch (err) {
  console.error(`Failed to grant admin claim: ${err?.message || err}`);
  process.exit(1);
}
