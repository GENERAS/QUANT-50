import React, { useMemo, useState } from "react";
import { patchSettings } from "../../lib/settings.js";

function toMillis(ts) {
  if (!ts) return null;
  if (typeof ts.toDate === "function") return ts.toDate().getTime();
  if (typeof ts.seconds === "number") return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1e6);
  const ms = new Date(ts).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function ageSec(ts) {
  const ms = toMillis(ts);
  if (ms == null) return null;
  const s = Math.floor((Date.now() - ms) / 1000);
  return Number.isFinite(s) ? s : null;
}

export default function TopBanner({ settings }) {
  const [confirm, setConfirm] = useState(false);
  const hbAge = ageSec(settings?.engineHeartbeat);
  const online = hbAge != null && hbAge <= 15;
  const env = settings?.environment || "TESTNET";
  const latency = settings?.wsLatencyMs;
  const envClass = env === "MAINNET" ? "text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10" : "text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10";

  return (
    <div className="sticky top-0 z-30 border-b border-[#232A38] bg-[#0B0E14]/95 backdrop-blur">
      <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`pill ${online ? "text-[#10B981]" : "text-[#EF4444]"}`}>ENGINE: {online ? "ONLINE" : "OFFLINE"}</span>
          <span className={`pill ${envClass}`}>{env === "MAINNET" ? "LIVE MAINNET ($50 REAL CAPITAL)" : "TESTNET (SANDBOX)"}</span>
          <span className="pill text-slate-300">Mode: <span className="mono">{settings?.operationMode || "-"}</span></span>
          <span className="pill text-slate-300">Latency: <span className="mono tabular-nums">{latency == null ? "-" : `${latency}ms`}</span></span>
          <span className="pill text-slate-400">Heartbeat: <span className="mono tabular-nums">{hbAge == null ? "-" : `${hbAge}s`}</span></span>
        </div>
        <div>
          <button className="btn btn-red font-semibold" onClick={() => setConfirm(true)}>PANIC: CLOSE ALL POSITIONS</button>
        </div>
      </div>
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="card w-full max-w-md p-5">
            <div className="text-lg font-semibold text-[#EF4444]">Confirm Panic Close</div>
            <p className="mt-2 text-sm text-slate-300">This sets `commands.panicCloseAll=true` in Firestore. The engine will attempt to close all open positions.</p>
            <div className="mt-4 flex gap-2 justify-end">
              <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
              <button className="btn btn-red" onClick={async () => { await patchSettings({ commands: { panicCloseAll: true } }); setConfirm(false); }}>Confirm Panic Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
