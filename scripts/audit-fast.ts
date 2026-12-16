// node --import tsx scripts/audit-fast.ts <directory with VNDirect JSON responses> [as-of date]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { scannerPrices } from '../src/provider-prices.mjs';
import { analyze, defaults, type Feed } from '../src/model';
import { buildRecommendations } from '../src/recommend/engine';
import { fastReport } from '../src/recommend/fast-report';
import { replayFast } from '../src/recommend/fast-replay';
import { tradingCosts } from '../src/trading-costs';
import { vnDateFromUnix as day } from '../src/quant/dates';
const dir = process.argv[2],
  end = process.argv[3] ?? '2026-12-16';
const cases = 'GEE KLB AAS PAN ANV BFC PNJ'.split(' ');
const symbols = readdirSync(dir)
  .filter((n) => /^[A-Z][A-Z0-9]+\.json$/.test(n) && n !== 'VNINDEX.json')
  .map((n) => n.slice(0, -5))
  .sort();
const data = Object.fromEntries(
  ['VNINDEX', ...symbols].map((s) => [s, JSON.parse(readFileSync(join(dir, s + '.json'), 'utf8')).data])
);
function feed(s: string, date: string): Feed {
  const fetchedAt = Date.parse(date + 'T17:00:00+07:00');
  return {
    ...scannerPrices(
      s,
      data[s].filter((x: { date: string }) => x.date <= date),
      800,
      date,
      fetchedAt
    ),
    source: 'VNDirect',
    fetchedAt,
    cached: false
  };
}
const bm = feed('VNINDEX', end).candles;
const days = bm.map((b) => day(b.time));
const cache = new Map<string, string>();
const { buyFactor, sellFactor } = tradingCosts(defaults);
const recent = days.at(-160)!;
const samples = ['older', 'recent'].map(() => ({
  baseline: [] as number[],
  alerts: [] as number[],
  trades: [] as number[],
  plans: 0,
  locked: 0,
  checkedPlans: 0,
  checkedTrades: [] as number[],
  checkedLocked: 0,
  checkedUnavailable: 0,
  unavailable: 0
}));
function summary(xs: number[]) {
  const n = xs.length;
  return {
    n,
    mean: n ? +(xs.reduce((s, x) => s + x, 0) / n).toFixed(3) : null,
    at2: xs.filter((x) => x >= 2).length,
    at3: xs.filter((x) => x >= 3).length,
    negative: xs.filter((x) => x < 0).length
  };
}
// For each provisional BUY replay the actual Scanner vetoes for that symbol
// and the contemporaneous breadth of the other, non-example universe.
const peers = symbols.filter((s) => !cases.includes(s));
const histories = Object.fromEntries(['VNINDEX', ...peers].map((s) => [s, feed(s, end)]));
function passesScanner(symbol: string, date: string) {
  const fetchedAt = Date.parse(date + 'T17:00:00+07:00');
  const feeds: Record<string, Feed> = {};
  for (const [s, f] of Object.entries(histories)) {
    const candles = f.candles.filter((b) => day(b.time) <= date);
    if (!candles.length) continue;
    feeds[s] = { ...f, candles, fetchedAt, sessionDate: day(candles.at(-1)!.time), activity: undefined };
  }
  const a = analyze(symbol, feeds[symbol], feeds.VNINDEX, defaults, false, false, fetchedAt);
  const report = buildRecommendations([a], feeds, defaults, undefined, 'live', {}, fetchedAt);
  return !!fastReport([a], feeds, peers, defaults, report, {}, fetchedAt)?.buys.length;
}
const events: object[] = [];
for (const symbol of symbols) {
  const stock = histories[symbol] ?? feed(symbol, end);
  const named = cases.includes(symbol);
  const replay = replayFast(stock, bm, defaults, named ? 21 : 420, cache);
  if (named) {
    for (const { read: r, outcome: o } of replay)
      events.push({
        symbol,
        day: r.date,
        setup: r.candidates.map((x) => x.name),
        state: r.state,
        reason: r.reasons,
        netIfOpen: o.status === 'OBSERVED' ? o.net : null
      });
    continue;
  }
  const rows = new Map(replay.map((x) => [x.read.date, x]));
  const c = stock.candles;
  let next = 0,
    nextChecked = 0;
  for (let i = Math.max(59, c.length - 420); i < c.length; i++) {
    const date = day(c[i].time),
      j = days.indexOf(date);
    if (j < 200 || date < days.at(-420)!) continue;
    const v = samples[Number(date >= recent)],
      r = rows.get(date);
    const entry = c[i + 1],
      exit = c[i + 3];
    if (
      j + 3 < days.length &&
      exit &&
      day(entry.time) === days[j + 1] &&
      day(c[i + 2].time) === days[j + 2] &&
      c[i + 2].volume > 0 &&
      day(exit.time) === days[j + 3] &&
      entry.volume > 0 &&
      exit.volume > 0 &&
      entry.high > entry.low &&
      exit.high > exit.low
    ) {
      const net = 100 * ((exit.close * sellFactor) / (entry.open * buyFactor) - 1);
      v.baseline.push(net);
      if (r && r.read.state !== 'LATE') v.alerts.push(net);
    }
    if (!r || r.read.state !== 'BUY') continue;
    const out = r.outcome;
    if (j >= nextChecked && passesScanner(symbol, date)) {
      v.checkedPlans++;
      if (out.status !== 'OBSERVED') v.checkedUnavailable++;
      else if (out.tradeNet != null) {
        v.checkedTrades.push(out.tradeNet);
        if (out.breached) v.checkedLocked++;
        nextChecked = j + 3;
      }
    }
    if (j < next) continue;
    v.plans++;
    if (out.status !== 'OBSERVED') {
      v.unavailable++;
      continue;
    }
    if (out.tradeNet == null) continue;
    v.trades.push(out.tradeNet);
    if (out.breached) v.locked++;
    next = j + 3;
  }
}
console.log(
  JSON.stringify({
    end,
    older: days.at(-420),
    recent,
    symbols,
    cases,
    periods: samples.map((x) => ({
      ...x,
      trades: summary(x.trades),
      checkedTrades: summary(x.checkedTrades),
      baseline: summary(x.baseline),
      alerts: summary(x.alerts)
    }))
  })
);
for (const x of events) console.log(JSON.stringify(x));
// Check the unmodified Scanner/Focus routing only on the seven reported cases.
if (process.argv.includes('--scanner')) {
  for (const date of days.slice(-21)) {
    const feeds = Object.fromEntries(['VNINDEX', ...cases].map((s) => [s, feed(s, date)]));
    const now = feeds.VNINDEX.fetchedAt;
    const all = cases.map((s) => analyze(s, feeds[s], feeds.VNINDEX, defaults, false, false, now));
    const rep = buildRecommendations(all, feeds, defaults, undefined, 'live', {}, now);
    console.log(
      JSON.stringify({
        date,
        regime: rep.regime,
        original: [...rep.tplusExecution].map(([s, e]) => [s, e.status, e.gates.map((g) => g.id)])
      })
    );
  }
}
