export default {
  id: "BREAKOUT",
  defaultSymbol: "BTC/USDT",
  evaluate(marketState, params = {}, riskConfig = {}) {
    const ind = marketState?.indicators;
    const candles = marketState?.candles || [];
    if (!ind || ind.bbUpper == null || ind.bbLower == null || candles.length < 25) return { action: "HOLD", reason: "indicators_not_ready" };
    const symbol = params.symbol || marketState.symbol || this.defaultSymbol;
    const bbWidth = Number(ind.bbWidth ?? 100);
    const squeezeMax = Number(params.squeezeMax ?? 2.5);
    if (bbWidth > squeezeMax) return { action: "HOLD", reason: "no_squeeze" };
    const close = ind.close;
    const upper = ind.bbUpper;
    const lower = ind.bbLower;
    if (close > upper) {
      return { action: "BUY", symbol, marginUSD: Number(riskConfig.marginUSD ?? 10), leverage: Number(riskConfig.leverage ?? 20), slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: 5.0, reason: "breakout_up" };
    }
    if (close < lower) {
      return { action: "SELL", symbol, marginUSD: Number(riskConfig.marginUSD ?? 10), leverage: Number(riskConfig.leverage ?? 20), slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: 5.0, reason: "breakout_down" };
    }
    return { action: "HOLD", reason: "inside_squeeze" };
  },
};
