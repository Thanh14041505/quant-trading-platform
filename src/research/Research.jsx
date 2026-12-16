import { Rotation } from './Rotation.jsx';
import { useMemo, useState } from 'react';
import { Capital } from './Capital.jsx';
import { minimum } from '../overview/LiquidityFilter';
import { change, liquidityRead, median, sensitivity, universe } from './market.mjs';
import './research.css';

import { Stats, Grid, num, Plot } from './ui.jsx';
import { Radar } from './Radar.jsx';
function Asymmetry({ rows, filter, onOpen, ready }) {
  const [symbol, setSymbol] = useState(''),
    [period, setPeriod] = useState(1),
    [lag, setLag] = useState(5);
  const floor = minimum(filter),
    n = [5, 20, 60, 120][period];
  const list = rows
    .filter(
      (r) =>
        r.verified &&
        r.windows[period]?.asym != null &&
        (floor === null || (r.avgValue20 != null && r.avgValue20 >= floor))
    )
    .sort((a, b) => b.windows[period].asym - a.windows[period].asym);
  const selected = list.find((r) => r.symbol === symbol) ?? list[0];

  const w = selected?.windows[period];
  const peers = list.filter(
    (r) =>
      r !== selected &&
      r.industry &&
      r.industry === selected?.industry &&
      r.avgValue20 >= selected.avgValue20 / 2 &&
      r.avgValue20 <= selected.avgValue20 * 2
  );
  const rank = (r, k) =>
    (list.filter((x) => x.windows[period][k] < r.windows[period][k]).length / Math.max(1, list.length - 1)) *
      90 +
    5;
  const zoneAt = (offset) => {
    if (!selected) return '—';
    const sample = list
      .filter((r) => r.returns.length >= offset + n)
      .map((r) => ({
        symbol: r.symbol,
        ...sensitivity(
          r.returns.slice(0, r.returns.length - offset),
          r.values.slice(0, r.values.length - offset),
          n
        )
      }))
      .filter((r) => r.asym != null);
    const chosen = sample.find((r) => r.symbol === selected.symbol);
    if (!chosen || sample.length < 5) return '—';
    const up = chosen.u > median(sample.map((r) => r.u));
    const down = chosen.d > median(sample.map((r) => r.d));
    return up ? (down ? 'Nhạy hai chiều' : 'Nhạy tăng') : down ? 'Nhạy giảm' : 'Ổn định';
  };
  const points = list.map((r) => ({
    id: r.symbol,
    title: r.symbol + ' · A ' + num(r.windows[period].asym),
    x: rank(r, 'd'),
    y: rank(r, 'u'),
    size: Math.min(30, 8 + Math.sqrt((r.avgValue20 ?? 0) / 1e9)),
    color: r.windows[period].asym > 0 ? '#4bdcb9' : '#fb8194'
  }));
  const proxy = (i) =>
    sensitivity(
      selected.returns.slice(0, selected.returns.length - i),
      selected.values.slice(0, selected.values.length - i),
      n
    ).asym;
  const history = selected
    ? Array.from({ length: Math.min(252, selected.returns.length - n + 1) }, (_, i) => proxy(i)).filter(
        Number.isFinite
      )
    : [];
  return (
    <>
      <div className="session-inputs">
        <label>
          Cửa sổ{' '}
          <select value={period} onChange={(e) => setPeriod(+e.target.value)}>
            {[5, 20, 60, 120].map((v, i) => (
              <option value={i} key={v}>
                {v} phiên
              </option>
            ))}
          </select>
        </label>
        <label>
          Mã{' '}
          <select value={selected?.symbol ?? ''} onChange={(e) => setSymbol(e.target.value)}>
            {list.map((r) => (
              <option key={r.symbol}>{r.symbol}</option>
            ))}
          </select>
        </label>
        <label>
          So với{' '}
          <select value={lag} onChange={(e) => setLag(+e.target.value)}>
            {[5, 10, 20].map((v) => (
              <option key={v} value={v}>
                {v} phiên trước
              </option>
            ))}
          </select>
        </label>
      </div>
      {selected ? (
        <>
          <Plot
            points={points}
            current={selected.symbol}
            select={setSymbol}
            xLabel="Phân vị nhạy giảm"
            yLabel="Phân vị nhạy tăng"
            quadrants={['Nhạy tăng', 'Nhạy hai chiều', 'Ổn định', 'Nhạy giảm']}
          />
          <button
            className="ov-link"
            disabled={!ready.has(selected.symbol)}
            onClick={() => onOpen(selected.symbol)}
          >
            {selected.symbol} ↗ · {selected.industry}
          </button>
          <p>
            Vùng ước tính trên rổ lọc hiện tại · {lag} phiên trước {zoneAt(lag)} → nay {zoneAt(0)}
          </p>
          <Stats
            items={[
              [w.basis === 'MATCHED' ? 'A · GTGD khớp' : 'A · GTGD ước tính', num(w.asym)],
              ['Phiên tăng / giảm', w.positive + ' / ' + w.negative],
              [
                'A trung vị cùng ngành · ' + peers.length + ' mã',
                num(peers.length >= 3 ? median(peers.map((r) => r.windows[period].asym)) : null)
              ],
              [
                'A ước tính nay / trước',
                num(proxy(0)) + ' / ' + num(selected.returns.length >= n + lag ? proxy(lag) : null)
              ],
              [
                'Phân vị A ước tính · ' + history.length + ' kỳ',
                num(
                  proxy(0) != null && history.length >= 20
                    ? (100 * history.filter((x) => x <= proxy(0)).length) / history.length
                    : null,
                  0
                )
              ]
            ]}
          />
          <Grid
            headers={['Phiên', 'Amihud', 'Tăng', 'Giảm', 'A', 'Bỏ phiên lớn nhất']}
            rows={selected.windows.map((s, i) => [
              i,
              [5, 20, 60, 120][i],
              num(s?.score, 4),
              num(s?.u, 4),
              num(s?.d, 4),
              num(s?.asym),
              num(s?.trim, 4)
            ])}
          />
        </>
      ) : (
        <p>Thiếu quan sát trong cửa sổ này.</p>
      )}
      <p>
        A = (nhạy tăng − nhạy giảm) / tổng hai chiều. Bóng lớn theo GTGD TB20, xanh khi A dương. Phân vị đồ
        thị tính trên các mã đang lọc. So cùng ngành trong khoảng 0,5–2 lần GTGD. Lịch sử dùng giá × KL nhất
        quán. Cửa sổ 5 phiên có thể chỉ có một quan sát mỗi chiều.
      </p>
    </>
  );
}
export function Research(props) {
  const { market, feeds, demo, liquidity } = props;
  const rows = useMemo(() => universe(market, feeds, demo), [market, feeds, demo]);
  const indexChange = change(market.benchmark.at(-1).close, market.benchmark.at(-2).close);
  const read = useMemo(() => liquidityRead(rows, market.requested, indexChange), [rows, market, indexChange]);

  return (
    <section className="ov-card ov-wide research">
      <h2>Dòng tiền · Thanh khoản và phân bổ</h2>
      <Capital key={String(demo) + market.asOf + rows.map((r) => r.symbol).join()} {...props} rows={rows} />
      <Stats
        items={[
          ['VNINDEX %', num(indexChange)],
          ['Đồng trọng số %', num(read.equal)],
          ['Trung vị %', num(read.mid)],
          ['GTGD mã tăng %', num(read.gainShare)],
          ['Phân vị GTGD 252', num(read.percentile, 0)],
          ['Tăng với RVOL < 0,8', read.narrow + ' / ' + read.count]
        ]}
      />
      <details>
        <summary>Thanh khoản 5–120 phiên và mức tập trung</summary>
        <Stats
          items={read.averages.map((a) => ['TB' + a.n + ' · ' + a.count + ' mã', num(a.value, 0) + ' tỷ'])}
        />
        <p>
          Tỷ trọng GTGD top 10 / 20 / 50 · {read.shares.map((x) => num(x, 1)).join(' / ')} % · Amihud trung vị
          20 phiên {num(median(liquidity.rows.flatMap((r) => (r.raw ? [] : [r.average]))), 4)}.
        </p>
        <small>
          Thống kê dòng tiền dùng giá × KL để đồng nhất lịch sử. Phân vị 252 trên {read.historyN}/
          {market.requested} mã đủ lịch. Bộ lọc GTGD của bảng Amihud không làm thay đổi rổ phân tích thị
          trường.
        </small>
      </details>
      <Radar {...props} rows={rows} />
      <Rotation {...props} rows={rows} />

      <details>
        <summary>Amihud đa kỳ · bản đồ nhạy tăng và giảm</summary>
        <Asymmetry rows={rows} {...props} />
      </details>
    </section>
  );
}
