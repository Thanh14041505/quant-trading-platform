import { sum, mean, median, change } from './market.mjs';
import { isIsoDay } from '../hold/catalog.mjs';
export const VN30 =
  'ACB BID BSR CTG FPT GAS GVR HDB HPG LPB MBB MCH MSN MWG SAB SHB SSB SSI STB TCB TCX VCB VHM VIB VIC VJC VNM VPB VPL VRE'.split(
    ' '
  );

// Compare consecutive blocks on a fixed set. VN30 is a reference subset,
// never a fourth tier. Its denominator does not depend on the cap endpoint.
export function allocation(rows, observations, day, n, requested) {
  const data = rows
    .filter((r) => r.bars.length >= 2 * n && r.volume > 0)
    .map((r) => ({
      symbol: r.symbol,
      cash: sum(r.values.slice(-n)),
      before: sum(r.values.slice(-2 * n, -n)),
      move: change(r.price, r.bars.at(-1 - n).close),
      impact: r.verified ? r.windows[1]?.score : null
    }));
  const caps = new Map();
  for (const x of observations) {
    if (
      !isIsoDay(x.reportDate) ||
      x.reportDate > day ||
      Date.parse(day) - Date.parse(x.reportDate) > 7 * 864e5 ||
      !(x.valueVnd > 0 && Number.isFinite(x.valueVnd))
    )
      continue;
    const prior = caps.get(x.symbol);
    if (!prior || prior.reportDate < x.reportDate) caps.set(x.symbol, x);
    else if (prior.reportDate === x.reportDate && prior.valueVnd !== x.valueVnd)
      caps.set(x.symbol, { ...x, valueVnd: null });
  }
  function group(name, stocks, base) {
    const total = sum(base.map((s) => s.cash)),
      prev = sum(base.map((s) => s.before));
    const cash = sum(stocks.map((s) => s.cash)),
      before = sum(stocks.map((s) => s.before));
    const valid = stocks.length > 0 && total > 0 && prev > 0;
    return {
      name,
      n: stocks.length,
      share: valid ? (100 * cash) / total : null,
      delta: valid ? 100 * (cash / total - before / prev) : null,
      daily: stocks.length ? cash / n / 1e9 : null,
      growth: change(cash, before),
      move: mean(stocks.map((s) => s.move)),
      positive: stocks.length ? (100 * stocks.filter((s) => s.move > 0).length) / stocks.length : null,
      impact: median(stocks.flatMap((s) => s.impact ?? [])),
      members: [...stocks].sort((a, b) => b.cash - a.cash)
    };
  }
  const subset = data.filter((s) => VN30.includes(s.symbol));
  const rest = data.filter((s) => !VN30.includes(s.symbol));
  const missing = VN30.filter((k) => !subset.some((s) => s.symbol === k));
  const reference = [group('VN30', subset, data), group('Ngoài VN30', rest, data)];
  const sorted = data
    .filter((s) => caps.get(s.symbol)?.valueVnd > 0)
    .sort(
      (a, b) => caps.get(b.symbol).valueVnd - caps.get(a.symbol).valueVnd || a.symbol.localeCompare(b.symbol)
    );
  const count = sorted.length,
    cut = Math.floor(count / 3);
  const bins =
    count >= Math.max(9, requested * 0.7)
      ? [sorted.slice(0, cut), sorted.slice(cut, -cut), sorted.slice(-cut)].map((stocks, i) =>
          group(['Lớn', 'Vừa', 'Nhỏ'][i], stocks, sorted)
        )
      : [];
  const leader = bins.filter((g) => g.delta > 0.005).sort((a, b) => b.delta - a.delta)[0];
  const rotation = leader && leader.move > 0 && leader.positive >= 50 && leader.growth > 0;
  return { count, bins, reference, missing, eligible: data.length, leader, rotation };
}
