import { doc, setDoc } from "firebase/firestore";
import { db } from "./firebase.js";

export async function patchSettings(patch) {
  await setDoc(doc(db, "bot_settings", "control_panel"), patch, { merge: true });
}
