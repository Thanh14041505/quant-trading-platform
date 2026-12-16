const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const med = (a) =>
  a.length
    ? avg([...a].sort((a, b) => a - b).slice(Math.floor((a.length - 1) / 2), Math.floor(a.length / 2) + 1))
    : null;
// Fixed scales. No standardisation on future observations.
export function features(bars) {
  const b = bars.slice(-61);
  if (b.length !== 61 || b.some((x) => !(x.close > 0 && x.volume >= 0))) return;
  const prices = b.map((x) => x.close),
    min = Math.min(...prices),
    range = Math.max(...prices) - min;
  const last = b.at(-1),
    v = avg(b.slice(-21, -1).map((x) => x.volume));
  const cash = b.slice(-20).map((x) => (x.volume * x.close) / 1e9);
  if (!v || !range || cash.some((x) => !(x > 0))) return;
  const impact = avg(cash.map((x, i) => (Math.abs(prices[41 + i] / prices[40 + i] - 1) * 10000) / x));
  const vector = [
    (last.close - min) / range,
    Math.log1p(last.volume / v),
    Math.log10(avg(cash)),
    Math.log10(1 + impact)
  ];
  return vector.every(Number.isFinite) ? vector : undefined;
}
export function neighbors(target, rows, sectors = {}) {
  if (!target?.vector) return [];
  const seen = new Set();
  return rows
    .filter(
      ({ ticket: t, result: r }) =>
        r.state === 'CLOSED' &&
        r.knownOn < target.session &&
        t.session < target.session &&
        t.vector &&
        t.regime === target.regime &&
        t.playbook === target.playbook &&
        t.status === target.status
    )
    .map((x) => ({
      ...x,
      distance: Math.hypot(
        ...target.vector.map((v, i) => v - x.ticket.vector[i]),
        (target.score - x.ticket.score) / 30,
        sectors[target.symbol] &&
          sectors[x.ticket.symbol] &&
          sectors[target.symbol] !== sectors[x.ticket.symbol]
          ? 0.5
          : 0
      )
    }))
    .filter((x) => x.distance <= 1.25)
    .sort((a, b) => a.distance - b.distance || b.ticket.session.localeCompare(a.ticket.session))
    .filter((x) => !seen.has(x.ticket.session) && seen.add(x.ticket.session))
    .slice(0, 50);
}
export function stats(rows) {
  const closed = rows
    .filter((x) => x.result.state === 'CLOSED')
    .sort((a, b) => a.ticket.session.localeCompare(b.ticket.session));
  const n = closed.length,
    rs = closed.map((x) => x.result);
  const decided = n + rows.filter((x) => ['NO_FILL', 'LOCKED'].includes(x.result.state)).length;
  const locked = rows.filter((x) => x.result.state === 'LOCKED').length;
  const base = { n, locked, issued: rows.length, fill: decided ? (100 * (n + locked)) / decided : null };
  if (n < 30) return base;
  const rate = rs.filter((r) => r.barrier === 'TP1').length / n,
    z = 1.96,
    mid = rate + (z * z) / (2 * n),
    dev = z * Math.sqrt((rate * (1 - rate) + (z * z) / (4 * n)) / n);
  let peak = 1,
    value = 1,
    dd = 0,
    gain = 0,
    loss = 0;
  for (const r of rs) {
    value *= 1 + r.netPct / 100;
    peak = Math.max(value, peak);
    dd = Math.min(dd, 100 * (value / peak - 1));
    gain += Math.max(0, r.netPct);
    loss += Math.max(0, -r.netPct);
  }
  return {
    ...base,
    win: (100 * rs.filter((r) => r.netPct > 0).length) / n,
    mean: avg(rs.map((r) => r.netPct)),
    pf: loss ? gain / loss : null,
    dd,
    mfe: avg(rs.map((r) => r.mfe).filter(Number.isFinite)),
    mae: avg(rs.map((r) => r.mae).filter(Number.isFinite)),
    held: med(rs.map((r) => r.held + 1)),
    tp: 100 * rate,
    band: [mid - dev, mid + dev].map((v) => (100 * v) / (1 + (z * z) / n))
  };
}
