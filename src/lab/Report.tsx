import { useState, useRef } from 'react';
import type { BacktestResult, EquityPoint, Trade } from '../backtest';
import { fmt, price } from '../model';
import { vnDateFromUnix as day } from '../quant/dates';
import { ExitReview } from '../ExitReview';
import { SignalHistory } from '../SignalHistory';
import { exitDescription } from '../exit-engine';
import { csv, tradeRows, tradeStats, download } from './report-utils';
import type { Candle } from '../quant/types';
function Plot({
  points,
  field,
  color,
  label,
  baseline,
}: {
  points: EquityPoint[];
  field: 'equity' | 'drawdown';
  color: string;
  label: string;
  baseline?: boolean;
}) {
  const w = 900,
    h = 225,
    pad = 30,
    values = points.flatMap((p) => (baseline ? [p[field], p.benchmark] : [p[field]])),
    min = Math.min(...values),
    max = Math.max(...values),
    padding = (max - min) * 0.08 || 1,
    lo = field === 'drawdown' ? Math.min(min, 0) : min - padding,
    hi = field === 'drawdown' ? 0 : max + padding,
    span = hi - lo || 1;
  const path = (key: 'equity' | 'drawdown' | 'benchmark') =>
    points
      .map(
        (p, i) =>
          `${pad + (i / Math.max(1, points.length - 1)) * (w - 2 * pad)},${h - pad - ((p[key] - lo) / span) * (h - 2 * pad)}`,
      )
      .join(' ');
  return (
    <div className="bt-plot">
      <h3>{label}</h3>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={pad} x2={w - pad} y1={pad + v * (h - 2 * pad)} y2={pad + v * (h - 2 * pad)} stroke="#263747" />
            <text x={pad + 3} y={pad + v * (h - 2 * pad) - 4} fill="#8299ad" fontSize="9">
              {fmt(hi - v * span, field === 'drawdown' ? 1 : 0)}
            </text>
          </g>
        ))}
        {baseline && (
          <polyline points={path('benchmark')} fill="none" stroke="#b7a474" strokeWidth="1.3" strokeDasharray="4 4" />
        )}
        <polyline points={path(field)} fill="none" stroke={color} strokeWidth="2" />
        {[0, 0.5, 1].map((v) => {
          const i = Math.floor(v * Math.max(0, points.length - 1));
          return points[i] ? (
            <text
              key={v}
              x={pad + v * (w - 2 * pad)}
              y={h - 8}
              textAnchor={v === 0 ? 'start' : v === 1 ? 'end' : 'middle'}
              fill="#8299ad"
              fontSize="9"
            >
              {day(points[i].time)}
            </text>
          ) : null;
        })}
      </svg>
      {baseline && (
        <small>
          Đường xanh: chiến thuật · đường vàng: mua và giữ toàn vốn, cùng phí mua/lô 100, chưa thanh lý cuối kỳ.
        </small>
      )}
    </div>
  );
}
const metric = (label: string, value: string, detail?: string) => (
  <div className="stat" key={label}>
    <span>{label}</span>
    <strong>{value}</strong>
    <small>{detail}</small>
  </div>
);

function Stats({ result }: { result: BacktestResult }) {
  const m = result.metrics;
  return (
    <div className="stats-grid bt-stats">
      {metric('LỢI NHUẬN RÒNG', fmt(m.netReturnPct, 2) + '%', `NAV ${fmt(m.endEquity, 0)} VNĐ`)}
      {metric('MAX DRAWDOWN', fmt(m.maxDrawdownPct, 2) + '%', 'Đánh dấu theo giá đóng cửa')}
      {metric(
        'WIN RATE',
        m.winRate == null ? 'N/A' : fmt(m.winRate, 1) + '%',
        `${m.trades} lệnh đóng · Wilson 95% thấp ${fmt(m.wilsonLow, 1)}%`,
      )}
      {metric(
        'PROFIT FACTOR',
        m.profitFactor == null ? 'N/A' : fmt(m.profitFactor, 2),
        m.trades ? 'N/A nếu không có tổng lỗ' : 'Chưa có lệnh đóng',
      )}
      {metric(
        'EXPECTANCY',
        m.expectancy == null ? 'N/A' : fmt(m.expectancy, 0),
        `VNĐ / lệnh · payoff ${fmt(m.payoff, 2)}`,
      )}
      {metric(
        'CAGR / SHARPE',
        (m.cagr == null ? 'N/A' : fmt(m.cagr, 1) + '%') + ' / ' + fmt(m.sharpe, 2),
        'Sharpe dùng daily return, RF=0; CAGR cần ≥1 năm',
      )}
      {metric('PHÍ VÀ THUẾ', fmt(m.fees, 0), `Bỏ ${m.skipped} entry · trì hoãn ${m.blockedBySettlement} exit`)}
      {metric(
        'EXPOSURE',
        fmt(m.exposurePct, 1) + '%',
        `Giữ TB ${fmt(m.avgHold, 1)} phiên · Sortino ${fmt(m.sortino, 2)}`,
      )}
    </div>
  );
}
function PriceChart({
  candles,
  result,
  selected,
  month,
  onSelect,
}: {
  candles: Candle[];
  result: BacktestResult;
  selected?: Trade;
  month: string;
  onSelect: (time: number) => void;
}) {
  const [all, setAll] = useState(false);
  const data = candles.filter(
    (c) => c.time >= result.firstTime && c.time <= result.lastTime && day(c.time).startsWith(month),
  );
  const index = new Map(data.map((c, i) => [c.time, i]));
  const x = (time: number) =>
    20 + (960 * (index.get(time) ?? (time < data[0].time ? 0 : data.length - 1))) / Math.max(1, data.length - 1);
  const lo = Math.min(...data.map((c) => c.low)),
    hi = Math.max(...data.map((c) => c.high));
  const y = (p: number) => 214 - (190 * (p - lo)) / (hi - lo || 1);
  const buys = new Map<number, number>();
  const legs = result.exitLegs ?? result.trades;
  for (const t of legs) buys.set(t.entryTime, t.entry);
  if (result.openPosition) buys.set(result.openPosition.since, result.openPosition.entry);
  const select = (time: number) => {
    if (result.trades.some((t) => t.signalTime === time)) onSelect(time);
  };
  return (
    <div className="bt-plot lab-price">
      <div className="lab-line">
        <h3>Giá D1 · {month || 'Cả kỳ'}</h3>
        <span className="amber-text">◆ Signal</span>
        <span className="positive">● Mua</span>
        <span className="negative">× Bán</span>
        <label>
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Cả tín hiệu chưa mua
        </label>
      </div>
      {data.length > 0 && (
        <svg viewBox="0 0 1000 242" role="img" aria-label="Giá D1 và các lần giao dịch">
          {selected && (
            <rect
              x={x(selected.signalTime) - 3}
              y={6}
              width={x(selected.exitTime) - x(selected.signalTime) + 6}
              height={216}
              fill="#4dd6a625"
            />
          )}
          <polyline
            points={data.map((c) => x(c.time) + ',' + y(c.close)).join(' ')}
            fill="none"
            stroke="#adc0d5"
            strokeWidth="1.5"
          />
          {result.signalLog
            ?.filter((s) => index.has(s.signalTime) && (all || s.entryTime))
            .map((s) => (
              <path
                key={s.signalTime}
                d="M0 -5L5 0L0 5L-5 0Z"
                transform={'translate(' + x(s.signalTime) + ' ' + (y(s.close) - 9) + ')'}
                fill="#efb861"
                onClick={() => select(s.signalTime)}
              >
                <title>
                  Signal {day(s.signalTime)} · {s.trigger}
                </title>
              </path>
            ))}
          {[...buys]
            .filter(([time]) => index.has(time))
            .map(([time, v]) => (
              <circle
                key={time}
                cx={x(time)}
                cy={y(v)}
                r={selected?.entryTime === time ? 6 : 4}
                fill="#4dd6a6"
                onClick={() => select(result.signalLog?.find((s) => s.entryTime === time)?.signalTime ?? 0)}
              >
                <title>
                  Mua {day(time)} · {price(v)}
                </title>
              </circle>
            ))}
          {legs
            .filter((t) => index.has(t.exitTime))
            .map((t, i) => (
              <path
                key={i}
                stroke="#ff8593"
                strokeWidth="2.6"
                d={'M' + (x(t.exitTime) - 4) + ' ' + (y(t.exit) - 4) + 'l8 8m0 -8l-8 8'}
                onClick={() => select(t.signalTime)}
              >
                <title>
                  Bán {day(t.exitTime)} · {price(t.exit)} · {t.reason}
                </title>
              </path>
            ))}
          <text x={20} y={238} fill="#9fb3cf">
            {day(data[0].time)}
          </text>
          <text x={980} textAnchor="end" y={238} fill="#9fb3cf">
            {day(data.at(-1)!.time)}
          </text>
        </svg>
      )}
    </div>
  );
}
export function Report({
  result,
  candles,
  label,
  file,
  meta,
}: {
  result: BacktestResult;
  candles: Candle[];
  label: string;
  file: string;
  meta?: unknown;
}) {
  const [time, setTime] = useState<number>(),
    [month, setMonth] = useState(''),
    anchor = useRef<HTMLDivElement>(null);
  const { metrics: m, config: c, openPosition: open } = result;
  const stats = tradeStats(result),
    selected = result.trades.find((t) => t.signalTime === time);
  function select(t: number) {
    setMonth('');
    setTime(t);
    anchor.current?.scrollIntoView({ block: 'nearest' });
  }
  function save(kind: string, rows: unknown[][]) {
    download(
      file + '-' + kind + '.csv',
      csv(
        rows.map((row, i) => [
          ...(i ? [file, label, day(result.firstTime), day(result.lastTime)] : ['run_cell', 'strategy', 'from', 'to']),
          ...row,
        ]),
      ),
    );
  }
  return (
    <div className="backtest-lab lab-report">
      <div className="notice">
        {label} · {day(result.firstTime)} → {day(result.lastTime)} · {c.exchange ?? 'Chưa rõ sàn'} · Vốn{' '}
        {fmt(c.capital, 0)} đ · Phí mua/bán {c.buyFee}/{c.sellFee}% · Thuế {c.sellTax}% · Trượt giá {c.slippage}% ·{' '}
        {exitDescription(c.exitPlan)}
      </div>
      <Stats result={result} />
      <div className="lab-line lab-notes">
        {m.trades < c.minTrades && (
          <b className="amber-text">
            Mẫu nhỏ · {m.trades}/{c.minTrades} lệnh đóng
          </b>
        )}
        {stats.contribution !== null && <span>Lệnh lãi nhất chiếm {fmt(stats.contribution, 1)}% lãi ròng đã đóng</span>}
        {stats.withoutBest !== null && <span>Bỏ lệnh tốt nhất còn {fmt(stats.withoutBest, 0)} đ</span>}
        <span>Chuỗi thua dài nhất {stats.streak} lệnh</span>
        <span>Dưới đỉnh lâu nhất {stats.longest} phiên</span>
      </div>
      <div className="panel bt-charts">
        <Plot
          points={result.equity}
          field="equity"
          label={'Đường vốn · Mua–giữ ' + fmt(m.benchmarkReturnPct, 2) + '%'}
          color="#4dd6a6"
          baseline
        />
        <Plot points={result.equity} field="drawdown" label="Drawdown theo thời gian" color="#f17c88" />
        <div ref={anchor} className="lab-wide">
          <PriceChart candles={candles} result={result} month={month} selected={selected} onSelect={select} />
          <small>
            Đường xanh là NAV. Đường vàng là mua–giữ cùng mã. Khớp sau tín hiệu trên nến ngày, kể cả khi dùng W/M.
          </small>
          {month && (
            <button className="button subtle" onClick={() => setMonth('')}>
              Xem cả kỳ
            </button>
          )}
          {selected && (
            <div className="notice" role="status">
              Signal {day(selected.signalTime)} → mua {day(selected.entryTime)} → bán {day(selected.exitTime)} ·{' '}
              {selected.shares} CP · {fmt(selected.netPnl, 0)} đ · SL {price(selected.stop)} · TP {price(selected.tp)} ·{' '}
              {selected.exitSignalTime ? 'Tín hiệu thoát ' + day(selected.exitSignalTime) + ' · ' : ''}
              {selected.exitDetail ?? selected.reason}
              {result.exitLegs
                ?.filter((l) => l.entryTime === selected.entryTime)
                .map((l, i) => (
                  <p key={i}>
                    {day(l.exitTime)} · Bán {l.shares} CP tại {price(l.exit)} · Phí và thuế {fmt(l.fees, 0)} đ · Ròng{' '}
                    {fmt(l.netPnl, 0)} đ · {l.reason}
                  </p>
                ))}
            </div>
          )}
        </div>
      </div>
      <section className="panel bt-trades">
        <h2>Lịch sử lệnh đã đóng · {m.trades}</h2>
        <div className="sl-actions">
          <button className="button subtle" onClick={() => save('positions', tradeRows(result.trades))}>
            Xuất lệnh CSV
          </button>
          <button className="button subtle" onClick={() => save('legs', tradeRows(result.exitLegs ?? result.trades))}>
            Từng lần bán CSV
          </button>
          <button
            className="button subtle"
            onClick={() =>
              save('signals', [
                ['signal', 'close_VND', 'status', 'entry', 'exit', 'reason', 'trigger'],
                ...(result.signalLog ?? []).map((s) => [
                  day(s.signalTime),
                  s.close,
                  s.status,
                  s.entryTime ? day(s.entryTime) : '',
                  s.exitTime ? day(s.exitTime) : '',
                  s.reasons?.join('|'),
                  s.trigger,
                ]),
              ])
            }
          >
            Tín hiệu CSV
          </button>
          <button
            className="button subtle"
            onClick={() => download(file + '.json', JSON.stringify({ label, meta, result, ohlcvSnapshot: candles }))}
          >
            Báo cáo JSON
          </button>
        </div>
        {open && (
          <div className="notice">
            Vị thế mở từ {day(open.since)} · {open.shares} CP tại {price(open.entry)} · P/L chưa thực hiện{' '}
            {fmt(m.openPnl, 0)} đ · Chưa tính vào win rate.
          </div>
        )}
        <p>
          Giá nghìn đồng · P/L và phí bằng đồng. Chọn ngày signal để xem lệnh trên đồ thị. Giá bán bình quân theo số CP
          nếu thoát nhiều lần.
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Ngày signal',
                  'Mua',
                  'Bán',
                  'Giá mua',
                  'Giá bán',
                  'Số CP',
                  'P/L ròng',
                  'Return',
                  'Phí và thuế',
                  'Phiên giữ',
                  'MAE / MFE',
                  'Lý do',
                ].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.trades.map((t) => (
                <tr key={t.entryTime} className={t === selected ? 'picked' : ''}>
                  <td>
                    <button className="ticker" aria-pressed={t === selected} onClick={() => select(t.signalTime)}>
                      {day(t.signalTime)}
                    </button>
                  </td>
                  <td>{day(t.entryTime)}</td>
                  <td>{day(t.exitTime)}</td>
                  <td>{price(t.entry)}</td>
                  <td>{price(t.exit)}</td>
                  <td>{t.shares}</td>
                  <td className={t.netPnl >= 0 ? 'positive' : 'negative'}>{fmt(t.netPnl, 0)}</td>
                  <td>{fmt(t.returnPct, 2)}%</td>
                  <td>{fmt(t.fees, 0)}</td>
                  <td>{t.holdSessions}</td>
                  <td>
                    {fmt(t.maePct)} / {fmt(t.mfePct)}%
                  </td>
                  <td>{t.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!m.trades && <p>Chưa có vị thế đóng. Kiểm tra lịch sử khởi tạo, tín hiệu và vị thế mở.</p>}
        <SignalHistory
          rows={result.signalLog}
          currentPrice={candles.find((b) => b.time === result.lastTime)?.close}
          onSelect={select}
        />
        {!!result.preSignals?.length && (
          <details>
            <summary>Setup chờ kích hoạt và tín hiệu bị lọc ({result.preSignals.length})</summary>
            <p>
              Các quan sát tại từng ngày. Khi có xác nhận, lý do của tín hiệu mua cho biết mốc tham chiếu nếu rule có
              ghi nhận.
            </p>
            <button
              className="button subtle"
              onClick={() =>
                save('setups', [
                  ['day', 'close_VND', 'stage', 'reason'],
                  ...result.preSignals!.map((x) => [day(x.time), x.close, x.kind, x.reason]),
                ])
              }
            >
              Xuất setup CSV
            </button>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Ngày</th>
                    <th>Đóng cửa</th>
                    <th>Giai đoạn</th>
                    <th>Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {result.preSignals
                    .slice()
                    .reverse()
                    .map((x) => (
                      <tr key={x.time}>
                        <td>{day(x.time)}</td>
                        <td>{price(x.close)}</td>
                        <td>
                          {x.kind === 'SETUP'
                            ? 'Chưa kích hoạt'
                            : x.kind === 'INELIGIBLE'
                              ? 'Lọc Scanner'
                              : 'Lọc bổ sung'}
                        </td>
                        <td>{x.reason}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
        <ExitReview trades={result.trades} legs={result.exitLegs} open={open} />
      </section>
      <section className="panel bt-monthly">
        <h2>Lợi nhuận theo tháng</h2>
        <p>Chọn tháng để phóng to giá D1. KPI giữ nguyên theo kỳ.</p>
        <div className="heatmap">
          {result.monthly.map((r) => (
            <button
              key={r.month}
              className={r.returnPct < 0 ? 'negative' : 'positive'}
              onClick={() => {
                setMonth(r.month);
                setTime(undefined);
                anchor.current?.scrollIntoView();
              }}
            >
              <span>{r.month}</span>
              <b>{fmt(r.returnPct, 2)}%</b>
            </button>
          ))}
        </div>
      </section>
      <details className="panel bt-assumptions">
        <summary>Thông số và giới hạn</summary>
        {result.warnings.map((w) => (
          <p key={w}>{w}</p>
        ))}
        <p>
          {result.frameBars} nến tín hiệu · {result.warmupBars} nến D trước kỳ · {result.signalCount} lượt xếp mua
        </p>
      </details>
    </div>
  );
}
