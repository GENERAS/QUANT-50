import { useEffect, useState } from "react";

const STATUS_URL = "http://127.0.0.1:4000/api/status";
const POLL_MS = 5000;

export function useEngineStatus() {
  const [local, setLocal] = useState(null);

  useEffect(() => {
    let alive = true;
    async function poll() {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      try {
        const res = await fetch(STATUS_URL, { signal: ctrl.signal, cache: "no-store" });
        if (!res.ok) throw new Error("status_not_ok");
        const data = await res.json();
        if (alive) setLocal({ ...data, fetchedAt: Date.now() });
      } catch {
        if (alive) setLocal(null);
      } finally {
        clearTimeout(timer);
      }
    }
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => { alive = false; clearInterval(id); };
  }, []);

  return local;
}

export default useEngineStatus;
