import React, { useState } from "react";
import { Pie, PieChart, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { patchSettings } from "../lib/settings.js";
import { STRATEGY_IDS } from "../lib/defaults.js";
import { Card } from "../components/ui.jsx";

const COLORS = ["#3B82F6","#10B981","#F59E0B","#EF4444","#8B5CF6","#14B8A6"];

export default function AiInsightsPage({ settings, live }) {
  const [busy, setBusy] = useState(false);
  const trades = (live.trades || []).filter((t) => t.status === "CLOSED");
  const mistakes = ["SLIPPAGE_ERROR","FALSE_BREAKOUT","BAD_TIME_WINDOW","UNKNOWN"].map((k) => ({ name:k, value: trades.filter((t)=> (t.mistakeTag||"UNKNOWN")===k).length }));
  const insights = live.aiInsights || [];

  async function runCoach() {
    setBusy(true);
    try { await patchSettings({ commands: { runGeminiCoach: true } }); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <Card title="Strategy Confidence Scores (0-100)">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {STRATEGY_IDS.map((id, i) => {
            const score = Number(settings?.strategyScores?.[id]?.confidenceScore ?? 100);
            const paused = score < 40;
            return (
              <div key={id} className="card p-3">
                <div className="flex items-center justify-between text-sm"><span className="font-medium text-slate-700">{id}</span><span className={`mono font-semibold ${paused?"text-amber-600":"text-green-600"}`}>{score}</span></div>
                <div className="mt-2 h-2 rounded bg-slate-200"><div className="h-2 rounded" style={{width:`${score}%`, background: COLORS[i%COLORS.length]}} /></div>
                <div className="mt-1 text-xs">{paused ? <span className="text-amber-600">PAUSED (Learning Cooldown)</span> : <span className="text-green-600">ACTIVE</span>}</div>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Post-Mortem Mistake Breakdown">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={mistakes} dataKey="value" nameKey="name" outerRadius={100} label>
                  {mistakes.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{background:"#FFFFFF", border:"1px solid #E2E8F0", color:"#0F172A"}} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Weekly Gemini AI Coach" right={<button className="btn btn-blue" onClick={runCoach} disabled={busy}>{busy ? "Running..." : "Run Gemini Coach"}</button>}>
          <div className="space-y-3">
            {insights.length ? insights.slice(0,5).map((ins) => (
              <div key={ins.id} className="rounded border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2"><div className="mono text-xs text-slate-500">{ins.weekId || ins.id}</div><div className="text-xs text-slate-500">{ins.model}</div></div>
                <pre className="mt-2 whitespace-pre-wrap text-xs text-slate-600 overflow-auto max-h-40">{ins.recommendationsText || JSON.stringify(ins, null, 2)}</pre>
                <div className="mt-2 flex justify-end">
                  <button className="btn btn-blue" onClick={async ()=>{
                    try {
                      const parsed = JSON.parse(ins.recommendationsText || "{}");
                      const recs = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];
                      const patch = { strategyParams: {} };
                      for (const r of recs) {
                        if (!r?.method || !r?.param) continue;
                        if (["maxLossUSD","leverage","dailyLossLimitUSD"].includes(r.param)) continue;
                        patch.strategyParams[r.method] = { ...(settings?.strategyParams?.[r.method] || {}), [r.param]: r.suggestedValue };
                      }
                      if (Object.keys(patch.strategyParams).length) await patchSettings(patch);
                    } catch {}
                  }}>Apply Suggested Parameters</button>
                </div>
              </div>
            )) : <div className="text-sm text-slate-500">No AI insights yet. Click "Run Gemini Coach" (requires `GEMINI_API_KEY` in bot-engine/.env).</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}


