import React, { useMemo, useState } from "react";
import { Card } from "../components/ui.jsx";

function toCsv(rows) {
  const cols = ["openedAt","symbol","method","side","entryPrice","exitPrice","feesUSD","netPnL","status","exitReason","mistakeTag"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g,'""')}"`;
  return [cols.join(","), ...rows.map(r=>cols.map(c=>esc(r[c])).join(","))].join("\n");
}

export default function LogsPage({ settings, live }) {
  const [method, setMethod] = useState("ALL");
  const [outcome, setOutcome] = useState("ALL");
  const [symbol, setSymbol] = useState("");
  const trades = live.trades || [];
  const logs = live.systemLogs || [];
  const filtered = useMemo(() => trades.filter(t => {
    if (method !== "ALL" && t.method !== method) return false;
    if (outcome === "WIN" && !(Number(t.netPnL)>0)) return false;
    if (outcome === "LOSS" && !(Number(t.netPnL)<0)) return false;
    if (symbol && !String(t.symbol||"").toLowerCase().includes(symbol.toLowerCase())) return false;
    return true;
  }), [trades, method, outcome, symbol]);

  function exportCsv() {
    const blob = new Blob([toCsv(filtered)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "kigali-quant-trades.csv"; a.click(); URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <Card title="Trade Audit Ledger" right={<button className="btn btn-blue" onClick={exportCsv}>Export CSV</button>}>
        <div className="mb-3 grid gap-2 md:grid-cols-4">
          <select className="input" value={method} onChange={(e)=>setMethod(e.target.value)}><option value="ALL">All methods</option>{["TREND_PULLBACK","GRID","BREAKOUT","LIQUIDATION","DCA","ARBITRAGE"].map(m=><option key={m} value={m}>{m}</option>)}</select>
          <select className="input" value={outcome} onChange={(e)=>setOutcome(e.target.value)}><option value="ALL">All outcomes</option><option value="WIN">Wins</option><option value="LOSS">Losses</option></select>
          <input className="input" placeholder="Filter symbol" value={symbol} onChange={(e)=>setSymbol(e.target.value)} />
          <div className="text-xs text-slate-500 self-center mono">{filtered.length} rows</div>
        </div>
        <div className="overflow-auto">
          <table>
            <thead><tr><th>Time CAT</th><th>Symbol</th><th>Method</th><th>Entry</th><th>Exit</th><th>Fees</th><th>PnL</th><th>Reason</th><th>Mistake</th></tr></thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="mono text-xs">{t.openedAt ? new Date(t.openedAt).toLocaleString("en-GB",{timeZone:"Africa/Kigali"}) : "-"}</td>
                  <td className="mono">{t.symbol}</td><td>{t.method}</td>
                  <td className="mono tabular-nums">{t.entryPrice ?? "-"}</td><td className="mono tabular-nums">{t.exitPrice ?? "-"}</td>
                  <td className="mono tabular-nums">{t.feesUSD ?? "-"}</td>
                  <td className={`mono tabular-nums ${Number(t.netPnL||0)>=0?"text-[#10B981]":"text-[#EF4444]"}`}>{Number(t.netPnL||0).toFixed(2)}</td>
                  <td>{t.exitReason || t.status}</td><td>{t.mistakeTag || "-"}</td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan="9" className="text-slate-500">No matching trades.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Live Node.js System Console">
        <div className="max-h-[420px] overflow-auto rounded border border-slate-200 bg-slate-50 p-3 font-mono text-xs">
          {logs.map((l) => (
            <div key={l.id} className="mb-2 border-b border-[#1C2430] pb-2">
              <span className="text-slate-400">{l.timestamp || "-"}</span>{" "}
              <span className={l.level==="error"?"text-[#EF4444]":l.level==="warn"?"text-[#F59E0B]":"text-[#10B981]"}>[{l.level || "info"}]</span>{" "}
              <span className="text-slate-100">{l.message}</span>
              {l.apiWeightUsed != null && <span className="text-slate-400"> weight={l.apiWeightUsed}</span>}
            </div>
          ))}
          {!logs.length && <div className="text-slate-500">No system logs yet.</div>}
        </div>
      </Card>
    </div>
  );
}


