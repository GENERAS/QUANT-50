export default {
  id: "ARBITRAGE",
  defaultSymbol: "SOL/USDT",
  evaluate(marketState, params = {}, riskConfig = {}) {
    const symbol = params.symbol || marketState?.symbol || this.defaultSymbol;
    const spotBid = Number(marketState?.spot?.bid || 0);
    const spotAsk = Number(marketState?.spot?.ask || 0);
    const futBid = Number(marketState?.ticker?.bid || 0);
    const futAsk = Number(marketState?.ticker?.ask || 0);
    const fundingRate = Number(marketState?.fundingRate?.rate ?? marketState?.fundingRate ?? NaN);
    const nextFundingMs = Number(marketState?.fundingRate?.nextFundingTime ?? 0);
    const spreadBps = spotBid > 0 && futAsk > 0 ? ((spotBid - futAsk) / spotBid) * 10000 : 0;
    const minSpreadBps = Number(params.minSpreadBps ?? 8);
    const minFunding = Number(params.minFundingRate ?? 0.0004);
    const fundingSoon = nextFundingMs ? (nextFundingMs - Date.now()) < 10 * 60 * 1000 : false;

    if (Number.isFinite(fundingRate) && fundingRate >= minFunding && spotAsk > 0 && futBid > 0) {
      return {
        action: "HOLD",
        symbol,
        marginUSD: Number(riskConfig.marginUSD ?? 10),
        leverage: 1,
        slNetUSD: Number(riskConfig.maxLossUSD ?? 2),
        tpNetUSD: 0.5,
        reason: fundingSoon ? "arb_funding_window_armed" : "arb_funding_positive_wait_window",
        meta: { fundingRate, spreadBps, mode: "DELTA_NEUTRAL_FUNDING" },
      };
    }

    if (spreadBps >= minSpreadBps && spotAsk > 0 && futBid > 0) {
      return {
        action: "HOLD",
        symbol,
        marginUSD: Number(riskConfig.marginUSD ?? 10),
        leverage: 1,
        slNetUSD: Number(riskConfig.maxLossUSD ?? 2),
        tpNetUSD: 0.5,
        reason: "arb_spread_detected_needs_dual_ledger",
        meta: { spreadBps, spotAsk, futBid, mode: "TRIANGULAR_SPREAD_MONITOR" },
      };
    }

    return {
      action: "HOLD",
      symbol,
      reason: "arb_no_edge",
      meta: { fundingRate: Number.isFinite(fundingRate) ? fundingRate : null, spreadBps, mode: "MONITOR" },
    };
  },
};
