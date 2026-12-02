import { GoogleGenerativeAI } from "@google/generative-ai";
import { getDb } from "../lib/firebaseAdmin.js";

export async function runGeminiCoach({ weekId }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ok: false, reason: "missing_gemini_api_key" };
  const tradesSnap = await getDb().collection("trades").orderBy("openedAt", "desc").limit(100).get().catch(async () => {
    const s = await getDb().collection("trades").limit(100).get();
    return s;
  });
  const trades = tradesSnap.docs.map((d) => d.data());
  const summary = trades.map((t) => ({
    method: t.method, symbol: t.symbol, netPnL: t.netPnL, mistakeTag: t.mistakeTag, exitReason: t.exitReason,
  }));
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
  const prompt = [
    "Analyze these Kigali Quant trades and suggest parameter tweaks only (RSI thresholds, ADX, pause strategies with low confidence).",
    "Never suggest changing maxLossUSD, leverage, or dailyLossLimitUSD.",
    "Return JSON with keys: summary, recommendations[].{method,param,suggestedValue,reason}.",
    JSON.stringify(summary).slice(0, 30000),
  ].join("\n");
  const result = await model.generateContent(prompt);
  const text = result.response.text();
  const doc = {
    weekId,
    createdAt: new Date().toISOString(),
    model: "gemini-2.5-flash",
    recommendationsText: text,
    tradeCount: trades.length,
  };
  await getDb().collection("ai_insights").doc(weekId).set(doc, { merge: true });
  return { ok: true, doc };
}

export default { runGeminiCoach };
