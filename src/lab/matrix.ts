import type { Feed, Settings } from '../model';
import type { SmartFrame, SmartId } from '../smart-filters';
import { EXACT_SMART_PRESETS, supportsSmartFrame } from '../smart-filters';
import {
  type StrategyResult,
  type StrategyOptions,
  type Segment,
  type Period,
  runStrategySymbol,
  evidenceStatus,
  feedFingerprint,
} from '../strategy-lab/backtest';
import { STRATEGY_VERSION } from '../strategy-lab/rules';
import { EXIT_VERSION } from '../exit-engine';
import type { BacktestResult } from '../backtest';
import { closedDaily } from '../money-flow/pack';
import { vnDateFromUnix as day } from '../quant/dates';
import { liquidity20 } from '../liquidity';
export const schema = 'matrix-1/' + STRATEGY_VERSION + '/' + EXIT_VERSION;
export const periods = { full: 'Toàn kỳ', train: 'Train', test: 'Test' };
export const ruleNames = new Map(EXACT_SMART_PRESETS.map((p) => [p.id, p.name]));
export type Frames = SmartFrame | 'DW';
export function plan(ids: SmartId[], frames: Frames) {
  return (['D', 'W'] as const).flatMap((frame) =>
    frames === 'DW' || frames === frame
      ? [...new Set(ids)]
          .filter((id) => ruleNames.has(id) && supportsSmartFrame(id, frame))
          .map((id) => ({ id, frame }))
      : [],
  );
}
export function key(r: { id: SmartId; frame: SmartFrame }) {
  return r.id + '/' + r.frame;
}
export function reference(r: { id: SmartId; frame: SmartFrame; symbol: string }) {
  return r.symbol + '/' + key(r);
}
export interface Run {
  id: string;
  version: string;
  settings: Settings;
  mode: string;
  options: StrategyOptions;
  frames: Frames;
  symbols: string[];
  startedAt: string;
  benchmark?: Feed;
  source: string;
  stamps?: Record<string, string>;
  sectors: Record<string, string>;
  boards: Record<string, StrategyOptions['config']['exchange']>;
}
export function optionsFor(run: Run, symbol: string) {
  return {
    ...run.options,
    config: { ...run.options.config, exchange: run.boards[symbol], minTrades: run.options.minTestTrades },
  };
}
export function signature(run: Run, symbol: string, feed: Feed) {
  const { clock, ...options } = optionsFor(run, symbol);
  return JSON.stringify([
    run.version,
    symbol,
    run.mode,
    run.frames,
    options,
    run.settings,
    feedFingerprint(feed),
    feed.priceBasis,
    feedFingerprint(run.benchmark),
    run.benchmark?.priceBasis,
    clock && closedDaily(feed.candles, clock).length,
  ]);
}
function summarize(s: Segment) {
  const { trades, netReturnPct, winRate, wilsonLow, maxDrawdownPct, profitFactor, expectancy, avgHold, endEquity } =
    s.metrics;
  return {
    trades,
    netReturnPct,
    winRate,
    wilsonLow,
    maxDrawdownPct,
    profitFactor,
    expectancy,
    avgHold,
    endEquity,
    meanTradePct: s.meanTradePct,
    first: s.first,
    last: s.last,
    open: !!s.openPosition,
  };
}
export function summary(r: StrategyResult, min: number) {
  return {
    symbol: r.symbol,
    id: r.id,
    frame: r.frame,
    full: summarize(r.full),
    test: summarize(r.test),
    train: summarize(r.train),
    stress: r.costStress?.metrics.netReturnPct,
    positive: r.positiveFolds,
    folds: r.nonemptyFolds,
    evidence: evidenceStatus(r, min),
    match: r.currentMatch,
    trigger: r.currentTrigger,
    regimes: r.test.regimes?.map(({ regime, diagnostics: { n, returnPct, mfe, mae } }) => ({
      regime,
      diagnostics: { n, returnPct, mfe, mae },
    })),
  };
}
export type Cell = ReturnType<typeof summary>;
export type Block = { rows: Cell[]; signature: string; feed: Feed; liquidity: number };
export interface Detail {
  row: StrategyResult;
  reports: Partial<Record<Period, BacktestResult>>;
}
export function compute(
  symbol: string,
  feed: Feed,
  benchmark: Feed | undefined,
  settings: Settings,
  options: StrategyOptions,
  frames: Frames,
  detail: boolean,
  progress?: (n: number) => void,
) {
  const rows: Cell[] = [],
    jobs = plan(options.ids, frames);
  if (!jobs.length || (detail && jobs.length !== 1)) throw Error('Tổ hợp không hợp lệ.');
  const reports: Detail['reports'] = {};
  let selected: Detail | undefined;
  for (const frame of ['D', 'W'] as const) {
    const ids = jobs.filter((j) => j.frame === frame).map((j) => j.id);
    if (!ids.length) continue;
    runStrategySymbol(
      symbol,
      feed,
      benchmark,
      settings,
      { ...options, ids, frame },
      undefined,
      (r) => {
        rows.push(summary(r, options.minTestTrades));
        if (detail) selected = { row: r, reports };
        if (rows.length % 5 === 0 || rows.length === jobs.length) progress?.(rows.length);
      },
      detail
        ? (period, result) => {
            reports[period] = result;
          }
        : undefined,
    );
  }
  const train = rows[0].train;
  const liquidity =
    liquidity20(
      undefined,
      closedDaily(feed.candles, feed.fetchedAt).filter((c) => day(c.time) <= train.last),
      0,
    ).avgValue20 ?? 0;
  return { rows, liquidity, selected };
}
export function validateDetail(row: Cell, d: Detail) {
  if (reference(row) !== reference(d.row)) throw Error('Sai ô kết quả.');
  for (const p of Object.keys(d.reports) as Period[]) {
    const report = d.reports[p]!,
      m = report.metrics;
    if (
      row[p].first !== day(report.firstTime) ||
      row[p].last !== day(report.lastTime) ||
      row[p].endEquity !== m.endEquity ||
      row[p].trades !== m.trades ||
      row[p].maxDrawdownPct !== m.maxDrawdownPct
    )
      throw Error('Dữ liệu chi tiết khác kết quả đã lưu. Hãy chạy lại.');
  }
}
export const measures = {
  netReturnPct: 'Lợi nhuận ròng %',
  wilsonLow: 'Wilson thấp %',
  winRate: 'Win rate %',
  profitFactor: 'Profit factor',
  maxDrawdownPct: 'Max DD %',
  expectancy: 'Kỳ vọng (đ)',
  meanTradePct: 'TB mỗi lệnh %',
  trades: 'Lệnh đóng',
};
export type Measure = keyof typeof measures;
export function rank(a: Cell, b: Cell, k: Measure, min: number) {
  const x = a.train,
    y = b.train;
  return (
    Number(y.trades >= min) - Number(x.trades >= min) ||
    (y[k] ?? -Infinity) - (x[k] ?? -Infinity) ||
    y.trades - x.trades ||
    reference(a).localeCompare(reference(b))
  );
}
