import { EMA, RSI, ADX, BollingerBands, SMA } from "technicalindicators";

const MAX_CANDLES = 300;

export class IndicatorStore {
  constructor() {
    this.candlesBySymbol = new Map();
    this.tickersBySymbol = new Map();
    this.liquidations = [];
    this.indicatorsBySymbol = new Map();
  }

  ingestKline(symbol, k) {
    const list = this.candlesBySymbol.get(symbol) || [];
    const candle = {
      openTime: k.t, closeTime: k.T, open: +k.o, high: +k.h, low: +k.l, close: +k.c,
      volume: +k.v, closed: !!k.x,
    };
    const last = list[list.length - 1];
    if (last && last.openTime === candle.openTime) list[list.length - 1] = candle;
    else list.push(candle);
    if (list.length > MAX_CANDLES) list.splice(0, list.length - MAX_CANDLES);
    this.candlesBySymbol.set(symbol, list);
    if (candle.closed) this.compute(symbol);
  }

  ingestBookTicker(symbol, t) {
    const bid = +t.b; const ask = +t.a;
    const spreadPct = bid > 0 ? ((ask - bid) / bid) * 100 : 0;
    this.tickersBySymbol.set(symbol, { bid, ask, spreadPct, ts: Date.now() });
  }

  ingestLiquidation(evt) {
    const o = evt.o || evt;
    const item = {
      symbol: o.s, side: o.S, qty: +o.q, price: +o.p, notional: (+o.q) * (+o.p), ts: evt.E || Date.now(),
    };
    this.liquidations.push(item);
    const cutoff = Date.now() - 60_000;
    this.liquidations = this.liquidations.filter((x) => x.ts >= cutoff);
  }

  compute(symbol) {
    const candles = this.candlesBySymbol.get(symbol) || [];
    if (candles.length < 30) return;
    const closes = candles.map((c) => c.close);
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);
    const volumes = candles.map((c) => c.volume);
    const ema200 = EMA.calculate({ period: 200, values: closes });
    const rsi14 = RSI.calculate({ period: 14, values: closes });
    const adx14 = ADX.calculate({ period: 14, close: closes, high: highs, low: lows });
    const bb = BollingerBands.calculate({ period: 20, values: closes, stdDev: 2 });
    const volSma20 = SMA.calculate({ period: 20, values: volumes });
    const lastBB = bb[bb.length - 1];
    const bbWidth = lastBB && lastBB.middle ? ((lastBB.upper - lastBB.lower) / lastBB.middle) * 100 : null;
    this.indicatorsBySymbol.set(symbol, {
      close: closes[closes.length - 1],
      ema200: ema200[ema200.length - 1] ?? null,
      rsi14: rsi14[rsi14.length - 1] ?? null,
      adx14: adx14[adx14.length - 1]?.adx ?? null,
      bbUpper: lastBB?.upper ?? null,
      bbLower: lastBB?.lower ?? null,
      bbMiddle: lastBB?.middle ?? null,
      bbWidth,
      volume: volumes[volumes.length - 1],
      volumeSma20: volSma20[volSma20.length - 1] ?? null,
      candleAgeMs: Date.now() - (candles[candles.length - 1]?.closeTime || Date.now()),
    });
  }

  getMarketState(symbol) {
    return {
      symbol,
      candles: this.candlesBySymbol.get(symbol) || [],
      ticker: this.tickersBySymbol.get(symbol) || null,
      indicators: this.indicatorsBySymbol.get(symbol) || null,
      liquidations: this.liquidations.filter((l) => l.symbol === symbol),
      allLiquidations: this.liquidations,
    };
  }
}

export default IndicatorStore;
