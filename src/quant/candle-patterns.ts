import type {Candle} from './types';

export const CANDLE_PATTERN_GROUPS = {
  BULL_CONTINUATION: 'Tiếp diễn tăng',
  BEAR_CONTINUATION: 'Tiếp diễn giảm',
  BULL_REVERSAL: 'Đảo chiều tăng',
  BEAR_REVERSAL: 'Đảo chiều giảm',
} as const;

export type CandlePatternGroup = keyof typeof CANDLE_PATTERN_GROUPS;
export type CandlePatternId = 'RISING_THREE' | 'FALLING_THREE' | 'INSIDE_UP' | 'INSIDE_DOWN'
  | 'BULL_ENGULFING' | 'BEAR_ENGULFING' | 'HAMMER_CONFIRMED' | 'SHOOTING_STAR_CONFIRMED';

export interface CandlePattern {
  id:CandlePatternId;
  group:CandlePatternGroup;
  label:string;
  start:number;
  time:number;
}

const body = (bar:Candle) => Math.abs(bar.close - bar.open);
const range = (bar:Candle) => bar.high - bar.low;
const bodyRatio = (bar:Candle) => range(bar) > 0 ? body(bar) / range(bar) : 0;
const direction = (bar:Candle) => Math.sign(bar.close - bar.open);
const valid = (bar:Candle) => [bar.open,bar.high,bar.low,bar.close].every(value => Number.isFinite(value) && value > 0)
  && bar.high >= Math.max(bar.open,bar.close) && bar.low <= Math.min(bar.open,bar.close);

function trendBefore(bars:readonly Candle[], start:number) {
  if (start < 5) return 0;
  const context = bars.slice(start - 5, start);
  const last = context[4].close, first = context[0].close;
  const side = Math.sign(last - first);
  const steps = context.slice(1).filter((bar,i) => Math.sign(bar.close - context[i].close) === side);
  return context.every(valid) && Math.abs(last / first - 1) >= .005 && steps.length >= 3 ? side : 0;
}

function engulfing(before:Candle, after:Candle) {
  if (direction(before) !== -direction(after) || bodyRatio(before) < .3 || bodyRatio(after) < .5) return false;
  const oldLow = Math.min(before.open,before.close), oldHigh = Math.max(before.open,before.close);
  const newLow = Math.min(after.open,after.close), newHigh = Math.max(after.open,after.close);
  return newLow <= oldLow && newHigh >= oldHigh && (newLow < oldLow || newHigh > oldHigh);
}

function rejection(bar:Candle, side:number) {
  const ratio = bodyRatio(bar);
  if (ratio < .1 || ratio > .4) return false;
  const lower = Math.min(bar.open,bar.close) - bar.low;
  const upper = bar.high - Math.max(bar.open,bar.close);
  const long = side > 0 ? lower : upper, short = side > 0 ? upper : lower;
  return long >= Math.max(2 * body(bar),.55 * range(bar)) && short <= .25 * range(bar);
}

const inside = (bar:Candle, outer:Candle) => bar.high <= outer.high && bar.low >= outer.low;
const beyond = (bar:Candle, outer:Candle, side:number) => side > 0 ? bar.close > outer.high : bar.close < outer.low;

/** Patterns become available at the final candle. Call this with already closed frame bars. */
export function candlePatternsAt(bars:readonly Candle[], index=bars.length-1):CandlePattern[] {
  if (!Number.isInteger(index) || index < 6 || index >= bars.length) return [];
  const current = bars[index], previous = bars[index-1], side = direction(current);
  if (!side || !valid(current) || !valid(previous)) return [];
  const result:CandlePattern[] = [];
  const add = (id:CandlePatternId, group:CandlePatternGroup, label:string, start:number) => {
    result.push({id,group,label,start:bars[start].time,time:current.time});
  };
  const reversal = side > 0 ? 'BULL_REVERSAL' : 'BEAR_REVERSAL';
  if (trendBefore(bars,index-1) === -side) {
    if (engulfing(previous,current)) {
      add(side > 0 ? 'BULL_ENGULFING' : 'BEAR_ENGULFING',reversal,
        side > 0 ? 'Nhấn chìm tăng' : 'Nhấn chìm giảm',index-1);
    }
    if (rejection(previous,side) && beyond(current,previous,side)) {
      add(side > 0 ? 'HAMMER_CONFIRMED' : 'SHOOTING_STAR_CONFIRMED',reversal,
        side > 0 ? 'Búa có nến xác nhận' : 'Sao băng có nến xác nhận',index-1);
    }
  }

  const continuation = side > 0 ? 'BULL_CONTINUATION' : 'BEAR_CONTINUATION';
  const outer = bars[index-2];
  if (valid(outer) && trendBefore(bars,index-2) === side && direction(outer) === side && bodyRatio(current) >= .45
      && inside(previous,outer) && (previous.high < outer.high || previous.low > outer.low) && beyond(current,outer,side)) {
    add(side > 0 ? 'INSIDE_UP' : 'INSIDE_DOWN',continuation,
      side > 0 ? 'Inside bar thoát lên' : 'Inside bar thoát xuống',index-2);
  }

  const first = bars[index-4], consolidation = bars.slice(index-3,index);
  if (valid(first) && trendBefore(bars,index-4) === side && direction(first) === side && bodyRatio(first) >= .55
      && bodyRatio(current) >= .55 && beyond(current,first,side)
      && consolidation.every(bar => valid(bar) && inside(bar,first) && body(bar) <= .6 * body(first))
      && consolidation.filter(bar => direction(bar) === -side).length >= 2 && side * (previous.close - first.close) < 0) {
    add(side > 0 ? 'RISING_THREE' : 'FALLING_THREE',continuation,
      side > 0 ? 'Ba nến nghỉ trong xu hướng tăng' : 'Ba nến nghỉ trong xu hướng giảm',index-4);
  }
  return result;
}
