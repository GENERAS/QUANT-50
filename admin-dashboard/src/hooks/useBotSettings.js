import { useEffect, useState } from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { DEFAULT_SETTINGS } from "../lib/defaults.js";

export function useBotSettings(user) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user) { setSettings(null); setLoading(false); return; }
    setLoading(true);
    const ref = doc(db, "bot_settings", "control_panel");
    const unsub = onSnapshot(ref, async (snap) => {
      try {
        if (!snap.exists()) {
          await setDoc(ref, { ...DEFAULT_SETTINGS, seededAt: new Date().toISOString() }, { merge: true });
          return;
        }
        setSettings({ ...DEFAULT_SETTINGS, ...snap.data(), riskConfig: { ...DEFAULT_SETTINGS.riskConfig, ...(snap.data().riskConfig || {}) }, commands: { ...DEFAULT_SETTINGS.commands, ...(snap.data().commands || {}) } });
        setError(null);
      } catch (e) {
        setError(e);
      } finally {
        setLoading(false);
      }
    }, (e) => { setError(e); setLoading(false); });
    return () => unsub();
  }, [user]);

  return { settings, loading, error };
}

export default useBotSettings;
