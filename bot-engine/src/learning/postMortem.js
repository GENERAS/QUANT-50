import { getDb } from "../lib/firebaseAdmin.js";

export function tagMistake(trade = {}) {
  const signal = trade.signal || {};
  const result = trade.result || trade;
  const closeContext = trade.closeContext || result.closeContext || {};
  const expectedEntry = Number(signal.entryPrice ?? trade.entryPrice ?? 0);
  const fillPrice = Number(closeContext.fillPrice ?? result.entryPrice ?? trade.entryPrice ?? 0);
  const slippagePct = expectedEntry > 0 ? Math.abs(fillPrice - expectedEntry) / expectedEntry * 100 : 0;
  if (slippagePct > 0.15) return "SLIPPAGE_ERROR";
  const openedAtMs = trade.openedAtMs || (trade.openedAt ? new Date(trade.openedAt).getTime() : null);
  const closedAtMs = trade.closedAt ? new Date(trade.closedAt).getTime() : Date.now();
  const durationMs = closeContext.durationMs ?? (openedAtMs ? closedAtMs - openedAtMs : null);
  if (durationMs != null && durationMs < 5 * 60 * 1000) return "FALSE_BREAKOUT";
  const h = new Date(closedAtMs).getUTCHours();
  if (h >= 13 && h <= 16) return "BAD_TIME_WINDOW";
  return closeContext.reason || trade.exitReason || "UNKNOWN";
}

export async function recordPostMortem(trade) {
  const mistakeTag = trade.mistakeTag || tagMistake(trade);
  const ref = getDb().collection("trades").doc(String(trade.orderId));
  await ref.set({ ...trade, mistakeTag, updatedAt: new Date().toISOString() }, { merge: true });
  return { ...trade, mistakeTag };
}

export function computeConfidenceScore(trades = []) {
  const last = trades.slice(-20);
  if (!last.length) return 100;
  const wins = last.filter((t) => Number(t.netPnL || 0) > 0).length;
  const avgPnl = last.reduce((s, t) => s + Number(t.netPnL || 0), 0) / last.length;
  let score = 50 + (wins / last.length) * 40 + Math.max(-20, Math.min(10, avgPnl * 5));
  return Math.max(0, Math.min(100, Math.round(score)));
}

export default { tagMistake, recordPostMortem, computeConfidenceScore };
