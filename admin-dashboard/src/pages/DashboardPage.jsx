import React, { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { patchSettings } from "../lib/settings.js";
import { Card, Stat } from "../components/ui.jsx";
import LivePosition from "../components/dashboard/LivePosition.jsx";

function fmt(n, d=2) { const x = Number(n); return Number.isFinite(x) ? x.toFixed(d) : "-"; }

function fmtHeartbeat(ts) {
  if (!ts) return "-";
  const ms = typeof ts.toDate === "function" ? ts.toDate().getTime()
    : typeof ts.seconds === "number" ? ts.seconds * 1000
    : new Date(ts).getTime();
  return Number.isFinite(ms) ? new Date(ms).toLocaleTimeString() : "-";
}

export default function DashboardPage({ settings, live, engineStatus }) {
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const daily = live.daily || {};
  const trades = live.trades || [];
  const open = live.openPositions?.[0];
  const pnl = Number(daily.netPnL || 0);
  const kill = Number(settings?.riskConfig?.dailyLossLimitUSD || 6);
  const lossUsed = Math.max(0, Math.min(kill, Math.abs(Math.min(0, pnl))));
  const winRate = daily.tradesCount ? (Number(daily.winsCount || 0) / Number(daily.tradesCount || 1)) * 100 : 0;
  const closed = trades.filter((t) => t.status === "CLOSED");
  const grossProfit = closed.filter(t=>Number(t.netPnL)>0).reduce((s,t)=>s+Number(t.netPnL||0),0);
  const grossLoss = Math.abs(closed.filter(t=>Number(t.netPnL)<0).reduce((s,t)=>s+Number(t.netPnL||0),0));
  const pf = grossLoss ? (grossProfit/grossLoss) : grossProfit > 0 ? 99 : 0;
  const equity = [...closed].reverse().reduce((acc, t, i) => {
    const prev = acc[i-1]?.equity ?? 50;
    const equity = prev + Number(t.netPnL || 0);
    acc.push({ name: new Date(t.closedAt || t.openedAt || Date.now()).toLocaleDateString(), equity: Number(equity.toFixed(2)) });
    return acc;
  }, []);
  const activeMethod = settings?.operationMode === "MANUAL" ? settings?.manualSelectedMethod : (settings?.operationMode === "SCHEDULED" ? "SCHEDULED" : "AUTO");
  const localOnline = !!engineStatus && (nowMs - Number(engineStatus.fetchedAt || 0) < 15000);
  const heartbeatText = localOnline ? "Live (local)" : fmtHeartbeat(settings?.engineHeartbeat);

  return (
    <div className="space-y-4">
      <Card title="Master Control Bar" right={<span className="rounded-full bg-slate-900 px-2.5 py-1 text-xs font-medium text-white">Control Plane</span>}>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button className={`btn ${settings?.botEnabled ? "btn-green" : "bg-slate-900 border-slate-900 text-white hover:bg-slate-800"}`} onClick={() => patchSettings({ botEnabled: !settings?.botEnabled })}>{settings?.botEnabled ? "BOT ON" : "BOT OFF"}</button>
            {["AUTO","MANUAL","SCHEDULED"].map((m) => {
              const active = settings?.operationMode===m;
              const cls = m==="AUTO"?"btn-blue":m==="MANUAL"?"bg-amber-50 border-amber-200 text-amber-700":"bg-violet-50 border-violet-200 text-violet-700";
              return <button key={m} className={`btn ${active ? cls : ""}`} onClick={() => patchSettings({ operationMode: m })}>{m}</button>;
            })}
          </div>
          <div className="text-xs text-slate-500">Engine heartbeat: <span className="mono rounded bg-slate-900 px-1.5 py-0.5 text-white">{heartbeatText}</span></div>
        </div>
      </Card>

      <div className="grid-kpi">
        <Stat label="Wallet Balance" value={`$${fmt(settings?.walletBalanceUSDT,2)}`} sub={`BNB fees: ${fmt(settings?.bnbFeeBalance,4)}`} tone="dark" />
        <Stat label="Today's Net PnL" value={`${pnl>=0?"+":"-"}$${fmt(Math.abs(pnl),2)}`} tone={pnl>=0?"green":"red"} sub={<div><div className="mb-1 text-slate-500">Kill-switch used ${fmt(lossUsed,2)} / ${fmt(kill,2)}</div><div className="h-2 rounded bg-slate-200"><div className={`h-2 rounded ${lossUsed/kill>0.66?"bg-red-500":lossUsed/kill>0.33?"bg-amber-500":"bg-green-500"}`} style={{width:`${(lossUsed/kill)*100}%`}}/></div></div>} />
        <Stat label="Win Rate / Profit Factor" value={`${fmt(winRate,1)}%`} sub={`PF ${fmt(pf,2)}`} tone={winRate>=50?"green":"amber"} />
        <Stat label="Active Strategy Brain" value={activeMethod} sub={settings?.operationMode==="AUTO" ? "Regime-selected highest confidence" : "Operator controlled"} tone="amber" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <LivePosition position={open} settings={settings} />

        <Card title="$50.00 Equity Curve" className="xl:col-span-2">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={equity.length ? equity : [{name:"Start", equity:50}]}>
                <defs><linearGradient id="eq" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#16A34A" stopOpacity={0.25}/><stop offset="95%" stopColor="#16A34A" stopOpacity={0}/></linearGradient></defs>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={12} />
                <YAxis stroke="#64748B" fontSize={12} domain={["dataMin - 1", "dataMax + 1"]} />
                <Tooltip contentStyle={{background:"#FFFFFF", border:"1px solid #E2E8F0", color:"#0F172A"}} />
                <Area type="monotone" dataKey="equity" stroke="#16A34A" fill="url(#eq)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Recent Trades">
        <div className="overflow-auto">
          <table>
            <thead><tr><th>Time (CAT)</th><th>Symbol</th><th>Method</th><th>Side</th><th>Net PnL</th><th>Status</th></tr></thead>
            <tbody>
              {trades.slice(0,8).map((t) => (
                <tr key={t.id}>
                  <td className="mono text-xs">{t.openedAt ? new Date(t.openedAt).toLocaleString("en-GB", { timeZone:"Africa/Kigali" }) : "-"}</td>
                  <td className="mono">{t.symbol}</td><td>{t.method}</td><td className="mono">{t.side}</td>
                  <td className={`mono tabular-nums ${Number(t.netPnL||0)>=0?"text-[#10B981]":"text-[#EF4444]"}`}>${fmt(t.netPnL,2)}</td>
                  <td>{t.status}</td>
                </tr>
              ))}
              {!trades.length && <tr><td colSpan="6" className="text-slate-500">No trades yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}



