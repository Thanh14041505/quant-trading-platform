import { isIsoDay } from '../hold/catalog.mjs';
import { mean, sum, change } from './market.mjs';
// Amounts are executed VND. The last column is the actual total fee plus tax per event.
export function ledger(text, asOf) {
  const map = new Map();
  let last = '';
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const [day, symbol, type, q, p, f = '0', extra] = line
      .toUpperCase()
      .split(',')
      .map((s) => s.trim());
    const qty = Number(q),
      price = Number(p),
      fee = Number(f),
      gross = price * qty;
    const invalid = (why) => ({ error: 'Dòng ' + (i + 1) + ' · ' + why });
    if (!isIsoDay(day) || day > asOf || day < last)
      return invalid('Ngày không hợp lệ, sau phiên chốt hoặc sai thứ tự.');
    if (
      !/^[A-Z][A-Z0-9]{2,9}$/.test(symbol ?? '') ||
      extra !== undefined ||
      !['MUA', 'BAN', 'CT', 'TANG'].includes(type) ||
      !Number.isSafeInteger(qty) ||
      qty <= 0 ||
      !p ||
      !f ||
      !Number.isFinite(gross) ||
      gross > Number.MAX_SAFE_INTEGER ||
      !(fee >= 0 && Number.isFinite(fee)) ||
      (type === 'TANG' ? price !== 0 || fee !== 0 : price <= 0) ||
      (type !== 'MUA' && fee > gross)
    )
      return invalid('Kiểm tra mã, loại, số CP, giá và phí.');
    const r = map.get(symbol) ?? { symbol, qty: 0, basis: 0, realized: 0, cash: 0 };
    if (type === 'BAN') {
      if (qty > r.qty) return invalid('Bán vượt số CP ' + symbol);
      const cost = r.basis * (qty / r.qty);
      r.realized += gross - fee - cost;
      r.basis -= cost;
      r.qty -= qty;
      r.sold = (r.sold ?? 0) + qty;
    } else if (type === 'CT') r.cash += gross - fee;
    else {
      if (type === 'TANG' && !r.qty) return invalid('Chưa có vị thế để điều chỉnh cổ phiếu thưởng.');
      // Lần mua thêm thay đổi giá vốn nên bắt đầu theo dõi lại, tránh áp SL cũ.
      r.opened = day;
      r.sold = 0;
      r.adjusted = type === 'TANG';
      r.basis += gross + fee;
      r.qty += qty;
    }
    if (!Number.isSafeInteger(r.qty) || r.basis > Number.MAX_SAFE_INTEGER)
      return invalid('Vượt giới hạn số học.');
    map.set(symbol, r);
    last = day;
  }
  const stocks = [...map.values()];
  return { stocks, realized: sum(stocks.map((x) => x.realized)), cash: sum(stocks.map((x) => x.cash)) };
}
function covariance(a, b) {
  const x = mean(a),
    y = mean(b);
  return mean(a.map((v, i) => (v - x) * (b[i] - y)));
}
export function risk(positions, benchmark) {
  if (!positions.length || positions.some((p) => !(p.value > 0) || !p.verified)) return null;
  const n = Math.min(252, benchmark.length - 1, ...positions.map((p) => p.returns.length));
  if (n < 60) return null;
  const total = sum(positions.map((p) => p.value));
  const index = benchmark.slice(-n).map((b, i) => change(b.close, benchmark.at(i - n - 1).close));
  const series = positions.map((p) => p.returns.slice(-n));
  const daily = index.map((_, i) => sum(positions.map((p, j) => (series[j][i] * p.value) / total)));
  const variance = covariance(index, index);
  const beta = (r) => (variance > 0 ? covariance(r, index) / variance : null);
  let value = 1,
    peak = 1,
    dd = 0;
  for (const r of daily) {
    value *= 1 + r / 100;
    peak = Math.max(value, peak);
    dd = Math.min(dd, 100 * (value / peak - 1));
  }
  const tail = [...daily].sort((a, b) => a - b).slice(0, Math.ceil(0.05 * n));
  const pairs = [];
  for (let i = 0; i < series.length; i++)
    for (let j = 0; j < i; j++) {
      const a = series[i],
        b = series[j],
        denom = Math.sqrt(covariance(a, a) * covariance(b, b));
      if (denom > 0)
        pairs.push({ id: positions[j].symbol + ' / ' + positions[i].symbol, corr: covariance(a, b) / denom });
    }
  return {
    n,
    dd,
    beta: beta(daily),
    betas: series.map(beta),
    valueAtRisk: -tail.at(-1),
    es: -mean(tail),
    pairs: pairs.sort((a, b) => b.corr - a.corr)
  };
}
