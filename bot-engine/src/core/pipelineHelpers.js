import { getDb } from "../lib/firebaseAdmin.js";

const STRATEGY_IDS = ["TREND_PULLBACK", "GRID", "BREAKOUT", "LIQUIDATION", "DCA", "ARBITRAGE"];
const HARD_RISK = { marginUSD:10, leverage:20, maxLossUSD:2.0, takeProfitUSD:4.0, dailyLossLimitUSD:6.0, cooldownMinutes:30, subtractFeesFromSL:true };

export function hardenRiskConfig(raw = {}) {
  const requestedLeverage = Number(raw.leverage ?? HARD_RISK.leverage);
  return {
    ...raw,
    marginUSD: HARD_RISK.marginUSD,
    leverage: Number.isFinite(requestedLeverage) ? Math.min(HARD_RISK.leverage, Math.max(1, requestedLeverage)) : HARD_RISK.leverage,
    maxLossUSD: HARD_RISK.maxLossUSD,
    takeProfitUSD: HARD_RISK.takeProfitUSD,
    dailyLossLimitUSD: HARD_RISK.dailyLossLimitUSD,
    cooldownMinutes: HARD_RISK.cooldownMinutes,
    subtractFeesFromSL: true,
    newsFilterEnabled: raw.newsFilterEnabled !== false,
  };
}

export function normalizeSettings(raw = {}) {
  const enabledMethods = raw.enabledMethods || {};
  for (const id of STRATEGY_IDS) if (typeof enabledMethods[id] !== "boolean") enabledMethods[id] = ["TREND_PULLBACK","GRID","BREAKOUT","LIQUIDATION"].includes(id);
  return {
    botEnabled: raw.botEnabled ?? false,
    environment: raw.environment === "MAINNET" ? "MAINNET" : raw.environment === "DEMO" ? "DEMO" : "TESTNET",
    operationMode: ["AUTO","MANUAL","SCHEDULED"].includes(raw.operationMode) ? raw.operationMode : "AUTO",
    manualSelectedMethod: raw.manualSelectedMethod || "TREND_PULLBACK",
    enabledMethods,
    strategyParams: raw.strategyParams || {},
    strategyScores: raw.strategyScores || {},
    schedule: raw.schedule || { "00:00-08:00":"GRID","08:00-15:00":"GRID","15:00-22:00":"TREND_PULLBACK","22:00-00:00":"BREAKOUT" },
    riskConfig: hardenRiskConfig(raw.riskConfig),
    commands: { panicCloseAll:false, testConnection:false, resetDailyKillSwitch:false, runGeminiCoach:false, ...(raw.commands||{}) },
    engineHeartbeat: raw.engineHeartbeat || null,
    wsLatencyMs: raw.wsLatencyMs || null,
  };
}

function inScheduleWindow(now, window) {
  const [a,b] = String(window).split("-");
  if (!a || !b) return false;
  const [ah,am] = a.split(":").map(Number); const [bh,bm] = b.split(":").map(Number);
  const mins = now.getUTCHours()*60 + now.getUTCMinutes() + 120; // CAT = UTC+2
  const cur = ((mins % 1440) + 1440) % 1440;
  const start = (ah*60+(am||0)) % 1440;
  const end = (bh*60+(bm||0)) % 1440;
  return start <= end ? (cur >= start && cur < end) : (cur >= start || cur < end);
}

export function selectScheduledMethod(settings, date = new Date()) {
  const sched = settings.schedule || {};
  for (const [window, method] of Object.entries(sched)) {
    if (inScheduleWindow(date, window)) return method;
  }
  return settings.manualSelectedMethod || "TREND_PULLBACK";
}

export async function logSystem(level, message, meta = {}) {
  try {
    await getDb().collection("system_logs").add({
      level, message, ...meta, timestamp: new Date().toISOString(),
    });
  } catch {}
}

export function isHighImpactNewsWindow(date = new Date(), settings) {
  if (!settings?.riskConfig?.newsFilterEnabled) return false;
  const d = date.getUTCDay();
  const h = date.getUTCHours();
  const m = date.getUTCMinutes();
  const minuteOfDay = h * 60 + m;
  const inWindow = (targetHour, targetMin=0) => Math.abs(minuteOfDay - (targetHour*60+targetMin)) <= 15;
  if (d === 5 && inWindow(13,30)) return true;
  if ((d === 2 || d === 3) && inWindow(18,0)) return true;
  if (d >= 1 && d <= 5 && (inWindow(12,30) || inWindow(13,30))) return true;
  return false;
}
