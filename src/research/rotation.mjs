import { change, mean, sum } from './market.mjs';
export const zones = ['Cải thiện', 'Dẫn dắt', 'Tụt hậu', 'Hạ nhiệt'];
export function rotation(rows, index, scope, membership) {
  if (index.length < 46) return [];
  const valid = rows.filter((r) => r.industry && r.bars.length >= 46 && r.volume > 0);
  const total = sum(valid.map((r) => sum(r.values.slice(-5))));
  const move = (bars, i) => change(bars.at(-1 - i).close, bars.at(-21 - i).close);
  return [...new Set(valid.map((r) => r.industry))]
    .flatMap((name) => {
      const members = valid.filter((r) => r.industry === name);
      const count = scope.filter((s) => membership[s]?.name === name).length;
      if (members.length < 3 || members.length < count * 0.7) return [];
      const series = Array.from(
        { length: 26 },
        (_, i) => mean(members.map((r) => move(r.bars, i))) - move(index, i)
      );
      const path = series.slice(0, 21).map((rs, i) => {
        const delta = rs - series[i + 5];
        return { rs, delta, zone: zones[(delta >= 0 ? 0 : 2) + (rs >= 0 ? 1 : 0)] };
      });
      const stocks = members
        .map((r) => ({ ...r, rs: move(r.bars, 0) - move(index, 0), prior: move(r.bars, 5) - move(index, 5) }))
        .sort((a, b) => b.rs - a.rs);
      return [
        {
          name,
          stocks,
          count,
          path,
          share: total ? (100 * sum(members.map((r) => sum(r.values.slice(-5))))) / total : null,
          ...path[0]
        }
      ];
    })
    .sort((a, b) => b.rs - a.rs);
}
