export const STRATEGY_IDS = ["TREND_PULLBACK", "GRID", "BREAKOUT", "LIQUIDATION", "DCA", "ARBITRAGE"];

export const DEFAULT_SETTINGS = {
  botEnabled: false,
  environment: "TESTNET",
  operationMode: "AUTO",
  manualSelectedMethod: "TREND_PULLBACK",
  engineHeartbeat: null,
  wsLatencyMs: null,
  walletBalanceUSDT: 50,
  bnbFeeBalance: 0,
  enabledMethods: {
    TREND_PULLBACK: true,
    GRID: true,
    BREAKOUT: true,
    LIQUIDATION: true,
    DCA: false,
    ARBITRAGE: false,
  },
  strategyParams: {
    TREND_PULLBACK: { symbol: "BTC/USDT", timeframe: "15m", adxMin: 25, rsiLong: 35, rsiShort: 65 },
    GRID: { symbol: "SOL/USDT", timeframe: "15m", adxMax: 20 },
    BREAKOUT: { symbol: "BTC/USDT", timeframe: "15m", squeezeMax: 2.5 },
    LIQUIDATION: { symbol: "BTC/USDT", timeframe: "15m", minNotional: 15000000, minWickPct: 1.2 },
    DCA: { symbol: "SOL/USDT", timeframe: "15m", rsiEntry: 38 },
    ARBITRAGE: { symbol: "SOL/USDT", timeframe: "15m" },
  },
  strategyScores: Object.fromEntries(STRATEGY_IDS.map((id) => [id, { confidenceScore: 100, netPnL: 0, winRate: 0, status: "ACTIVE" }])),
  schedule: { "00:00-08:00": "GRID", "08:00-15:00": "GRID", "15:00-22:00": "TREND_PULLBACK", "22:00-00:00": "BREAKOUT" },
  riskConfig: { marginUSD: 10, leverage: 20, maxLossUSD: 2.0, takeProfitUSD: 4.0, dailyLossLimitUSD: 6.0, cooldownMinutes: 30, subtractFeesFromSL: true, newsFilterEnabled: true },
  commands: { panicCloseAll: false, testConnection: false, resetDailyKillSwitch: false, runGeminiCoach: false },
};
