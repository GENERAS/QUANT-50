const DAY_MS = 24 * 60 * 60 * 1000;

function todayUTC() {
  return new Date().toISOString().slice(0, 10);
}

export class RiskManager {
  constructor(getSettings, getDailyStats, setDailyStatsPatch) {
    this.getSettings = getSettings;
    this.getDailyStats = getDailyStats;
    this.setDailyStatsPatch = setDailyStatsPatch;
  }

  getRiskConfig() {
    const s = this.getSettings();
    return {
      marginUSD: 10,
      leverage: 20,
      maxLossUSD: 2.0,
      takeProfitUSD: 4.0,
      dailyLossLimitUSD: 6.0,
      cooldownMinutes: 30,
      subtractFeesFromSL: true,
      ...(s.riskConfig || {}),
    };
  }

  async assertCanTrade() {
    const settings = this.getSettings();
    const rc = this.getRiskConfig();
    if (!settings.botEnabled) return { ok: false, reason: "bot_disabled" };
    const daily = await this.getDailyStats(todayUTC());
    if (daily?.killSwitchTriggered || Number(daily?.totalLossAmount || 0) >= rc.dailyLossLimitUSD) {
      return { ok: false, reason: "daily_kill_switch" };
    }
    if (daily?.cooldownUntil && Date.now() < Number(daily.cooldownUntil)) {
      return { ok: false, reason: "cooldown_active" };
    }
    return { ok: true, daily, rc };
  }

  computeFeeAdjustedLevels({ entryPrice, side, qty, rc }) {
    const feeReserve = 0.25; // conservative round-trip taker reserve for $200 notional
    const slNetMove = Math.max(0, Number(rc.maxLossUSD) - feeReserve); // $1.75 default
    const tpNetMove = Number(rc.takeProfitUSD) + feeReserve; // $4.25 default
    const perUnitSL = slNetMove / qty;
    const perUnitTP = tpNetMove / qty;
    if (side === "BUY") {
      return {
        stopLossPrice: entryPrice - perUnitSL,
        takeProfitPrice: entryPrice + perUnitTP,
        slNetUSD: rc.maxLossUSD,
        tpNetUSD: rc.takeProfitUSD,
      };
    }
    return {
      stopLossPrice: entryPrice + perUnitSL,
      takeProfitPrice: entryPrice - perUnitTP,
      slNetUSD: rc.maxLossUSD,
      tpNetUSD: rc.takeProfitUSD,
    };
  }

  async recordClosedTrade({ netPnL }) {
    const date = todayUTC();
    const daily = (await this.getDailyStats(date)) || {
      date, startingBalance: 0, netPnL: 0, totalLossAmount: 0, tradesCount: 0,
      winsCount: 0, lossesCount: 0, consecutiveLosses: 0, cooldownUntil: 0, killSwitchTriggered: false,
    };
    const rc = this.getRiskConfig();
    const loss = netPnL < 0 ? Math.abs(netPnL) : 0;
    const next = {
      ...daily,
      netPnL: Number(daily.netPnL || 0) + Number(netPnL || 0),
      totalLossAmount: Number(daily.totalLossAmount || 0) + loss,
      tradesCount: Number(daily.tradesCount || 0) + 1,
      winsCount: Number(daily.winsCount || 0) + (netPnL > 0 ? 1 : 0),
      lossesCount: Number(daily.lossesCount || 0) + (netPnL < 0 ? 1 : 0),
      consecutiveLosses: netPnL < 0 ? Number(daily.consecutiveLosses || 0) + 1 : 0,
    };
    if (next.consecutiveLosses >= 2) {
      next.cooldownUntil = Date.now() + rc.cooldownMinutes * 60 * 1000;
    }
    if (next.totalLossAmount >= rc.dailyLossLimitUSD) {
      next.killSwitchTriggered = true;
    }
    await this.setDailyStatsPatch(date, next);
    return next;
  }
}

export default RiskManager;
