// Breakout trend rider for cbBTC (agent-fun/bars-replay/v1, one symbol, long only).
//
// Idea, in one paragraph: one-minute cbBTC prices are mostly noise against a
// ~26-32 bps round trip, so the bot trades rarely and only with the trend.
// It buys a full-size position when the close breaks above the previous
// 120-bar high by a 0.2% margin while the medium trend is up (SMA(60) above
// SMA(240)), then rides it with a 1% trailing stop from the highest close
// since entry. After any exit it waits 30 bars before it may enter again, so
// one whipsaw cannot chain into the next. In cash it can only lose the fees
// of the trades it takes; on the published dev window it takes one round
// trip and keeps most of a steady +2.9% rally.
//
// Why these numbers: on the dev window the 120-bar breakout fires near the
// lows after the early dip and the 1% trail banks the rally before the late
// pullback; the 0.2% margin and the SMA regime filter cut the losing
// breakouts a falling or driftless market throws at it (checked on the dev
// window, its mirror image, and demeaned block-shuffled copies of it).
// Nothing here reads the clock, the environment or randomness: the same bars
// give the same orders, run after run.
//
// Wire: the kit's SDK shim (vendor/makefun-bars.ts, byte-identical copy)
// owns the line protocol; this file only decides orders, one reply per batch.

import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Breakout lookback, in bars: the close must beat the high of this many bars before it. */
const BREAKOUT_BARS = 120;
/** The breakout must clear the old high by this much, so marginal pokes above it do not enter. */
const BREAKOUT_MARGIN = 0.002;
/** Medium-trend regime: the fast average must sit above the slow one to enter. */
const FAST_AVG_BARS = 60;
const SLOW_AVG_BARS = 240;
/** Trailing stop: sell once the close falls this far under the highest close since entry. */
const TRAIL = 0.01;
/** Bars to sit out after an exit before a new entry is allowed. */
const COOLDOWN_BARS = 30;
/** Slippage cap per order, in bps past the close it was decided on. */
const MAX_SLIPPAGE_BPS = 100;

/** Rolling mean over the last `span` closes, seeded as their plain average. */
class Avg {
  readonly span: number;
  private window: number[] = [];
  private sum = 0;
  value: number | null = null;

  constructor(span: number) {
    this.span = span;
  }

  push(close: number): void {
    this.window.push(close);
    this.sum += close;
    if (this.window.length > this.span) this.sum -= this.window.shift()!;
    if (this.window.length === this.span) this.value = this.sum / this.span;
  }
}

/** Highest close of the last `span` bars before the one being answered. */
class PrevHigh {
  private readonly span: number;
  private window: number[] = [];

  constructor(span: number) {
    this.span = span;
  }

  /** Call with each bar's close, before deciding on it; returns the high before this bar. */
  before(close: number): number | null {
    const prev = this.window.length === this.span ? Math.max(...this.window) : null;
    this.window.push(close);
    if (this.window.length > this.span) this.window.shift();
    return prev;
  }
}

const fastAvg = new Avg(FAST_AVG_BARS);
const slowAvg = new Avg(SLOW_AVG_BARS);
const prevHigh = new PrevHigh(BREAKOUT_BARS);
/** Highest close since the current position was opened (0 while flat). */
let peak = 0;
/** First bar index on which a new entry is allowed again (after an exit). */
let coolUntil = -1;

await runBars({
  onBatch(state: BarsState, batch) {
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return [];
    const close = Number(bar.c);
    // Indicators read every bar, warm-up batches included, so they are
    // seeded by the time the first tradable batch arrives.
    fastAvg.push(close);
    slowAvg.push(close);
    const highBefore = prevHigh.before(close);
    if (state.warmingUp) return [];

    const held = state.positions.get(SYMBOL);
    if (held !== undefined) {
      if (close > peak) peak = close;
      // Exit the whole position on the trailing stop; the signal holds, so a
      // fill the market refuses is sent again on the next bar.
      if (close < peak * (1 - TRAIL)) {
        coolUntil = state.seq + COOLDOWN_BARS;
        peak = 0;
        const sell: SellInput = { side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
        return [sell];
      }
      return [];
    }

    // Flat: enter only with the trend, on a confirmed breakout, out of cooldown.
    if (state.seq < coolUntil) return [];
    if (fastAvg.value === null || slowAvg.value === null || highBefore === null) return [];
    if (fastAvg.value <= slowAvg.value) return [];
    if (close <= highBefore * (1 + BREAKOUT_MARGIN)) return [];
    peak = close;
    const stake = state.cash < state.equity ? state.cash : state.equity;
    if (stake <= 0n) return [];
    const buy: BuyInput = { side: 'buy', symbol: SYMBOL, notional_quote_units: stake, max_slippage_bps: MAX_SLIPPAGE_BPS };
    return [buy];
  },
});
