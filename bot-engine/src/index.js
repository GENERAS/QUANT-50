import "dotenv/config";
import { initFirebaseAdmin, db, FieldValue } from "./lib/firebaseAdmin.js";
import { startVaultServer, decryptKeysInMemory } from "./core/securityVault.js";
import BinanceWs from "./streams/binanceWs.js";
import IndicatorStore from "./streams/indicatorStore.js";
import RiskManager from "./core/riskManager.js";
import OrderExecutor from "./core/orderExecutor.js";
import DecisionPipeline, { normalizeSettings, logSystem, selectScheduledMethod } from "./core/pipeline.js";
import strategies from "./strategies/index.js";
import { recordPostMortem, computeConfidenceScore } from "./learning/postMortem.js";
import { runGeminiCoach } from "./learning/geminiCoach.js";

initFirebaseAdmin();
let settings = normalizeSettings({});
let unsubSettings = null;
let ws = null;
let heartbeatTimer = null;
const indicatorStore = new IndicatorStore();
const openTradeMeta = new Map();
const startedAt = Date.now();
const HEARTBEAT_MS = 5 * 60 * 1000;

async function getDailyStats(date) {
  const snap = await db.doc(`daily_stats/${date}`).get();
  return snap.exists ? snap.data() : null;
}
async function setDailyStatsPatch(date, patch) {
  await db.doc(`daily_stats/${date}`).set(patch, { merge: true });
}

const riskManager = new RiskManager(() => settings, getDailyStats, setDailyStatsPatch);
const orderExecutor = new OrderExecutor({
  getSettings: () => settings,
  getKeys: decryptKeysInMemory,
  logger: console,
});

const pipeline = new DecisionPipeline({
  getSettings: () => settings,
  getDailyStats,
  riskManager,
  strategies,
  indicatorStore,
  orderExecutor,
  onTradeLog: async ({ signal, result, settings: s }) => {
    const doc = {
      orderId: result.orderId,
      environment: s.environment,
      method: signal.method,
      symbol: signal.symbol,
      side: signal.side,
      marginUsed: signal.marginUSD,
      leverage: signal.leverage,
      positionSizeUSD: signal.notionalUSD,
      entryPrice: result.entryPrice,
      exitPrice: null,
      stopLossPrice: result.stopLossPrice,
      takeProfitPrice: result.takeProfitPrice,
      feesUSD: 0,
      netPnL: 0,
      status: "OPEN",
      exitReason: null,
      mistakeTag: null,
      executionLatencyMs: result.latencyMs,
      openedAt: new Date().toISOString(),
      closedAt: null,
    };
    openTradeMeta.set(result.orderId, { ...doc, openedAtMs: Date.now() });
    await db.collection("trades").doc(String(result.orderId)).set(doc, { merge: true });
  },
});

function symbolsFromSettings(s) {
  const syms = new Set(["BTCUSDT", "SOLUSDT"]);
  for (const [id, p] of Object.entries(s.strategyParams || {})) {
    if (p?.symbol) syms.add(String(p.symbol).replace("/", "").toUpperCase());
  }
  return [...syms].map((x) => x.toLowerCase());
}

function resolveLeverageBySymbol(s) {
  const map = {};
  const active = s.operationMode === "MANUAL"
    ? s.manualSelectedMethod
    : s.operationMode === "SCHEDULED"
      ? selectScheduledMethod(s, new Date())
      : null;
  const order = [];
  if (active) order.push(active);
  for (const [id, on] of Object.entries(s.enabledMethods || {})) {
    if (on && id !== active) order.push(id);
  }
  for (const id of order) {
    const lev = OrderExecutor.STRATEGY_LEVERAGE[id];
    if (!lev) continue;
    const sym = s.strategyParams?.[id]?.symbol || OrderExecutor.STRATEGY_SYMBOL[id];
    if (sym) map[sym] = lev;
  }
  if (map["BTC/USDT"] == null) map["BTC/USDT"] = Number(s.riskConfig?.leverage ?? 20);
  if (map["SOL/USDT"] == null) map["SOL/USDT"] = Number(s.riskConfig?.leverage ?? 20);
  return map;
}

async function applyCommand(cmd, value) {
  if (!value) return;
  if (cmd === "panicCloseAll") {
    for (const [orderId, pos] of pipeline.openPositions.entries()) {
      if (pos.status !== "OPEN") continue;
      try {
        const ex = await orderExecutor.getExchange();
        const opposite = pos.side === "BUY" ? "sell" : "buy";
        await ex.createOrder(pos.symbol, "market", opposite, ex.amountToPrecision(pos.symbol, pos.qty), undefined, { reduceOnly: true });
        pos.status = "CLOSED";
        await closeTrade(orderId, { exitPrice: pos.entryPrice, netPnL: 0, exitReason: "PANIC_CLOSE" });
      } catch (e) { await logSystem("error", "panic_close_failed", { orderId, error: String(e?.message || e) }); }
    }
  }
  if (cmd === "resetDailyKillSwitch") {
    const date = new Date().toISOString().slice(0, 10);
    await setDailyStatsPatch(date, { killSwitchTriggered: false, cooldownUntil: 0, totalLossAmount: 0, consecutiveLosses: 0 });
  }
  if (cmd === "testConnection") {
    const testedAt = new Date().toISOString();
    try {
      const ex = await orderExecutor.getExchange();
      const t0 = Date.now();
      await ex.fetchTime();
      const pingMs = Date.now() - t0;
      const leverageBySymbol = resolveLeverageBySymbol(settings);
      await orderExecutor.ensureFuturesSafetyConfig({ symbols: ["BTC/USDT", "SOL/USDT"], leverageBySymbol });
      let balanceUSDT = null;
      try {
        const bal = await ex.fetchBalance();
        balanceUSDT = Number(bal?.USDT?.total ?? bal?.total?.USDT ?? null);
      } catch {}
      await db.doc("bot_settings/control_panel").set({
        lastConnectionTest: { status: "CONNECTED", pingMs, balanceUSDT, environment: settings.environment, testedAt, safetyConfig: "one-way/isolated/leverage" },
      }, { merge: true });
      await logSystem("info", "test_connection_ok", { pingMs, balanceUSDT, environment: settings.environment });
    } catch (e) {
      await db.doc("bot_settings/control_panel").set({
        lastConnectionTest: { status: "ERROR", pingMs: null, balanceUSDT: null, environment: settings.environment, testedAt, error: String(e?.message || e) },
      }, { merge: true });
      await logSystem("error", "test_connection_failed", { error: String(e?.message || e) });
    }
  }
  if (cmd === "runGeminiCoach") {
    try {
      const weekId = new Date().toISOString().slice(0, 10);
      const res = await runGeminiCoach({ weekId });
      await logSystem(res.ok ? "info" : "warn", "gemini_coach_run", { ok: res.ok, weekId, reason: res.reason || null });
    } catch (e) {
      await logSystem("error", "gemini_coach_failed", { error: String(e?.message || e) });
    }
  }
  await db.doc("bot_settings/control_panel").set({ commands: { [cmd]: false } }, { merge: true });
}

async function closeTrade(orderId, { exitPrice, netPnL, exitReason, feesUSD = 0.25 }) {
  const meta = openTradeMeta.get(String(orderId)) || {};
  const closedAt = new Date().toISOString();
  const patch = {
    exitPrice: Number(exitPrice),
    netPnL: Number(netPnL),
    feesUSD: Number(feesUSD),
    status: "CLOSED",
    exitReason,
    closedAt,
  };
  const trade = { ...meta, ...patch, orderId: String(orderId) };
  const tagged = await recordPostMortem(trade);
  await db.collection("trades").doc(String(orderId)).set({ ...tagged, orderId: String(orderId) }, { merge: true });
  const daily = await riskManager.recordClosedTrade({ netPnL: Number(netPnL) });
  const methodTrades = (await db.collection("trades").where("method", "==", trade.method).limit(50).get().catch(() => ({ docs: [] }))).docs.map((d) => d.data());
  const conf = computeConfidenceScore(methodTrades);
  const status = conf < 40 ? "PAUSED_LEARNING" : "ACTIVE";
  await db.doc("bot_settings/control_panel").set({
    strategyScores: {
      [trade.method]: {
        confidenceScore: conf,
        status,
        netPnL: methodTrades.reduce((s, t) => s + Number(t.netPnL || 0), 0),
        winRate: methodTrades.length ? (methodTrades.filter((t) => Number(t.netPnL || 0) > 0).length / methodTrades.length) * 100 : 0,
      },
    },
  }, { merge: true });
  openTradeMeta.delete(String(orderId));
  pipeline.openPositions.delete(String(orderId));
  return { tagged, daily };
}

async function monitorOpenPositions() {
  for (const [orderId, pos] of pipeline.openPositions.entries()) {
    if (pos.status !== "OPEN") continue;
    try {
      const ex = await orderExecutor.getExchange();
      const since = pos.openedAt || Date.now() - 60_000;
      const orders = await ex.fetchOrders(pos.symbol, since, 20);
      const related = orders.filter((o) => [pos.slOrderId, pos.tpOrderId].includes(String(o.id)) && o.status === "closed");
      if (!related.length) continue;
      const hit = related[0];
      const exitPrice = Number(hit.average || hit.price || 0);
      const isSL = String(hit.id) === String(pos.slOrderId);
      const feesUSD = 0.25;
      const netPnL = isSL ? -(1.75 + feesUSD) : (4.25 - feesUSD);
      pos.status = "CLOSED";
      await closeTrade(orderId, { exitPrice, netPnL, feesUSD, exitReason: isSL ? "STOP_LOSS" : "TAKE_PROFIT" });
    } catch {}
  }
}

function wsLatencyMs() {
  return ws?.lastMessageAt ? Math.max(0, Date.now() - ws.lastMessageAt) : null;
}

function getStatus() {
  return {
    online: true,
    botEnabled: !!settings.botEnabled,
    mode: settings.operationMode || "AUTO",
    environment: settings.environment || "TESTNET",
    wsLatencyMs: wsLatencyMs(),
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    timestamp: new Date().toISOString(),
  };
}

async function writeHeartbeat(extra = {}) {
  try {
    await db.doc("bot_settings/control_panel").set({
      engineHeartbeat: FieldValue.serverTimestamp(),
      wsLatencyMs: wsLatencyMs(),
      ...extra,
    }, { merge: true });
  } catch {}
}

function startHeartbeat() {
  writeHeartbeat();
  heartbeatTimer = setInterval(() => writeHeartbeat(), HEARTBEAT_MS);
}

async function boot() {
  startVaultServer(Number(process.env.VAULT_PORT || 4000), getStatus);
  startHeartbeat();
  await logSystem("info", "bot_engine_boot");
  unsubSettings = db.doc("bot_settings/control_panel").onSnapshot(async (snap) => {
    const next = normalizeSettings(snap.exists ? snap.data() : {});
    const prevMode = settings.operationMode;
    const prevMethods = JSON.stringify(settings.enabledMethods || {});
    const prevEnv = settings.environment;
    settings = next;
    if (ws) {
      ws.updateSymbols(symbolsFromSettings(settings));
      if (prevEnv !== settings.environment) ws.refreshForEnvironment();
    }
    const cmds = settings.commands || {};
    for (const [k, v] of Object.entries(cmds)) if (v) await applyCommand(k, v);
    if (prevMode !== settings.operationMode || prevMethods !== JSON.stringify(settings.enabledMethods || {})) {
      await logSystem("info", "settings_hot_swapped", { mode: settings.operationMode });
      await writeHeartbeat();
    }
  }, async (err) => { await logSystem("error", "settings_snapshot_error", { error: String(err?.message || err) }); });

  ws = new BinanceWs({
    symbols: symbolsFromSettings(settings),
    indicatorStore,
    getEnvironment: () => settings.environment,
    logger: console,
    onTick: async (evt) => {
      if (!evt?.symbol || !evt.marketState) return;
      if (evt.type === "kline" && evt.marketState?.candles?.slice(-1)[0]?.closed === false) return;
      await pipeline.onTick({ symbol: evt.symbol, marketState: evt.marketState });
    },
  });
  ws.connect();
  setInterval(monitorOpenPositions, 5000);

  const weekId = new Date().toISOString().slice(0, 10);
  if (process.env.GEMINI_API_KEY) {
    setInterval(() => { runGeminiCoach({ weekId: new Date().toISOString().slice(0,10) }).catch(()=>{}); }, 7 * 24 * 60 * 60 * 1000);
  }
}

async function shutdown() {
  try { await db.doc("bot_settings/control_panel").set({ engineOnline: false, wsLatencyMs: wsLatencyMs() }, { merge: true }); } catch {}
  try { ws?.close(); } catch {}
  try { if (heartbeatTimer) clearInterval(heartbeatTimer); } catch {}
  try { unsubSettings?.(); } catch {}
  await logSystem("info", "bot_engine_shutdown");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

boot().catch(async (err) => {
  try { await logSystem("error", "boot_failed", { error: String(err?.message || err) }); } catch {}
  process.exit(1);
});
