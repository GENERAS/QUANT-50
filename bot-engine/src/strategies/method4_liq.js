export default {
  id: "LIQUIDATION",
  defaultSymbol: "BTC/USDT",
  evaluate(marketState, params = {}, riskConfig = {}) {
    const liqs = marketState?.allLiquidations || marketState?.liquidations || [];
    const now = Date.now();
    const recent = liqs.filter((l) => now - Number(l.ts || 0) <= 10_000);
    const notional = recent.reduce((s, l) => s + Number(l.notional || 0), 0);
    if (notional < Number(params.minNotional ?? 15_000_000)) return { action: "HOLD", reason: "no_liq_spike" };
    const ind = marketState?.indicators;
    const candles = marketState?.candles || [];
    const last = candles[candles.length - 1];
    if (!last || !ind) return { action: "HOLD", reason: "no_candle" };
    const wickPct = ((last.high - last.low) / Math.max(last.close, 1e-9)) * 100;
    if (wickPct < Number(params.minWickPct ?? 1.2)) return { action: "HOLD", reason: "wick_small" };
    const symbol = params.symbol || marketState.symbol || this.defaultSymbol;
    const sellLiq = recent.filter((l) => l.side === "SELL").reduce((s,l)=>s+Number(l.notional||0),0);
    const buyLiq = recent.filter((l) => l.side === "BUY").reduce((s,l)=>s+Number(l.notional||0),0);
    if (sellLiq > buyLiq) {
      return { action: "BUY", symbol, marginUSD: Number(riskConfig.marginUSD ?? 10), leverage: Number(riskConfig.leverage ?? 20), slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: 3.0, reason: "liq_cascade_rebound_long" };
    }
    if (buyLiq > sellLiq) {
      return { action: "SELL", symbol, marginUSD: Number(riskConfig.marginUSD ?? 10), leverage: Number(riskConfig.leverage ?? 20), slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: 3.0, reason: "liq_cascade_rebound_short" };
    }
    return { action: "HOLD", reason: "liq_balanced" };
  },
};
