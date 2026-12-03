import React, { useEffect, useState } from "react";
import { patchSettings } from "../lib/settings.js";
import { STRATEGY_IDS } from "../lib/defaults.js";
import { Card } from "../components/ui.jsx";

const DESCS = {
  TREND_PULLBACK: "EMA200 + RSI pullback in strong trend",
  GRID: "Sideways range grid (SOL/USDT, small notional)",
  BREAKOUT: "Bollinger squeeze breakout",
  LIQUIDATION: "Liquidation cascade fade",
  DCA: "3x safety-order DCA (SOL/USDT)",
  ARBITRAGE: "Delta-neutral funding/triangular (safe hold until wired)",
};

export default function StrategiesPage({ settings, live }) {
  const [params, setParams] = useState(settings?.strategyParams || {});
  const [schedule, setSchedule] = useState(settings?.schedule || {});
  useEffect(() => { setParams(settings?.strategyParams || {}); setSchedule(settings?.schedule || {}); }, [settings]);

  const trades = live.trades || [];
  const byMethod = (id) => {
    const t = trades.filter(x=>x.method===id && x.status==="CLOSED");
    const pnl = t.reduce((s,x)=>s+Number(x.netPnL||0),0);
    const wins = t.filter(x=>Number(x.netPnL)>0).length;
    return { pnl, winRate: t.length ? (wins/t.length)*100 : 0, count: t.length };
  };

  return (
    <div className="space-y-4">
      <Card title="Orchestration Mode">
        <div className="flex flex-wrap gap-2">
          {["AUTO","MANUAL","SCHEDULED"].map((m) => (
            <button key={m} className={`btn ${settings?.operationMode===m?"btn-blue":""}`} onClick={()=>patchSettings({operationMode:m})}>{m}</button>
          ))}
        </div>
        {settings?.operationMode === "MANUAL" && (
          <div className="mt-3 max-w-xs">
            <label className="text-sm text-slate-500">Manual method
              <select className="input mt-1" value={settings?.manualSelectedMethod||"TREND_PULLBACK"} onChange={(e)=>patchSettings({manualSelectedMethod:e.target.value})}>
                {STRATEGY_IDS.map((id)=><option key={id} value={id}>{id}</option>)}
              </select>
            </label>
          </div>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        {STRATEGY_IDS.map((id) => {
          const stats = byMethod(id);
          const p = params[id] || {};
          const enabled = !!settings?.enabledMethods?.[id];
          const score = settings?.strategyScores?.[id] || {};
          return (
            <Card key={id} title={id} right={<button className={`btn ${enabled?"btn-green":""}`} onClick={()=>patchSettings({enabledMethods:{[id]:!enabled}})}>{enabled?"ON":"OFF"}</button>}>
              <div className="text-xs text-slate-500 mb-3">{DESCS[id]}</div>
              <div className="mb-3 flex flex-wrap gap-2 text-xs">
                <span className={`pill mono ${stats.pnl>=0?"bg-green-50 text-green-700 border-green-200":"bg-red-50 text-red-700 border-red-200"}`}>PnL ${stats.pnl.toFixed(2)}</span>
                <span className={`pill mono ${stats.winRate>=50?"bg-blue-50 text-blue-700 border-blue-200":"bg-amber-50 text-amber-700 border-amber-200"}`}>Win {stats.winRate.toFixed(1)}%</span>
                <span className="pill mono bg-violet-50 text-violet-700 border-violet-200">Conf {Number(score.confidenceScore ?? 100)}</span>
                <span className={`pill ${Number(score.confidenceScore ?? 100) < 40 ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-green-50 text-green-700 border-green-200"}`}>{Number(score.confidenceScore ?? 100) < 40 ? "PAUSED" : "ACTIVE"}</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(p).map(([k,v]) => (
                  <label key={k} className="text-xs text-slate-500">{k}
                    <input className="input mt-1" value={v} onChange={(e)=>{
                      const val = e.target.type === "number" ? Number(e.target.value) : e.target.value;
                      const raw = e.target.value;
                      const next = { ...params, [id]: { ...p, [k]: raw === "" ? "" : (isNaN(Number(raw)) ? raw : Number(raw)) } };
                      setParams(next);
                    }} />
                  </label>
                ))}
              </div>
              <div className="mt-3 flex justify-end">
                <button className="btn btn-blue" onClick={()=>patchSettings({strategyParams:{[id]: params[id]}})}>Save Params</button>
              </div>
            </Card>
          );
        })}
      </div>

      <Card title="Africa/Kigali (CAT / UTC+2) Schedule">
        <div className="space-y-2">
          {Object.entries(schedule).map(([window, method], idx) => (
            <div key={`${window}-${idx}`} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
              <input className="input mono" value={window} onChange={(e)=>{ const entries=Object.entries(schedule); entries[idx]=[e.target.value, entries[idx][1]]; setSchedule(Object.fromEntries(entries)); }} />
              <select className="input" value={method} onChange={(e)=>{ const entries=Object.entries(schedule); entries[idx]=[entries[idx][0], e.target.value]; setSchedule(Object.fromEntries(entries)); }}>
                {STRATEGY_IDS.map((id)=><option key={id} value={id}>{id}</option>)}
              </select>
              <button className="btn btn-red" onClick={()=>{ const entries=Object.entries(schedule).filter((_,i)=>i!==idx); setSchedule(Object.fromEntries(entries)); }}>Remove</button>
            </div>
          ))}
          <div className="flex gap-2">
            <button className="btn" onClick={()=>setSchedule({...schedule, "00:00-00:00":"GRID"})}>Add Block</button>
            <button className="btn btn-blue" onClick={()=>patchSettings({schedule})}>Save Schedule</button>
          </div>
        </div>
      </Card>
    </div>
  );
}

