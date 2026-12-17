import type { Analysis, Feed, Settings } from '../model';
import type { RecommendReport } from './engine';
import { calendarLagDays, vnDateFromUnix as day } from '../quant/dates';
import { daily, overviewMarket } from '../overview/market';
import { marketLiquidity } from '../overview/impact';
import { classify } from '../research/regime.mjs';
import { fastAt, type FastState } from './fast';

const priority: Record<FastState, number> = {
  BUY: 0,
  WEAK: 1,
  PRICE: 2,
  WAIT: 3,
  RISK: 3,
  THIN: 5,
  LATE: 6,
  BLOCK: 7
};
// Look at the scan BEFORE the standard shortlist cut. Never convert a buy veto
// into a permission just because a pattern scored well.
export function fastReport(
  analyses: Analysis[],
  feeds: Record<string, Feed>,
  scope: string[],
  s: Settings,
  report: RecommendReport,
  industries: Record<string, import('../workspace/industries').TradingIndustry>,
  clock = Date.now()
) {
  const bm = feeds.VNINDEX;
  const lag = calendarLagDays(report.asOf, day(clock / 1000));
  if (
    report.provisional ||
    lag < 0 ||
    lag > 3 ||
    !bm ||
    bm.priceBasis !== 'INDEX_RAW' ||
    bm.fetchedAt > clock ||
    bm.sessionDate !== report.asOf ||
    daily(bm, false).length !== bm.candles.length ||
    bm.candles.length < 201
  )
    return;
  const market = overviewMarket(feeds, scope, industries, false);
  if (!market.benchmark.length || market.asOf !== report.asOf) return;
  const liquidity = marketLiquidity(market, feeds, false);
  const flow = classify(market, liquidity);
  const sectors = new Map(report.sectorFlow.map((x) => [x.name, x]));
  const universe = new Set(scope);
  const missing: string[] = [];
  const movers: { symbol: string; change: number; five: number }[] = [];
  const rows = analyses
    .flatMap((a) => {
      const symbol = a.row.symbol,
        feed = a.feed;
      if (
        !universe.has(symbol) ||
        !feed ||
        feed.sessionDate !== report.asOf ||
        feed.fetchedAt > clock ||
        feed.priceBasis !== 'ADJUSTED_OHLC' ||
        feed.unit !== 'VND' ||
        feed.candles.length < 60 ||
        a.priceBasis?.provisional ||
        a.priceBasis?.needsRefresh ||
        a.priceBasis?.benchmarkNeedsRefresh ||
        feed.candles.at(-1)?.close !== a.row.price
      ) {
        missing.push(symbol);
        return [];
      }
      // Retrospective navigation only. A rally never enters the scoring features.
      const recent = daily(feed, false).slice(-6);
      if (
        recent.length === 6 &&
        recent.every(
          (b, i) => b.volume > 0 && b.close > 0 && day(b.time) === day(market.benchmark.at(i - 6)!.time)
        )
      ) {
        const change = 100 * (recent[5].close / recent[4].close - 1),
          five = 100 * (recent[5].close / recent[0].close - 1);
        if (change >= 4 || five >= 6) movers.push({ symbol, change, five });
      }
      const read = fastAt(feed, market.benchmark, report.regime, s, symbol);
      if (!read) return [];
      const scan = report.tplusExecution.get(symbol);
      const veto = scan?.gates.find((g) =>
        ['data', 'liquidity', 'priceFloor', 'veto', 'policy'].includes(g.id)
      );
      const sector = industries[symbol]?.name;
      const inflow = !!sectors.get(sector)?.inflow;
      const hard =
        a.row.status !== 'OK' ||
        !scan ||
        scan.excluded ||
        scan.status === 'BLOCKED' ||
        !!veto ||
        a.decision === 'BLOCKED';
      const defensive =
        ['Bán tháo', 'Áp lực phân phối'].includes(flow.state) ||
        (flow.one?.severe && Number(flow.one.move) > 0);
      if (read.state === 'BUY' && (hard || defensive)) {
        read.state = 'BLOCK';
        read.reasons.unshift(
          hard
            ? veto?.detail || scan?.reason || 'Scanner chặn mua mới.'
            : 'Áp lực bán hoặc phân kỳ âm rõ rệt trong rổ quét.'
        );
      }
      const agreement = scan?.status === 'READY' || scan?.status === 'PROBE';
      const rank = read.score + Number(inflow) + Number(agreement) + Number(a.accumulation?.state === 'BASE');
      return [
        {
          ...read,
          symbol,
          sector,
          inflow,
          rank,
          agreement,
          scanner: scan?.reason,
          base: a.accumulation?.state === 'BASE'
        }
      ];
    })
    .sort(
      (a, b) =>
        priority[a.state] - priority[b.state] ||
        b.rank - a.rank ||
        b.rs5 - a.rs5 ||
        a.symbol.localeCompare(b.symbol)
    );
  return {
    rows,
    movers: movers.sort((a, b) => b.five - a.five),
    missing,
    session: report.asOf,
    regime: report.regime,
    market: flow.state,
    breadth: flow.one?.label,
    buys: rows.filter((r) => r.state === 'BUY')
  };
}
export type FastReport = NonNullable<ReturnType<typeof fastReport>>;
