export function detectRegime(marketState) {
  const ind = marketState?.indicators;
  if (!ind) return { regime: "UNKNOWN", adx: null, bbWidth: null };
  const adx = Number(ind.adx14 ?? 0);
  const bbWidth = Number(ind.bbWidth ?? 0);
  let regime = "UNKNOWN";
  if (adx > 25) regime = "TRENDING";
  else if (adx < 20) regime = "RANGING";
  else regime = "TRANSITION";
  const squeeze = bbWidth > 0 && bbWidth < 1.5;
  return { regime, adx, bbWidth, squeeze };
}

export function selectAutoStrategy({ marketState, enabledMethods, strategyScores }) {
  const regime = detectRegime(marketState);
  const enabled = enabledMethods || {};
  const scores = strategyScores || {};
  const candidates = [];
  const push = (id, base) => {
    if (!enabled[id]) return;
    const conf = Number(scores[id]?.confidenceScore ?? 100);
    if (conf < 40) return;
    candidates.push({ id, score: base + conf / 100 });
  };
  if (regime.regime === "TRENDING") push("TREND_PULLBACK", 3);
  if (regime.regime === "RANGING") push("GRID", 3);
  if (regime.squeeze) push("BREAKOUT", 3);
  push("LIQUIDATION", 1);
  push("DCA", regime.regime === "TRANSITION" ? 2 : 0.5);
  push("ARBITRAGE", 0.2);
  candidates.sort((a, b) => b.score - a.score);
  return { ...regime, selected: candidates[0]?.id || null, candidates };
}

export default { detectRegime, selectAutoStrategy };
