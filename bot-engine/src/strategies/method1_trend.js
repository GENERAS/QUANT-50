export default {
  id: "TREND_PULLBACK",
  defaultSymbol: "BTC/USDT",
  evaluate(marketState, params = {}, riskConfig = {}) {
    const ind = marketState?.indicators;
    if (!ind || ind.ema200 == null || ind.rsi14 == null || ind.adx14 == null) return { action: "HOLD", reason: "indicators_not_ready" };
    const symbol = params.symbol || marketState.symbol || this.defaultSymbol;
    const adxMin = Number(params.adxMin ?? 25);
    if (ind.adx14 < adxMin) return { action: "HOLD", reason: "adx_low" };
    const volOk = ind.volumeSma20 == null ? true : ind.volume > ind.volumeSma20;
    if (!volOk) return { action: "HOLD", reason: "volume_low" };
    if (ind.close > ind.ema200 && ind.rsi14 <= Number(params.rsiLong ?? 35)) {
      return { action: "BUY", symbol, marginUSD: Number(riskConfig.marginUSD ?? 10), leverage: Number(riskConfig.leverage ?? 20), slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: Number(riskConfig.takeProfitUSD ?? 4), reason: "trend_pullback_long" };
    }
    if (ind.close < ind.ema200 && ind.rsi14 >= Number(params.rsiShort ?? 65)) {
      return { action: "SELL", symbol, marginUSD: Number(riskConfig.marginUSD ?? 10), leverage: Number(riskConfig.leverage ?? 20), slNetUSD: Number(riskConfig.maxLossUSD ?? 2), tpNetUSD: Number(riskConfig.takeProfitUSD ?? 4), reason: "trend_pullback_short" };
    }
    return { action: "HOLD", reason: "no_pullback" };
  },
};
