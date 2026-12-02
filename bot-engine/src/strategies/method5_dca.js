export default {
  id: "DCA",
  defaultSymbol: "SOL/USDT",
  evaluate(marketState, params = {}, riskConfig = {}) {
    const ind = marketState?.indicators;
    if (!ind || ind.rsi14 == null) return { action: "HOLD", reason: "indicators_not_ready" };
    const symbol = params.symbol || this.defaultSymbol; // SOL/USDT for min notional safety
    if (ind.rsi14 <= Number(params.rsiEntry ?? 38) && ind.close < (ind.ema200 || ind.close * 1.01)) {
      return { action: "BUY", symbol, marginUSD: 5, leverage: 3, slNetUSD: 5.2, tpNetUSD: 2.0, reason: "dca_base_entry" };
    }
    return { action: "HOLD", reason: "dca_wait" };
  },
};
