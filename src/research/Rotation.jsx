import { useMemo, useState } from 'react';
import { rotation, zones } from './rotation.mjs';
import { Stats, Grid, num, Plot } from './ui.jsx';
import { cachedParticipants } from '../overview/evidence';
import { actorCoverage } from '../institutional/ParticipantSummary';
import { inferCycle, phases } from '../desk/cycle';
import { resistance } from './radar.mjs';

export function Brief({ m, market, mood, priorMood, liquidity }) {
  const cycle = inferCycle(m, market.benchmark),
    phase = phases[cycle.phase];
  const delta = mood != null && priorMood != null ? mood - priorMood : null;
  return (
    <section className="ov-card ov-wide research">
      <h2>
        Bản tin {market.asOf} · {phase?.name ?? 'Chờ xác nhận'}
      </h2>
      <Stats
        items={[
          ['VNINDEX · 5 phiên', num(m.index5) + '%'],
          ['Trên MA20', num(m.breadth[0].pct) + '%'],
          ['Δ độ rộng MA50 · 5 phiên', num(m.delta50) + ' đ%'],
          ['Đỉnh / đáy mới 20 phiên', m.newHigh20 + ' / ' + m.newLow20],
          ['Tâm lý · Δ5', num(mood) + ' · ' + num(delta)],
          ['GTGD 5/20', num(liquidity.ratio) + '×']
        ]}
      />
      <p>
        {phase?.action ?? cycle.why}{' '}
        {m.index5 > 0 && m.delta50 < 0
          ? 'Chỉ số tăng nhưng ít mã giữ MA50 hơn. '
          : m.index5 < 0 && m.delta50 > 0
            ? 'Độ rộng hồi trước chỉ số. '
            : ''}
        {liquidity.ratio != null && liquidity.ratio < 0.8
          ? 'Thanh khoản yếu, kiểm tra khả năng thoát trước khi vào lệnh.'
          : ''}
      </p>
    </section>
  );
}

export function Rotation({ rows, market, scope, membership, onOpen, participants, demo, report, ready }) {
  const groups = useMemo(
    () => rotation(rows, market.benchmark, scope, membership),
    [rows, market, scope, membership]
  );
  const [selected, set] = useState(''),
    [span, trail] = useState(10);
  // Xếp theo sức mạnh 20 phiên + đà 5 phiên; mặc định mở ngành dẫn dắt mạnh nhất.
  const ranked = [...groups].sort((a, b) => b.rs + b.delta - (a.rs + a.delta));
  const views = [
    ['Đang dẫn dắt', ranked.filter((v) => v.rs > 0 && v.delta >= 0)],
    ['Đang cải thiện, nên để ý', ranked.filter((v) => v.rs <= 0 && v.delta > 0)],
    ['Đang hạ nhiệt, thận trọng', ranked.filter((v) => v.rs > 0 && v.delta < 0)]
  ];
  const g = groups.find((x) => x.name === selected) ?? views[0][1][0] ?? ranked[0];
  const actors = useMemo(
    () =>
      g && !demo
        ? cachedParticipants(
            participants,
            g.stocks.map((r) => r.symbol),
            market.benchmark,
            market.asOf
          )?.scope.windows[5]
        : null,
    [participants, g, demo, market]
  );
  if (!g) return <p>Luân chuyển ngành cần 46 phiên đồng bộ, tối thiểu 3 mã và 70% ngành.</p>;
  const max = (k) =>
    Math.max(1, ...groups.flatMap((x) => x.path.slice(0, span + 1).map((p) => Math.abs(p[k]))));
  const x = max('rs'),
    y = max('delta');
  const coords = (p) => ({ x: 50 + (43 * p.rs) / x, y: 50 + (43 * p.delta) / y });
  const points = groups.map((p) => ({
    ...coords(p),
    size: p === g ? 20 : 13,
    id: p.name,
    title: p.name + ' · ' + p.zone + ' · ' + num(p.rs),
    color: ['#57b5ff', '#42dfab', '#fa778d', '#ffc457'][zones.indexOf(p.zone)]
  }));
  const active = report?.asOf === market.asOf && !report.provisional ? report : null;
  const hit = (k, r) => active?.[k]?.some((p) => p.symbol === r.symbol);
  return (
    <>
      {views.map(([title, list]) => (
        <p key={title}>
          <strong>{title}:</strong>{' '}
          {!list.length && 'chưa có ngành nào'}
          {list.slice(0, 3).map((v) => (
            <button type="button" className="button subtle" key={v.name} onClick={() => set(v.name)}>
              {v.name} · {num(v.rs)} / {num(v.delta)}
            </button>
          ))}
        </p>
      ))}
      <p>Số đầu là hơn kém VNINDEX 20 phiên, số sau là thay đổi trong 5 phiên (điểm %).</p>
      <h2>Luân chuyển ngành · {g.name}</h2>
      <div className="session-inputs">
        <label>
          Ngành{' '}
          <select value={g.name} onChange={(e) => set(e.target.value)}>
            {groups.map((x) => (
              <option key={x.name}>{x.name}</option>
            ))}
          </select>
        </label>
        <label>
          Vệt{' '}
          <select value={span} onChange={(e) => trail(+e.target.value)}>
            {[5, 10, 20].map((n) => (
              <option key={n} value={n}>
                {n} phiên
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="lab-duo">
        <Plot
          points={points}
          xLabel={'RS20 ±' + num(x) + ' đ%'}
          yLabel={'Δ5 ±' + num(y) + ' đ%'}
          quadrants={zones}
          select={set}
          current={g.name}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          >
            <polyline
              fill="none"
              stroke="#9ce8de"
              strokeWidth=".55"
              points={g.path
                .slice(0, span + 1)
                .map(coords)
                .map((p) => p.x + ',' + (100 - p.y))
                .join(' ')}
            />
          </svg>
        </Plot>
        <div>
          <h3>
            {g.path[span].zone} → {g.zone}
          </h3>
          <Stats
            items={[
              ['RS20 · đ%', num(g.rs)],
              ['Δ5 · đ%', num(g.delta)],
              ['Tỷ trọng GTGD 5P', num(g.share) + '%'],
              ['Mã đủ mẫu', g.stocks.length + '/' + g.count],
              ['Ngoại 5P', actors ? actorCoverage(actors.foreign) : '—'],
              ['Tự doanh 5P', actors ? actorCoverage(actors.proprietary) : '—']
            ]}
          />
          <p>
            RS20 là lợi suất bình quân đều 20 phiên trừ VNINDEX. Vệt kết thúc tại chấm lớn. Tỷ trọng theo giá
            × KL trong rổ có ngành và đủ 46 phiên. Cần ≥3 mã và phủ ≥70% ngành.
          </p>
        </div>
      </div>
      <Grid
        headers={['Mã', 'RS20', 'Δ5', 'RVOL20', 'Nền', 'Tín hiệu cùng phiên']}
        rows={g.stocks.map((r) => [
          r.symbol,
          <button className="ov-link" disabled={!ready.has(r.symbol)} onClick={() => onOpen(r.symbol)}>
            {r.symbol}
          </button>,
          num(r.rs),
          num(r.rs - r.prior),
          num(r.rvol20),
          resistance(r, market.benchmark)?.tight ? 'Co hẹp' : '—',
          [hit('issued', r) && 'T+', hit('hold', r) && 'Hold', r.rs > 0 && r.prior <= 0 && 'Vừa vượt chỉ số']
            .filter(Boolean)
            .join(' · ') || '—'
        ])}
      />
    </>
  );
}
