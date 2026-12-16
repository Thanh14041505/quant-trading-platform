import { useMemo, useState } from 'react';
import { resistance, extremes } from './radar.mjs';
import { Grid, num } from './ui.jsx';
import { minimum } from '../overview/LiquidityFilter';
export function Radar({ rows, market, mood, filter, onOpen, ready }) {
  const [mode, setMode] = useState('all');
  const [selected, setSelected] = useState('');
  const turn = useMemo(() => extremes(rows, market.benchmark, market.requested, mood), [rows, market, mood]);
  const floor = minimum(filter);
  const sample = useMemo(
    () =>
      rows
        .filter((r) => r.verified && (floor == null || (r.avgValue20 >= floor && r.avgValue20 != null)))
        .map((r) => resistance(r, market.benchmark))
        .filter(Boolean),
    [rows, market, floor]
  );
  const list = sample
    .filter((r) => mode !== 'tight' || r.tight)
    .sort((a, b) =>
      mode === 'red'
        ? (b.rates ?? -1) - (a.rates ?? -1)
        : Number(b.tight) - Number(a.tight) || b.hits - a.hits
    );
  const stock = list.find((r) => r.symbol === selected) ?? list[0];
  return (
    <details>
      <summary>
        Radar đỉnh / đáy · {turn?.stage ?? 'Thiếu mẫu'} · {sample.filter((r) => r.tight).length} nền co hẹp
      </summary>
      {turn && (
        <>
          <div className="lab-duo">
            {[turn.bottom, turn.top].map((checks, i) => (
              <div key={i}>
                <b>
                  {i ? 'Rủi ro đỉnh' : 'Tín hiệu đáy'} · {checks.filter((x) => x[1]).length}/8
                </b>
                {checks.map(([label, hit]) => (
                  <div key={label} style={{ color: hit ? (i ? '#ff91a2' : '#6be4bc') : '#94aac4' }}>
                    {hit ? '✓' : '·'} {label}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p>
            {turn.n} mã · Mất đáy 20 phiên {num(turn.floor)} làm yếu kịch bản hồi. Vượt và giữ đỉnh{' '}
            {num(turn.ceiling)} với độ rộng tăng làm yếu kịch bản phân phối. Tâm lý {mood ?? 'thiếu mẫu'}.
          </p>
        </>
      )}
      <label>
        Lọc radar{' '}
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="all">Mức đạt cạn cung</option>
          <option value="tight">Chỉ nền co hẹp</option>
          <option value="red">Sức mạnh phiên đỏ</option>
        </select>
      </label>
      {stock && (
        <p>
          <button
            className="ov-link"
            disabled={!ready.has(stock.symbol)}
            onClick={() => onOpen(stock.symbol)}
          >
            {stock.symbol} ↗
          </button>{' '}
          · Đỉnh {num(stock.high, 0)} đ ·{' '}
          {stock.checks.map(([k, hit]) => (hit ? '✓ ' : '× ') + k).join(' · ')}
        </p>
      )}
      <Grid
        headers={[
          'Mã',
          'Trạng thái',
          'Đạt',
          'Co biên %',
          'Co KL %',
          'Cách đỉnh %',
          'Vượt phiên đỏ %',
          'Số đỏ',
          'Beta giảm',
          'Capture ↓ %',
          'Capture ↑ %',
          'DD60 %',
          'DD120 %',
          'Phiên dưới đỉnh 120'
        ]}
        rows={list.map((r) => [
          r.symbol,
          <button className="ov-link" onClick={() => setSelected(r.symbol)}>
            {r.symbol}
          </button>,
          r.label,
          r.hits + '/8',
          num(r.width != null ? 100 * (1 - r.width) : null),
          num(r.quiet != null ? 100 * (1 - r.quiet) : null),
          num(r.gap),
          num(r.rates),
          r.red,
          num(r.beta),
          num(r.down),
          num(r.up),
          num(r.sixty.depth),
          num(r.long?.depth),
          r.long?.age ?? '—'
        ])}
      />
      <small>
        Dùng ngưỡng GTGD của Amihud. Capture là tỷ số tổng lợi suất ngày của mã và VNINDEX trên các phiên cùng
        chiều chỉ số trong 60 phiên, cần ít nhất 5 phiên. DD là sụt giảm sâu nhất từ đỉnh. Cạn cung cần co
        biên, co KL, giữ MA20 và đạt ít nhất 5/8. Checklist hỗ trợ quan sát, không cấp lệnh.
      </small>
    </details>
  );
}
