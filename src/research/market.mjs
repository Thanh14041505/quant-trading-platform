import { daily } from '../overview/market';
import { vnDateFromUnix as day } from '../quant/dates';
import { turnovers } from '../liquidity';

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs) => (xs.length ? sum(xs) / xs.length : null);
export function median(xs) {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted.length
    ? (sorted[Math.floor((xs.length - 1) / 2)] + sorted[Math.floor(xs.length / 2)]) / 2
    : null;
}
export const change = (a, b) => (b > 0 ? 100 * (a / b - 1) : null);
export function aligned(feed, benchmark, demo = false, max = 252) {
  const candles = daily(feed, demo);
  let length = 0;
  while (length < Math.min(max, benchmark.length, candles.length)) {
    const b = candles.at(-1 - length);
    if (
      !(b.close > 0 && Number.isFinite(b.close) && b.volume >= 0 && Number.isFinite(b.volume)) ||
      day(b.time) !== day(benchmark.at(-1 - length).time)
    )
      break;
    length++;
  }
  return length ? candles.slice(-length) : [];
}
export function universe(market, feeds, demo) {
  return market.quotes.map((q) => {
    const bars = aligned(feeds[q.symbol], market.benchmark, demo, 373);
    const values = bars.map((b) => b.close * b.volume);
    const returns = bars.slice(1).map((b, i) => change(b.close, bars[i].close));
    const feed = feeds[q.symbol];
    const windows = [5, 20, 60, 120].map((n) => {
      if (bars.length <= n) return null;
      const cash = turnovers(demo ? undefined : feed, bars.slice(-n), feed.fetchedAt);
      return { ...sensitivity(returns, cash.values, n), basis: cash.basis };
    });
    return { ...q, bars, values, returns, windows, verified: demo || feed.priceBasis === 'ADJUSTED_OHLC' };
  });
}

export function sensitivity(returns, values, n) {
  const cash = values.slice(-n);
  const samples = returns
    .slice(-n)
    .flatMap((r, i) => (cash[i] > 0 && Number.isFinite(r) ? [(r * 100 * 1e9) / cash[i]] : []));
  if (samples.length < Math.ceil(0.75 * n)) return { score: null };
  const up = samples.filter((x) => x > 0),
    down = samples.filter((x) => x < 0).map(Math.abs);
  const min = n === 5 ? 1 : Math.ceil(n * 0.2);
  const u = up.length >= min ? mean(up) : null,
    d = down.length >= min ? mean(down) : null;
  const score = mean(samples.map(Math.abs));
  const trimmed = samples
    .map(Math.abs)
    .sort((a, b) => a - b)
    .slice(0, -1);
  return {
    score,
    u,
    d,
    asym: u != null && d != null ? (u - d) / (u + d) : null,
    positive: up.length,
    negative: down.length,
    trim: mean(trimmed)
  };
}

export function liquidityRead(rows, requested, indexChange) {
  const traded = rows.filter((r) => r.volume > 0);
  const moves = traded.map((r) => r.change);
  const cash = traded.filter((r) => r.values.length >= 1);
  const top = cash.map((r) => r.values.at(-1)).sort((a, b) => b - a);
  const total = sum(top);
  const gain = sum(cash.filter((r) => r.change > 0).map((r) => r.values.at(-1)));
  const loss = sum(cash.filter((r) => r.change < 0).map((r) => r.values.at(-1)));
  const gainShare = gain + loss ? (100 * gain) / (gain + loss) : null;
  const narrow = traded.filter((r) => r.change > 0 && r.rvol20 != null && r.rvol20 < 0.8).length;
  const history = rows.filter((r) => r.values.length >= 252);
  const historyTotals = Array.from({ length: 252 }, (_, i) => sum(history.map((r) => r.values.at(i - 252))));
  const last = historyTotals.at(-1);
  const percentile =
    last > 0 && history.length >= requested * 0.7
      ? 100 * mean(historyTotals.map((v) => (v < last ? 1 : v === last ? 0.5 : 0)))
      : null;
  const averages = [5, 20, 60, 120].map((n) => {
    const valid = rows.filter((r) => r.values.length >= n);
    return {
      n,
      count: valid.length,
      value: valid.length >= requested * 0.7 ? sum(valid.map((r) => mean(r.values.slice(-n)))) / 1e9 : null
    };
  });
  const mid = median(moves),
    equal = mean(moves);
  const divergence =
    traded.length >= requested * 0.7 &&
    traded.length >= 5 &&
    moves.filter((v) => v * indexChange < 0).length > moves.length / 2;
  return {
    mid,
    equal,
    divergence,
    averages,
    percentile,
    gainShare,
    narrow,
    count: moves.length,
    historyN: history.length,
    shares: [10, 20, 50].map((n) => (top.length >= n && total ? (100 * sum(top.slice(0, n))) / total : null))
  };
}
export function flowState(read, ratio) {
  const { mid, gainShare, count, shares, divergence } = read;
  if (count < 5 || !Number.isFinite(ratio) || gainShare == null) return 'Thiếu mẫu';
  if (gainShare < 20 && mid < -2 && ratio >= 1.2) return 'Bán tháo';
  if (ratio >= 1.2 && mid < 0 && gainShare < 45) return 'Áp lực phân phối';
  if (ratio < 0.8) return 'Cạn thanh khoản';
  if (divergence || (count >= 30 && shares[0] > 50 && read.upPct < 60)) return 'Dòng tiền chọn lọc';
  if (mid < 0 && gainShare < 45) return 'Cầu suy yếu';
  if (ratio > 1.2 && mid > 0 && gainShare > 60 && read.upPct >= 60) return 'Dòng tiền bùng nổ';
  if (mid > 0 && gainShare > 55 && ratio >= 1 && read.upPct >= 55) return 'Phục hồi diện rộng';
  return 'Cân bằng';
}
