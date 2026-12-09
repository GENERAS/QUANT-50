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

function errText(err, fallback) {
  const code = err?.code || "";
  if (code === "permission-denied") return "Permission denied. Sign in as admin.";
  if (code === "resource-exhausted") return "Firestore quota exceeded. Try again after quota resets.";
  if (code === "unauthenticated") return "Sign in required.";
  if (code === "unavailable" || code === "failed-precondition") return "Network or Firestore unavailable. Check connection and try again.";
  return err?.message || fallback;
}

export default function StrategiesPage({ settings, live }) {
  const [params, setParams] = useState(settings?.strategyParams || {});
  const [schedule, setSchedule] = useState(settings?.schedule || {});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState("");
  useEffect(() => { setParams(settings?.strategyParams || {}); setSchedule(settings?.schedule || {}); }, [settings]);

  async function save(key, patch, okText, failLabel) {
    setBusy(key);
    setNotice(null);
    try {
      await patchSettings(patch);
      setNotice({ type: "success", text: okText });
    } catch (err) {
      setNotice({ type: "error", text: `${failLabel}: ${errText(err, "Unknown error.")}` });
    } finally {
      setBusy("");
    }
  }

  const trades = live.trades || [];
  const byMethod = (id) => {
    const t = trades.filter(x=>x.method===id && x.status==="CLOSED");
    const pnl = t.reduce((s,x)=>s+Number(x.netPnL||0),0);
    const wins = t.filter(x=>Number(x.netPnL)>0).length;
    return { pnl, winRate: t.length ? (wins/t.length)*100 : 0, count: t.length };
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${notice.type === "success" ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-700"}`}>
          {notice.text}
        </div>
      )}
      <Card title="Orchestration Mode">
        <div className="flex flex-wrap gap-2">
          {["AUTO","MANUAL","SCHEDULED"].map((m) => (
            <button key={m} disabled={busy===`mode-${m}`} className={`btn ${settings?.operationMode===m?"btn-blue":""}`} onClick={()=>save(`mode-${m}`, {operationMode:m}, `Mode set to ${m}.`, "Could not change mode")}>{busy===`mode-${m}`?"Saving...":m}</button>
          ))}
        </div>
        {settings?.operationMode === "MANUAL" && (
          <div className="mt-3 max-w-xs">
            <label className="text-sm text-slate-500">Manual method
              <select className="input mt-1" value={settings?.manualSelectedMethod||"TREND_PULLBACK"} disabled={busy==="manual-method"} onChange={(e)=>save("manual-method", {manualSelectedMethod:e.target.value}, `Manual method set to ${e.target.value}.`, "Could not change manual method")}>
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
            <Card key={id} title={id} right={<button disabled={busy===`toggle-${id}`} className={`btn ${enabled?"btn-green":""}`} onClick={()=>save(`toggle-${id}`, {enabledMethods:{[id]:!enabled}}, `${id} ${enabled ? "disabled" : "enabled"}.`, `Could not update ${id}`)}>{busy===`toggle-${id}`?"Saving...":(enabled?"ON":"OFF")}</button>}>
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
                      const raw = e.target.value;
                      const next = { ...params, [id]: { ...p, [k]: raw === "" ? "" : (isNaN(Number(raw)) ? raw : Number(raw)) } };
                      setParams(next);
                    }} />
                  </label>
                ))}
              </div>
              <div className="mt-3 flex justify-end">
                <button disabled={busy===`params-${id}`} className="btn btn-blue" onClick={()=>save(`params-${id}`, {strategyParams:{[id]: params[id]}}, `${id} parameters saved.`, `Could not save ${id} parameters`)}>{busy===`params-${id}`?"Saving...":"Save Params"}</button>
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
            <button disabled={busy==="schedule"} className="btn btn-blue" onClick={()=>save("schedule", {schedule}, "Schedule saved.", "Could not save schedule")}>{busy==="schedule"?"Saving...":"Save Schedule"}</button>
          </div>
        </div>
      </Card>
    </div>
  );
}
