import React, { useState } from "react";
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
  const envClass = env === "MAINNET" ? "text-red-700 border-red-200 bg-red-50" : env === "DEMO" ? "text-green-700 border-green-200 bg-green-50" : "text-amber-700 border-amber-200 bg-amber-50";
  const envLabel = env === "MAINNET" ? "LIVE MAINNET ($50 REAL CAPITAL)" : env === "DEMO" ? "BINANCE DEMO" : "TESTNET (SANDBOX)";

  return (
    <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`pill ${online ? "text-green-700 bg-green-50 border-green-200" : "text-red-700 bg-red-50 border-red-200"}`}>ENGINE: {online ? "ONLINE" : "OFFLINE"}</span>
          <span className={`pill ${envClass}`}>{envLabel}</span>
          <span className="pill text-slate-600">Mode: <span className="mono">{settings?.operationMode || "-"}</span></span>
          <span className="pill text-slate-600">Latency: <span className="mono tabular-nums">{latency == null ? "-" : `${latency}ms`}</span></span>
          <span className="pill text-slate-500">Heartbeat: <span className="mono tabular-nums">{hbAge == null ? "-" : `${hbAge}s`}</span></span>
        </div>
        <div>
          <button className="btn btn-red font-semibold" onClick={() => setConfirm(true)}>PANIC: CLOSE ALL POSITIONS</button>
        </div>
      </div>
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="card w-full max-w-md p-5">
            <div className="text-lg font-semibold text-red-600">Confirm Panic Close</div>
            <p className="mt-2 text-sm text-slate-600">This sets `commands.panicCloseAll=true` in Firestore. The engine will attempt to close all open positions.</p>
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
