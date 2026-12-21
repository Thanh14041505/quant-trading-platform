import { useMemo, useState, useRef } from 'react';
import { fmt } from '../model';
import { closedDaily } from '../money-flow/pack';
import { ExitStudyPanel } from '../ExitStudyPanel';
import { ExperimentPanel } from '../strategy-lab/ExperimentPanel';
import type { Period } from '../strategy-lab/backtest';
import { Report } from './Report';
import { Diagnostics } from './Diagnostics';
import type { Batch, useJobs } from './jobs';
import {
  key,
  plan,
  rank,
  periods,
  reference,
  measures,
  ruleNames,
  optionsFor,
  type Cell,
  type Measure,
  type Detail,
} from './matrix';
import { csv, download } from './report-utils';

type Props = { batch: Batch; jobs: ReturnType<typeof useJobs>; onOpen: (s: string) => void };
const tone = (n: number) => (n < 0 ? 'negative' : n > 0 ? 'positive' : '');
function ChartComparison({ pins, period }: { pins: Detail[]; period: Period }) {
  if (!pins.length) return null;
  const series = pins.map((d) => d.reports[period]!);
  const maps = series.map((r) => new Map(r.equity.map((p) => [p.time, p.equity])));
  const times = series[0].equity.map((p) => p.time).filter((t) => maps.every((m) => m.has(t)));
  if (times.length < 2) return <p>Không có đủ ngày chung.</p>;
  const ys = maps.map((m) => times.map((t) => (m.get(t)! / m.get(times[0])!) * 100));
  const low = Math.min(...ys.flat()),
    high = Math.max(...ys.flat());
  const colors = ['#50d9b2', '#edbc65', '#9baeff', '#fa88a4'];
  return (
    <div className="bt-plot">
      <h3>Đường vốn ghim · gốc 100 tại phiên chung đầu tiên</h3>
      <div className="lab-line">
        {pins.map(({ row }, i) => (
          <span key={reference(row)} style={{ color: colors[i] }}>
            {reference(row)} · {fmt(ys[i].at(-1), 2)}
          </span>
        ))}
      </div>
      <svg viewBox="0 0 900 160">
        {ys.map((values, i) => (
          <polyline
            key={i}
            points={values
              .map((v, j) =>
                [10 + (j * 880) / (times.length - 1), 145 - ((v - low) * 130) / (high - low || 1)].join(','),
              )
              .join(' ')}
            stroke={colors[i]}
            strokeWidth={2}
            fill="none"
          />
        ))}
      </svg>
    </div>
  );
}
function breakdown(rows: Cell[], period: Period) {
  const values = rows
    .map((c) => c[period])
    .filter((x) => x.trades || x.open)
    .map((x) => x.netReturnPct)
    .sort((a, b) => a - b);
  const n = values.length;
  return {
    n,
    median: n ? (values[Math.floor(n / 2)] + values[Math.floor((n - 1) / 2)]) / 2 : null,
    p10: n ? values[Math.floor((n - 1) * 0.1)] : null,
    positive: values.filter((x) => x > 0).length,
  };
}
export function Results({ batch, jobs, onOpen }: Props) {
  const { run, blocks, errors } = batch;
  const { detail, busy, inspect } = jobs;
  const split = run.options.sampleMode !== 'EXPLORE',
    multi = run.symbols.length > 1;
  const [period, setPeriod] = useState<Period>(multi && split ? 'test' : 'full');
  const [sort, setSort] = useState<Measure>('wilsonLow'),
    [metric, setMetric] = useState<Measure>('netReturnPct');
  const [view, setView] = useState(multi ? 'matrix' : 'rows'),
    [page, setPage] = useState(0);
  const [filter, setFilter] = useState(''),
    [ticker, setTicker] = useState(''),
    [sector, setSector] = useState(''),
    [board, setBoard] = useState('');
  const [liquid, setLiquid] = useState(0),
    [bars, setBars] = useState(0);
  const [pins, setPins] = useState<Detail[]>([]);
  const report = useRef<HTMLDivElement>(null),
    position = useRef(0);
  const min = run.options.minTestTrades,
    cols = useMemo(() => plan(run.options.ids, run.frames), [run]);
  const single = !multi && cols.length === 1 && !!detail;
  const visible = useMemo(
    () =>
      run.symbols.filter(
        (s) =>
          (!ticker || s.includes(ticker.toUpperCase())) &&
          (!sector || run.sectors[s] === sector) &&
          (!board || run.boards[s] === board) &&
          (!liquid || blocks[s]?.liquidity >= liquid * 1e6) &&
          (!bars || (blocks[s]?.feed?.candles.length ?? 0) >= bars),
      ),
    [run, ticker, sector, board, blocks, liquid, bars],
  );
  const rows = useMemo(
    () => visible.flatMap((s) => blocks[s]?.rows ?? []).filter((r) => !filter || key(r) === filter),
    [visible, blocks, filter],
  );
  const grouped = useMemo(() => {
    const byKey = new Map<string, Cell[]>();
    for (const r of rows) {
      const k = key(r);
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k)!.push(r);
    }
    return byKey;
  }, [rows]);
  const ordered = useMemo(
    () => (view === 'rows' ? [...rows].sort((a, b) => rank(a, b, sort, min)) : []),
    [rows, sort, view, min],
  );
  const matrix = view === 'matrix',
    total = matrix ? visible.length : rows.length;
  const [colPage, setColPage] = useState(0);
  const offset = page * 25,
    colOffset = filter ? 0 : colPage * 10;
  const columns = filter ? cols.filter((c) => key(c) === filter) : cols.slice(colOffset, colOffset + 10);
  function pick(r: Cell) {
    position.current = window.scrollY;
    void inspect(batch, r).then(() => requestAnimationFrame(() => report.current?.scrollIntoView({ block: 'start' })));
  }
  const exportRows = () =>
    download(
      run.id + '-matrix.csv',
      csv([
        [
          'symbol',
          'rule',
          'frame',
          'period',
          'from',
          'to',
          ...Object.keys(measures),
          'stress',
          'folds_positive',
          'folds_nonempty',
          'evidence',
          'source',
          'run',
        ],
        ...rows.map((r) => [
          r.symbol,
          r.id,
          r.frame,
          period,
          r[period].first,
          r[period].last,
          ...Object.keys(measures).map((k) => r[period][k as Measure]),
          r.stress,
          r.positive,
          r.folds,
          r.evidence,
          blocks[r.symbol].feed?.source,
          run.id,
        ]),
      ]),
    );
  const measureOptions = Object.entries(measures).map(([k, v]) => (
    <option key={k} value={k}>
      {v}
    </option>
  ));
  const periodPicker = (
    <div className="lab-line">
      {(Object.keys(periods) as Period[])
        .filter((p) => split || p === 'full')
        .map((p) => (
          <button key={p} className="button subtle" aria-pressed={period === p} onClick={() => setPeriod(p)}>
            {periods[p]}
          </button>
        ))}
    </div>
  );
  const d = detail?.row,
    f = d && blocks[d.symbol]?.feed,
    output = detail?.reports[period];
  const pinned = d && pins.some((p) => reference(p.row) === reference(d));
  return (
    <>
      <section className="panel sl-panel">
        <div className="lab-line">
          <h2>{multi ? 'Ma trận' : 'So sánh · ' + run.symbols[0]}</h2>
          {periodPicker}
        </div>
        <p>
          {run.mode === 'demo' ? 'DEMO' : 'OHLCV'} · {run.startedAt} · {batch.done}/{run.symbols.length} mã ·{' '}
          {cols.length} tổ hợp/mã · {batch.done * cols.length} ô xong · {Object.keys(errors).length * cols.length} ô lỗi
          · {(run.symbols.length - batch.done - Object.keys(errors).length) * cols.length} ô chờ · Vốn riêng ·{' '}
          {run.options.config.capital.toLocaleString('vi-VN')} đ · SMC {run.settings.smcSwingPct}%
        </p>
        <div className="lab-line">
          <button className="button subtle" onClick={exportRows}>
            Xuất bảng CSV
          </button>
          <button
            className="button subtle"
            onClick={() => download(run.id + '-audit.json', JSON.stringify({ run, errors, rows }))}
          >
            Xuất audit JSON
          </button>
          {multi && (
            <button
              className="button subtle"
              onClick={() =>
                download(
                  run.id + '-snapshot.json',
                  JSON.stringify({
                    run,
                    errors,
                    feeds: Object.fromEntries(Object.entries(blocks).map(([s, b]) => [s, b.feed])),
                  }),
                )
              }
            >
              Snapshot JSON
            </button>
          )}
        </div>
        {Object.keys(errors).length > 0 && (
          <details>
            <summary>{Object.keys(errors).length} mã lỗi</summary>
            {Object.entries(errors).map(([s, e]) => (
              <p key={s}>
                {s} · {e}
              </p>
            ))}
          </details>
        )}
        {!single && (
          <>
            <p>
              {split
                ? 'Xếp hạng theo Train, ưu tiên đủ ' + min + ' lệnh. Test chỉ để báo cáo.'
                : 'Khảo sát toàn kỳ, chưa kiểm tra ngoài mẫu.'}{' '}
              Chi phí ×2 áp dụng trên {split ? 'Test' : 'toàn kỳ'}, giữ nguyên thuế. So nhiều tổ hợp trên rổ hiện tại có
              thiên lệch chọn mẫu.
            </p>
            <div className="sl-form" onChange={() => setPage(0)}>
              {multi && (
                <>
                  <label>
                    Chế độ xem
                    <select value={view} onChange={(e) => setView(e.target.value)}>
                      <option value="matrix">Ma trận</option>
                      <option value="rows">Xếp hạng</option>
                      <option value="groups">Theo chiến thuật</option>
                    </select>
                  </label>
                  <label>
                    Lọc mã
                    <input value={ticker} onChange={(e) => setTicker(e.target.value)} />
                  </label>
                  <label>
                    Ngành
                    <select value={sector} onChange={(e) => setSector(e.target.value)}>
                      <option value="">Tất cả</option>
                      {[...new Set(Object.values(run.sectors))].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Sàn
                    <select value={board} onChange={(e) => setBoard(e.target.value)}>
                      <option value="">Tất cả</option>
                      {['HOSE', 'HNX', 'UPCOM'].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    GTGD20 Train tối thiểu (tr.đ)
                    <input type="number" min="0" value={liquid} onChange={(e) => setLiquid(+e.target.value)} />
                  </label>
                  <label>
                    Số nến tải tối thiểu
                    <input type="number" min="0" value={bars} onChange={(e) => setBars(+e.target.value)} />
                  </label>
                </>
              )}
              <label>
                Chiến thuật đã chạy
                <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="">Tất cả</option>
                  {cols.map((c) => (
                    <option value={key(c)} key={key(c)}>
                      {ruleNames.get(c.id)} · {c.frame}
                    </option>
                  ))}
                </select>
              </label>
              {matrix ? (
                <label>
                  Chỉ tiêu từng ô
                  <select value={metric} onChange={(e) => setMetric(e.target.value as Measure)}>
                    {measureOptions}
                  </select>
                </label>
              ) : (
                view === 'rows' && (
                  <label>
                    Xếp theo {split ? 'Train' : 'toàn kỳ'}
                    <select value={sort} onChange={(e) => setSort(e.target.value as Measure)}>
                      {measureOptions}
                    </select>
                  </label>
                )
              )}
            </div>
            {matrix && !filter && cols.length > 10 && (
              <div className="sl-actions">
                <button className="button subtle" disabled={!colPage} onClick={() => setColPage(colPage - 1)}>
                  ← Cột trước
                </button>
                Chiến thuật {colOffset + 1}–{Math.min(cols.length, colOffset + 10)} / {cols.length}
                <button
                  className="button subtle"
                  disabled={colOffset + 10 >= cols.length}
                  onClick={() => setColPage(colPage + 1)}
                >
                  Cột sau →
                </button>
              </div>
            )}
            {matrix ? (
              <div className="table-scroll lab-grid">
                <table>
                  <thead>
                    <tr>
                      <th>Mã / {periods[period]}</th>
                      {columns.map((c) => (
                        <th key={key(c)}>
                          <button
                            className="ticker"
                            onClick={() => {
                              setView('rows');
                              setFilter(key(c));
                              setPage(0);
                            }}
                          >
                            {ruleNames.get(c.id)} · {c.frame}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.slice(offset, offset + 25).map((s) => {
                      const cells = new Map(blocks[s]?.rows.map((r) => [key(r), r]));
                      return (
                        <tr key={s}>
                          <td>
                            <button
                              className="ticker"
                              onClick={() => {
                                setTicker(s);
                                setFilter('');
                                setView('rows');
                                setPage(0);
                              }}
                            >
                              {s}
                            </button>
                          </td>
                          {columns.map((c) => {
                            const r = cells.get(key(c)),
                              m = r?.[period],
                              v = m?.[metric];
                            return (
                              <td key={key(c)}>
                                {r && m ? (
                                  <button
                                    disabled={busy}
                                    className={'lab-cell ' + tone(m.netReturnPct)}
                                    aria-pressed={!!d && reference(r) === reference(d)}
                                    aria-label={reference(r) + ' ' + periods[period]}
                                    onClick={() => pick(r)}
                                  >
                                    {m.trades || m.open
                                      ? fmt(v, metric === 'trades' || metric === 'expectancy' ? 0 : 2)
                                      : '0 lệnh'}
                                    <small>
                                      {m.trades} đóng{m.open ? ' · mở' : ''}
                                      {m.trades < min ? ' *' : ''}
                                    </small>
                                  </button>
                                ) : errors[s] ? (
                                  'Lỗi'
                                ) : (
                                  'Chờ'
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : view === 'groups' ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        'Chiến thuật',
                        'Có kết quả / xét',
                        'Có vị thế',
                        'Đủ mẫu',
                        'Mã dương / có vị thế',
                        'Trung vị %',
                        'P10 %',
                        'Stress dương / đã thử',
                      ].map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...grouped].map(([k, g]) => {
                      const a = breakdown(g, period);
                      return (
                        <tr key={k}>
                          <td>{k}</td>
                          <td>
                            {g.length}/{visible.length}
                          </td>
                          <td>{a.n}</td>
                          <td>{g.filter((r) => r[period].trades >= min).length}</td>
                          <td>
                            {a.positive}/{a.n}
                          </td>
                          <td>{fmt(a.median, 2)}</td>
                          <td>{fmt(a.p10, 2)}</td>
                          <td>
                            {g.filter((r) => r.stress != null && r.stress > 0).length}/
                            {g.filter((r) => r.stress != null).length}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        'Hạng',
                        'Mã · Chiến thuật',
                        split ? 'Train · lệnh / điểm' : 'Điểm',
                        'Lệnh',
                        'Ròng %',
                        'Win %',
                        'Wilson thấp',
                        'Max DD %',
                        'PF',
                        'Kỳ vọng đ',
                        'Phiên TB',
                        'Phí ×2 %',
                        'Fold +/có lệnh',
                        'Bằng chứng',
                        'Phạm vi',
                      ].map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ordered.slice(offset, offset + 25).map((r, i) => {
                      const m = r[period];
                      return (
                        <tr key={reference(r)} className={d && reference(r) === reference(d) ? 'picked' : ''}>
                          <td>{offset + i + 1}</td>
                          <td>
                            <button className="ticker" disabled={busy} onClick={() => pick(r)}>
                              {r.symbol} · {ruleNames.get(r.id)} · {r.frame}
                            </button>
                            <small>{r.trigger ? 'Đang kích hoạt' : r.match ? 'Khớp bộ lọc' : ''}</small>
                          </td>
                          <td>
                            {r.train.trades} / {fmt(r.train[sort], 2)}
                          </td>
                          <td>{m.trades}</td>
                          <td className={tone(m.netReturnPct)}>{fmt(m.netReturnPct, 2)}</td>
                          <td>{fmt(m.winRate)}</td>
                          <td>{fmt(m.wilsonLow)}</td>
                          <td>{fmt(m.maxDrawdownPct, 2)}</td>
                          <td>{fmt(m.profitFactor, 2)}</td>
                          <td>{fmt(m.expectancy, 0)}</td>
                          <td>{fmt(m.avgHold)}</td>
                          <td>{fmt(r.stress, 2)}</td>
                          <td>
                            {r.positive}/{r.folds}
                          </td>
                          <td>{r.evidence}</td>
                          <td>
                            {m.first} → {m.last}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {view !== 'groups' && (
              <div className="sl-actions">
                <button className="button subtle" disabled={!page} onClick={() => setPage(page - 1)}>
                  Trước
                </button>
                {total ? offset + 1 : 0}–{Math.min(total, offset + 25)} / {total}
                <button className="button subtle" disabled={offset + 25 >= total} onClick={() => setPage(page + 1)}>
                  Sau
                </button>
                {matrix && <small>* Mẫu nhỏ · Màu theo lợi nhuận ròng · Bấm ô để xem chi tiết</small>}
              </div>
            )}
          </>
        )}
        <ChartComparison pins={pins} period={period} />
      </section>
      <div ref={report} className="lab-anchor">
        {detail && d && output && f && (
          <>
            <div className="lab-line">
              <h2>
                {d.symbol} · {ruleNames.get(d.id)} · {d.frame}
              </h2>
              {periodPicker}
              {!single && (
                <>
                  <button
                    className="button subtle"
                    onClick={() => {
                      jobs.clear();
                      window.scrollTo(0, position.current);
                    }}
                  >
                    ↑ Về bảng
                  </button>
                  <button
                    className="button ghost"
                    disabled={!pinned && pins.length >= 4}
                    onClick={() =>
                      setPins(pinned ? pins.filter((p) => reference(p.row) !== reference(d)) : [...pins, detail])
                    }
                  >
                    {pinned ? 'Bỏ ghim' : 'Ghim đường vốn'}
                  </button>
                </>
              )}
              <button className="button ghost" onClick={() => onOpen(d.symbol)}>
                Mở chart hiện tại
              </button>
            </div>
            <Report
              key={reference(d) + period}
              result={output}
              candles={closedDaily(f.candles, f.fetchedAt)}
              label={[reference(d), periods[period], f.source, f.priceBasis, run.version].filter(Boolean).join(' · ')}
              file={[run.id, d.symbol, d.id, d.frame, period].join('-')}
              meta={{ run, source: d.source, session: d.session }}
            />
            <section className="panel sl-panel">
              <details>
                <summary>Phân tích sâu · Giai đoạn, chế độ thị trường và cách thoát</summary>
                <Diagnostics segment={d[period]} />
                <div className="sl-folds">
                  {d.folds.map((v, i) => (
                    <div key={i}>
                      Test {i + 1} · {v.first} → {v.last}
                      <p>
                        {v.metrics.trades} lệnh · Win {fmt(v.metrics.winRate)}% · Ròng {fmt(v.metrics.netReturnPct, 2)}%
                      </p>
                    </div>
                  ))}
                </div>
                <ExitStudyPanel
                  key={reference(d) + period}
                  daily={closedDaily(f.candles, f.fetchedAt)}
                  benchmark={run.benchmark && closedDaily(run.benchmark.candles, run.benchmark.fetchedAt)}
                  config={output.config}
                  settings={run.settings}
                  smartId={d.id}
                  gate={run.options.gateVariant}
                />
                {split &&
                  (d.ablation ? (
                    <ExperimentPanel
                      key={reference(d)}
                      detail={d}
                      feed={f}
                      benchmark={run.benchmark}
                      settings={run.settings}
                      options={optionsFor(run, d.symbol)}
                    />
                  ) : (
                    <button
                      disabled={busy}
                      className="button ghost"
                      onClick={() =>
                        inspect(
                          batch,
                          blocks[d.symbol].rows.find((r) => reference(r) === reference(d))!,
                          true,
                        )
                      }
                    >
                      Thí nghiệm riêng MA_FAST D · CMF / RS
                    </button>
                  ))}
                {d.notes.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </details>
            </section>
          </>
        )}
      </div>
    </>
  );
}
