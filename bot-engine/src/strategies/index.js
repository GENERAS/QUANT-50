import trend from "./method1_trend.js";
import grid from "./method2_grid.js";
import breakout from "./method3_breakout.js";
import liq from "./method4_liq.js";
import dca from "./method5_dca.js";
import arb from "./method6_arb.js";

export const strategies = {
  TREND_PULLBACK: trend,
  GRID: grid,
  BREAKOUT: breakout,
  LIQUIDATION: liq,
  DCA: dca,
  ARBITRAGE: arb,
};

export default strategies;
