export default {
  id: "GRID",
  defaultSymbol: "SOL/USDT",
  evaluate(marketState, params = {}, riskConfig = {}) {
    const ind = marketState?.indicators;
    if (!ind || ind.adx14 == null) return { action: "HOLD", reason: "indicators_not_ready" };
    if (ind.adx14 >= Number(params.adxMax ?? 20)) return { action: "HOLD", reason: "not_ranging" };
    const symbol = params.symbol || this.defaultSymbol; // SOL/USDT min notional safe
    const close = ind.close;
    const lower = ind.bbLower ?? close * 0.995;
    const upper = ind.bbUpper ?? close * 1.005;
    const mid = ind.bbMiddle ?? close;
    const marginUSD = 5; // per grid slice; master managed by pipeline/risk config externally
    const leverage = 5;
    if (close <= lower * 1.001) {
      return { action: "BUY", symbol, marginUSD, leverage, slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: 0.3, reason: "grid_lower_band" };
    }
    if (close >= upper * 0.999) {
      return { action: "SELL", symbol, marginUSD, leverage, slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: 0.3, reason: "grid_upper_band" };
    }
    if (close < mid && ind.rsi14 != null && ind.rsi14 < 45) {
      return { action: "BUY", symbol, marginUSD, leverage, slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: 0.25, reason: "grid_mid_dip" };
    }
    return { action: "HOLD", reason: "grid_wait" };
  },
};
