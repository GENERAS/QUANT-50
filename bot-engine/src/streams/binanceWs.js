import WebSocket from "ws";

const MAINNET_BASE = "wss://fstream.binance.com/stream?streams=";
const TESTNET_BASE = "wss://stream.binancefuture.com/stream?streams=";
const DEMO_BASE = "wss://demo-fstream.binance.com/stream?streams=";

function normalizeEnv(env) {
  return env === "MAINNET" ? "MAINNET" : env === "DEMO" ? "DEMO" : "TESTNET";
}

export class BinanceWs {
  constructor({ symbols = ["btcusdt", "solusdt"], indicatorStore, onTick, logger = console, getEnvironment }) {
    this.symbols = [...new Set(symbols.map((s) => s.toLowerCase()))];
    this.indicatorStore = indicatorStore;
    this.onTick = onTick;
    this.logger = logger;
    this.getEnvironment = typeof getEnvironment === "function" ? getEnvironment : () => "TESTNET";
    this.ws = null;
    this.stopped = false;
    this.reconnectTimer = null;
    this.lastMessageAt = 0;
    this.lastEnv = null;
  }

  getBase() {
    const env = normalizeEnv(this.getEnvironment());
    if (env === "MAINNET") return MAINNET_BASE;
    if (env === "DEMO") return DEMO_BASE;
    return TESTNET_BASE;
  }

  buildUrl() {
    const streams = [];
    for (const s of this.symbols) {
      streams.push(`${s}@kline_15m`);
      streams.push(`${s}@bookTicker`);
    }
    streams.push("!forceOrder@arr");
    return this.getBase() + streams.join("/");
  }

  connect() {
    this.stopped = false;
    this.open();
  }

  open() {
    if (this.stopped) return;
    const env = normalizeEnv(this.getEnvironment());
    this.lastEnv = env;
    const url = this.buildUrl();
    this.ws = new WebSocket(url);
    this.ws.on("open", () => { this.lastMessageAt = Date.now(); this.logger?.info?.({ msg: "ws_open", env }) || this.logger?.log?.(`[ws] open ${env}`); });
    this.ws.on("message", (raw) => this.handle(raw));
    this.ws.on("pong", () => { this.lastMessageAt = Date.now(); });
    this.ws.on("close", () => this.scheduleReconnect());
    this.ws.on("error", (err) => { this.logger?.error?.(`[ws] error ${String(err?.message || err)}`); try { this.ws?.close(); } catch {} });
  }

  refreshForEnvironment() {
    const env = normalizeEnv(this.getEnvironment());
    if (this.lastEnv && this.lastEnv !== env) {
      try { this.ws?.close(); } catch { this.scheduleReconnect(); }
    }
  }

  scheduleReconnect() {
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.open();
    }, 1500);
  }

  handle(raw) {
    this.lastMessageAt = Date.now();
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const data = msg.data || msg;
    const stream = msg.stream || "";
    if (stream.includes("@kline_")) {
      const symbol = (data.s || "").toUpperCase();
      this.indicatorStore.ingestKline(symbol, data.k);
      this.onTick?.({ type: "kline", symbol, marketState: this.indicatorStore.getMarketState(symbol) });
      return;
    }
    if (stream.includes("@bookTicker") || data.e === "bookTicker") {
      const symbol = (data.s || stream.split("@")[0] || "").toUpperCase();
      this.indicatorStore.ingestBookTicker(symbol, data);
      this.onTick?.({ type: "bookTicker", symbol, marketState: this.indicatorStore.getMarketState(symbol) });
      return;
    }
    if (data.e === "forceOrder" || stream === "!forceOrder@arr") {
      this.indicatorStore.ingestLiquidation(data);
      const symbol = (data.o?.s || "").toUpperCase();
      if (symbol) this.onTick?.({ type: "liquidation", symbol, marketState: this.indicatorStore.getMarketState(symbol) });
    }
  }

  updateSymbols(symbols) {
    const next = [...new Set(symbols.map((s) => s.toLowerCase()))].sort().join(",");
    const cur = [...this.symbols].sort().join(",");
    if (next === cur) return;
    this.symbols = [...new Set(symbols.map((s) => s.toLowerCase()))];
    try { this.ws?.close(); } catch { this.scheduleReconnect(); }
  }

  close() {
    this.stopped = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    try { this.ws?.close(); } catch {}
  }
}

export default BinanceWs;
