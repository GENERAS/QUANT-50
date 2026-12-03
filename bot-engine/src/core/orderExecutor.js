import ccxt from "ccxt";

const POSITION_MODE_OK = /no need to change position side/i;
const MARGIN_MODE_OK = /no need to change margin (type|mode)/i;

const STRATEGY_LEVERAGE = {
  TREND_PULLBACK: 20,
  GRID: 5,
  BREAKOUT: 20,
  LIQUIDATION: 20,
  DCA: 3,
  ARBITRAGE: 1,
};

const STRATEGY_SYMBOL = {
  TREND_PULLBACK: "BTC/USDT",
  GRID: "SOL/USDT",
  BREAKOUT: "BTC/USDT",
  LIQUIDATION: "BTC/USDT",
  DCA: "SOL/USDT",
  ARBITRAGE: "SOL/USDT",
};

export class OrderExecutor {
  static STRATEGY_LEVERAGE = STRATEGY_LEVERAGE;
  static STRATEGY_SYMBOL = STRATEGY_SYMBOL;

  constructor({ getSettings, getKeys, logger = console }) {
    this.getSettings = getSettings;
    this.getKeys = getKeys;
    this.logger = logger;
    this.exchange = null;
    this.lastEnv = null;
    this.lastWeight = 0;
    this.lastWeightAt = 0;
    this._marketsLoaded = false;
    this._positionModeEnsured = false;
    this._marginModeSet = new Set();
    this._currentLeverage = new Map();
  }

  async getExchange() {
    const settings = this.getSettings();
    const env = settings.environment === "MAINNET" ? "MAINNET" : settings.environment === "DEMO" ? "DEMO" : "TESTNET";
    if (this.exchange && this.lastEnv === env) return this.exchange;
    const keys = await this.getKeys();
    const exchange = new ccxt.binanceusdm({
      apiKey: keys.apiKey,
      secret: keys.apiSecret,
      enableRateLimit: true,
      timeout: 30000,
      options: {
        defaultType: "future",
        adjustForTimeDifference: true,
        recvWindow: 10000,
      },
    });
    exchange.setSandboxMode(env !== "MAINNET");
    if (env === "DEMO") {
      exchange.urls.api = { ...exchange.urls.demo };
      exchange.options.enableDemoTrading = true;
      exchange.options.disableFuturesSandboxWarning = true;
    }
    this.exchange = exchange;
    this.lastEnv = env;
    this._marketsLoaded = false;
    this._positionModeEnsured = false;
    this._marginModeSet = new Set();
    this._currentLeverage = new Map();
    return exchange;
  }

  defaultLeverage(symbol) {
    const settings = this.getSettings();
    return Number(settings?.riskConfig?.leverage ?? 20);
  }

  async ensureFuturesSafetyConfig({ symbols = [], leverageBySymbol = {} } = {}) {
    const exchange = await this.getExchange();
    if (!this._marketsLoaded) {
      await exchange.loadMarkets();
      this._marketsLoaded = true;
    }
    await this.guardWeight();

    if (!this._positionModeEnsured) {
      try {
        await exchange.setPositionMode(false);
      } catch (err) {
        if (!POSITION_MODE_OK.test(String(err?.message || err))) throw err;
      }
      this._positionModeEnsured = true;
      this.noteWeight(exchange);
    }

    const targets = [...new Set(["BTC/USDT", "SOL/USDT", ...symbols])];
    for (const symbol of targets) {
      if (!exchange.markets?.[symbol]) {
        this.logger.warn?.(`[executor] market not found for ${symbol}, skipping safety config`);
        continue;
      }
      if (!this._marginModeSet.has(symbol)) {
        try {
          await exchange.setMarginMode("isolated", symbol);
        } catch (err) {
          if (!MARGIN_MODE_OK.test(String(err?.message || err))) throw err;
        }
        this._marginModeSet.add(symbol);
        this.noteWeight(exchange);
      }
      const desired = Number(leverageBySymbol[symbol] ?? this.defaultLeverage(symbol));
      if (this._currentLeverage.get(symbol) !== desired) {
        await exchange.setLeverage(desired, symbol);
        this._currentLeverage.set(symbol, desired);
        this.noteWeight(exchange);
      }
    }
    return exchange;
  }

  noteWeight(exchange) {
    const w = exchange.last_response_headers?.["x-mbx-used-weight-1m"];
    if (w != null) { this.lastWeight = Number(w); this.lastWeightAt = Date.now(); }
  }

  async guardWeight() {
    if (this.lastWeight > 1800 && Date.now() - this.lastWeightAt < 15_000) {
      throw new Error("rate_limit_guard");
    }
  }

  async executeSignal(signal, { onLog } = {}) {
    await this.guardWeight();
    const symbol = signal.symbol;
    const exchange = await this.ensureFuturesSafetyConfig({
      symbols: [symbol],
      leverageBySymbol: { [symbol]: Number(signal.leverage) || this.defaultLeverage(symbol) },
    });
    const side = signal.action === "SELL" ? "sell" : "buy";
    const amount = exchange.amountToPrecision(symbol, signal.qty);
    const started = Date.now();
    const entry = await exchange.createOrder(symbol, "market", side, amount);
    this.noteWeight(exchange);
    const entryPrice = Number(entry.average || entry.price || signal.entryPrice);
    const qtyNum = Number(entry.filled || amount);
    const slPrice = exchange.priceToPrecision(symbol, signal.stopLossPrice);
    const tpPrice = exchange.priceToPrecision(symbol, signal.takeProfitPrice);
    const opposite = side === "buy" ? "sell" : "buy";
    const slParams = { stopPrice: slPrice, reduceOnly: true };
    const tpParams = { stopPrice: tpPrice, reduceOnly: true };
    let slOrder = null; let tpOrder = null;
    try {
      slOrder = await exchange.createOrder(symbol, "STOP_MARKET", opposite, amount, undefined, slParams);
      this.noteWeight(exchange);
      tpOrder = await exchange.createOrder(symbol, "TAKE_PROFIT_MARKET", opposite, amount, undefined, tpParams);
      this.noteWeight(exchange);
    } catch (err) {
      try { await exchange.createOrder(symbol, "market", opposite, amount, undefined, { reduceOnly: true }); } catch {}
      throw err;
    }
    const latencyMs = Date.now() - started;
    const result = {
      orderId: String(entry.id),
      symbol, side: side.toUpperCase(), entryPrice, qty: qtyNum,
      stopLossPrice: Number(slPrice), takeProfitPrice: Number(tpPrice),
      slOrderId: slOrder?.id ? String(slOrder.id) : null,
      tpOrderId: tpOrder?.id ? String(tpOrder.id) : null,
      latencyMs, raw: { entry },
    };
    Promise.resolve().then(() => onLog?.(result)).catch(() => {});
    return result;
  }
}

export default OrderExecutor;
