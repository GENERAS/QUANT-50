import { detectRegime, selectAutoStrategy } from "./regimeDetector.js";
import { isHighImpactNewsWindow, logSystem, selectScheduledMethod } from "./pipelineHelpers.js";

export { normalizeSettings, logSystem, selectScheduledMethod, isHighImpactNewsWindow } from "./pipelineHelpers.js";

export class DecisionPipeline {
  constructor({ getSettings, getDailyStats, riskManager, strategies, indicatorStore, orderExecutor, onTradeLog }) {
    this.getSettings = getSettings;
    this.getDailyStats = getDailyStats;
    this.riskManager = riskManager;
    this.strategies = strategies;
    this.indicatorStore = indicatorStore;
    this.orderExecutor = orderExecutor;
    this.onTradeLog = onTradeLog;
    this.isOrderInFlight = false;
    this.openPositions = new Map();
  }

  getOpenPositionCount() {
    let n = 0;
    for (const p of this.openPositions.values()) if (p.status === "OPEN") n++;
    return n;
  }

  async onTick({ symbol, marketState }) {
    const settings = this.getSettings();
    try {
      const gate = await this.runGates(symbol, marketState, settings);
      if (!gate.ok) return gate;
      const signal = gate.signal;
      this.isOrderInFlight = true;
      try {
        const result = await this.orderExecutor.executeSignal(signal, {
          onLog: (r) => this.onTradeLog?.({ signal, result: r, settings }).catch(() => {}),
        });
        this.openPositions.set(result.orderId, { ...result, status: "OPEN", method: signal.method, openedAt: Date.now(), signal });
        logSystem("info", "order_executed", { orderId: result.orderId, symbol, method: signal.method, latencyMs: result.latencyMs }).catch(() => {});
        return { ok: true, executed: true, result };
      } finally {
        this.isOrderInFlight = false;
      }
    } catch (err) {
      this.isOrderInFlight = false;
      logSystem("error", "pipeline_error", { symbol, error: String(err?.message || err) }).catch(() => {});
      return { ok: false, reason: "error" };
    }
  }

  async runGates(symbol, marketState, settings) {
    const rc = settings.riskConfig || {};
    const daily = await this.getDailyStats(new Date().toISOString().slice(0,10));
    if (!settings.botEnabled) return { ok: false, reason: "bot_disabled" };
    if (daily?.killSwitchTriggered || Number(daily?.totalLossAmount || 0) >= Number(rc.dailyLossLimitUSD ?? 6)) return { ok: false, reason: "kill_switch" };
    if (daily?.cooldownUntil && Date.now() < Number(daily.cooldownUntil)) return { ok: false, reason: "cooldown" };

    if (this.isOrderInFlight) return { ok: false, reason: "order_in_flight" };
    const maxOpen = Number(rc.maxOpenPositions ?? 1);
    if (this.getOpenPositionCount() >= maxOpen) return { ok: false, reason: "max_open_positions" };

    if (isHighImpactNewsWindow(new Date(), settings)) return { ok: false, reason: "news_window" };
    const spread = Number(marketState?.ticker?.spreadPct ?? 0);
    if (spread > 0.05) return { ok: false, reason: "spread_guard" };

    const methodId = this.routeMethod(settings, marketState);
    if (!methodId) return { ok: false, reason: "no_method" };
    const strategy = this.strategies[methodId];
    if (!strategy) return { ok: false, reason: "strategy_missing" };
    if (!settings.enabledMethods?.[methodId]) return { ok: false, reason: "method_disabled" };

    const params = settings.strategyParams?.[methodId] || {};
    const signal = strategy.evaluate(marketState, params, rc);
    if (!signal || signal.action === "HOLD") return { ok: false, reason: "no_signal" };

    const enriched = this.withFeeAdjusted(signal, marketState, rc, methodId);
    if (!enriched) return { ok: false, reason: "signal_invalid" };
    return { ok: true, signal: enriched };
  }

  routeMethod(settings, marketState) {
    const mode = settings.operationMode;
    if (mode === "MANUAL") return settings.manualSelectedMethod;
    if (mode === "SCHEDULED") return selectScheduledMethod(settings, new Date());
    const auto = selectAutoStrategy({ marketState, enabledMethods: settings.enabledMethods, strategyScores: settings.strategyScores });
    return auto.selected;
  }

  withFeeAdjusted(signal, marketState, rc, methodId) {
    const entryPrice = Number(signal.entryPrice || marketState?.indicators?.close || marketState?.ticker?.bid);
    if (!entryPrice || !Number.isFinite(entryPrice)) return null;
    const marginUSD = Number(signal.marginUSD ?? rc.marginUSD ?? 10);
    const leverage = Number(signal.leverage ?? rc.leverage ?? 20);
    const notional = marginUSD * leverage;
    const qty = notional / entryPrice;
    if (!Number.isFinite(qty) || qty <= 0) return null;
    const side = signal.action === "SELL" ? "SELL" : "BUY";
    const requestedSl = Number(signal.slNetUSD ?? rc.maxLossUSD ?? 2);
    const requestedTp = Number(signal.tpNetUSD ?? rc.takeProfitUSD ?? 4);
    const slNetUSD = Number.isFinite(requestedSl) ? Math.min(2, requestedSl) : 2;
    const tpNetUSD = Number.isFinite(requestedTp) ? requestedTp : 4;
    const levels = this.riskManager.computeFeeAdjustedLevels({ entryPrice, side, qty, rc: { ...rc, maxLossUSD: slNetUSD, takeProfitUSD: tpNetUSD } });
    return {
      ...signal,
      method: methodId,
      symbol: signal.symbol || marketState.symbol,
      side,
      entryPrice,
      qty,
      marginUSD,
      leverage,
      notionalUSD: notional,
      ...levels,
    };
  }
}

export default DecisionPipeline;
