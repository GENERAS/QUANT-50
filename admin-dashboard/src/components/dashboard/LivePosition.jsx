import React from "react";
import { Card } from "../ui.jsx";
import { patchSettings } from "../../lib/settings.js";

function fmt(n, d = 2) { const x = Number(n); return Number.isFinite(x) ? x.toFixed(d) : "-"; }

export default function LivePosition({ position, settings }) {
  const open = position;
  const mark = Number(open?.markPrice ?? open?.exitPrice ?? open?.entryPrice ?? 0);
  const entry = Number(open?.entryPrice ?? 0);
  const qty = Number(open?.qty ?? (open?.positionSizeUSD && entry ? Number(open.positionSizeUSD) / entry : 0));
  let unreal = Number(open?.netPnL ?? 0);
  if (open && Number.isFinite(mark) && Number.isFinite(entry) && Number.isFinite(qty) && qty > 0) {
    unreal = open.side === "SELL" ? (entry - mark) * qty : (mark - entry) * qty;
  }
  const pnlTone = unreal >= 0 ? "text-[#10B981]" : "text-[#EF4444]";

  return (
    <Card title="Live Open Position" className="xl:col-span-1">
      {open ? (
        <div className="space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Symbol</span><span className="mono">{open.symbol}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Side / Method</span><span className="mono">{open.side} / {open.method}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Entry Price</span><span className="mono tabular-nums">{fmt(entry, 4)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Live Mark Price</span><span className="mono tabular-nums">{fmt(mark, 4)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Unrealized PnL</span><span className={`mono tabular-nums ${pnlTone}`}>${fmt(unreal, 2)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Fee-Adj SL / TP</span><span className="mono tabular-nums">{fmt(open.stopLossPrice, 4)} / {fmt(open.takeProfitPrice, 4)}</span></div>
          <div className="text-xs text-slate-500">Targets: net SL -$2.00 / TP +$4.00</div>
          <button className="btn btn-red w-full mt-2" onClick={() => patchSettings({ commands: { panicCloseAll: true } })}>Close Position</button>
        </div>
      ) : <div className="text-sm text-slate-500">No open position.</div>}
    </Card>
  );
}


