import { useEffect, useMemo, useState } from "react";
import { collection, doc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../lib/firebase.js";

function todayUTC() { return new Date().toISOString().slice(0, 10); }

export function useLiveTrades(user) {
  const [daily, setDaily] = useState(null);
  const [trades, setTrades] = useState([]);
  const [aiInsights, setAiInsights] = useState([]);
  const [systemLogs, setSystemLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setDaily(null); setTrades([]); setAiInsights([]); setSystemLogs([]); setLoading(false); return; }
    setLoading(true);
    const unsubs = [];
    unsubs.push(onSnapshot(doc(db, "daily_stats", todayUTC()), (s) => setDaily(s.exists() ? s.data() : null)));
    unsubs.push(onSnapshot(query(collection(db, "trades"), orderBy("openedAt", "desc"), limit(100)), (s) => {
      setTrades(s.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false)));
    unsubs.push(onSnapshot(query(collection(db, "ai_insights"), orderBy("createdAt", "desc"), limit(20)), (s) => {
      setAiInsights(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {}));
    unsubs.push(onSnapshot(query(collection(db, "system_logs"), orderBy("timestamp", "desc"), limit(100)), (s) => {
      setSystemLogs(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {}));
    return () => unsubs.forEach((u) => u());
  }, [user]);

  const openPositions = useMemo(() => trades.filter((t) => t.status === "OPEN"), [trades]);
  return { daily, trades, openPositions, aiInsights, systemLogs, loading };
}

export default useLiveTrades;
