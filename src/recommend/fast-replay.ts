import {fillPrice} from '../quant/fills';
import type { Feed, Settings } from '../model';
import type { Candle } from '../quant/types';
import { vnDateFromUnix as day } from '../quant/dates';
import { detectRegime } from '../quant/regime';
import { tradingCosts } from '../trading-costs';
import { fastAt, validBar, type FastRead } from './fast';

// D is the signal close. The limit expires at the end of D+1. D+3 CLOSE is a proxy for
// the first sellable afternoon. Highs (including D+3 morning) never settle a trade.
export function settleFast(signal: FastRead, future: Candle[], calendar: Candle[], s: Settings) {
  const entry = future[0];
  if (!entry || !calendar[0]) return { status: 'PENDING' } as const;
  if (
    !validBar(entry) ||
    day(entry.time) <= signal.date ||
    day(entry.time) !== day(calendar[0].time) ||
    !(entry.volume > 0 && entry.open > 0 && entry.high > entry.low)
  )
    return { status: 'UNAVAILABLE' } as const;
  const { buyFactor, sellFactor } = tradingCosts(s);
  // A touch alone does not prove a fill. Count a strict cross at the limit,
  // including subsequent drawdowns. Never censor an adverse low after entry.
  const plan = signal.plan;
  const filled =
    !!plan &&
    entry.open >= plan.floor &&
    entry.open <= signal.price * 1.025 &&
    (entry.open <= plan.cap || entry.low < plan.cap);
  const fill = filled ? Math.min(entry.open, plan.cap) : null;
  if (future.length < 3 || calendar.length < 3) return { status: 'PENDING' } as const;
  const exit = future[2];
  if (
    future
      .slice(0, 3)
      .some(
        (b, i) =>
          !validBar(b) ||
          day(b.time) !== day(calendar[i].time) ||
          (i > 0 && day(b.time) <= day(future[i - 1].time)) ||
          !(b.volume > 0)
      ) ||
    !(exit.high > exit.low && exit.close > 0)
  )
    return { status: 'UNAVAILABLE' } as const;
  const net=(quote:number)=>{
    if(!plan?.board)return 100*((exit.close*sellFactor)/(quote*buyFactor)-1);
    const {slip,buyFeeRate,sellFeeRate}=tradingCosts(s);
    const buy=fillPrice(quote,'BUY',slip,plan.board)*(1+buyFeeRate);
    return 100*(fillPrice(exit.close,'SELL',slip,plan.board)*(1-sellFeeRate)/buy-1);
  };
  return {
    status: 'OBSERVED',
    filled,
    fill,
    tradeNet: fill ? net(fill) : null,
    open: entry.open,
    close: exit.close,
    buyDate: day(entry.time),
    sellDate: day(exit.time),
    net: net(entry.open),
    breached: future.slice(0, 3).some((b) => b.low <= signal.stop)
  } as const;
}

export function replayFast(
  feed: Feed,
  index: Candle[],
  s: Settings,
  count = 21,
  regimes = new Map<string, string>(),symbol?:string
) {
  const result = [];
  const c = feed.candles,
    calendar = index.map((b) => day(b.time));
  for (let i = Math.max(59, c.length - count); i < c.length; i++) {
    const sessionDate = day(c[i].time),
      j = calendar.lastIndexOf(sessionDate);
    if (j < 200) continue;
    const candles = c.slice(0, i + 1),
      benchmark = index.slice(0, j + 1);
    const regime = regimes.get(sessionDate) ?? detectRegime(benchmark).regime;
    regimes.set(sessionDate, regime);
    const fetchedAt = Date.parse(sessionDate + 'T17:00:00+07:00');
    // Historical replay uses estimated turnover consistently. No later matched-value snapshot.
    const snapshot = {
      ...feed,
      sessionDate,
      fetchedAt,
      candles,
      activity: undefined,
      jumps: feed.jumps?.filter((d) => d <= sessionDate)
    };
    const read = fastAt(snapshot, benchmark, regime, s, symbol);
    if (!read) continue;
    const outcome = settleFast(read, c.slice(i + 1, i + 4), index.slice(j + 1, j + 4), s);
    result.push({ read, outcome });
  }
  return result.reverse();
}
