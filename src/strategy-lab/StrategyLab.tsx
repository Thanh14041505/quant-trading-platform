import { useState, useEffect } from 'react';
import { type Analysis, type Feed, type Settings, parseWatchlist } from '../model';
import { ExitControls } from '../ExitControls';
import { exitPlanDefaults, exitDescription } from '../exit-engine';
import { boardFor } from '../entry-pricing';
import { BULK_PRESET } from '../bulk-backtest';
import { type SmartId, type SmartFrame, SMART_CONTEXT, EXACT_SMART_PRESETS } from '../smart-filters';
import { strategyDefaults, validateOptions, feedFingerprint, type StrategyOptions } from './backtest';
import { strategyGroup, STRATEGY_GROUPS } from './rules';
import { ProfileLab } from './ProfileLab';
import { prefix, profileKey, type RuleProfile, type SymbolProfile } from './profiles';
import { schema, plan, type Frames, type Run } from '../lab/matrix';
import { Results } from '../lab/Results';
import { useJobs } from '../lab/jobs';
import { forget, listRuns, type Saved } from '../lab/store';
import type { TradingMembership } from '../workspace/sector-context';
export interface StrategyLaunch {
  id: SmartId;
  frame: SmartFrame;
  symbols: string[];
  at: number;
}
interface Props {
  analyses: Analysis[];
  feeds: Record<string, Feed>;
  settings: Settings;
  mode: string;
  launch: StrategyLaunch | null;
  onOpen: (s: string) => void;
  onSymbol?: (s: string) => void;
  matrix?: boolean;
  initialSymbol?: string;
  apiKey?: string;
  membership?: TradingMembership;
}
function defaults(settings: Settings): StrategyOptions {
  const o = strategyDefaults(settings);
  return {
    ...o,
    sampleMode: 'SPLIT',
    config: { ...o.config, exitPlan: { ...exitPlanDefaults(), mode: 'THESIS', strongResistance: false } },
  };
}
export function StrategyLab({
  analyses,
  feeds,
  settings,
  mode,
  launch,
  onOpen,
  onSymbol,
  matrix = false,
  initialSymbol = 'OCB',
  apiKey = '',
  membership = {},
}: Props) {
  const jobs = useJobs(),
    { busy, batch, message, setMessage } = jobs;
  const [options, update] = useState(() => ({ ...defaults(settings), ids: [launch?.id ?? 'MA_FAST'] as SmartId[] }));
  const [frames, setFrames] = useState<Frames>(launch?.frame ?? 'D');
  const [symbol, setSymbol] = useState(launch?.symbols[0] ?? initialSymbol);
  const [scope, setScope] = useState(launch ? 'custom' : 'loaded'),
    [manual, setManual] = useState(launch?.symbols.join(', ') ?? '');
  const [source, setSource] = useState('auto'),
    [search, setSearch] = useState(''),
    [group, setGroup] = useState('');
  const [saved, setSaved] = useState<Saved[]>([]);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!matrix) {
      setSymbol(initialSymbol);
      setDirty(true);
    }
  }, [initialSymbol, matrix]);
  useEffect(() => {
    if (!launch) return;
    update((o) => ({ ...o, ids: [launch.id] }));
    setFrames(launch.frame);
    setSource('auto');
    if (matrix) {
      setManual(launch.symbols.join(', '));
      setScope('custom');
    } else setSymbol(launch.symbols[0]);
    setDirty(true);
  }, [launch, matrix]);
  const real = source === 'demo' ? false : source === 'auto' ? mode !== 'demo' : true;
  const cfg = options.config;
  const config = (patch: Partial<typeof cfg>) => update((o) => ({ ...o, config: { ...o.config, ...patch } }));
  const presets = EXACT_SMART_PRESETS.filter((p) => !group || strategyGroup(p.id) === group).filter((p) =>
    (p.id + ' ' + p.name).toLowerCase().includes(search.toLowerCase()),
  );
  const jobsPlan = plan(options.ids, frames);
  const stocks = Object.keys(feeds).filter((s) => s !== 'VNINDEX' && s !== 'VN30');
  function selection() {
    const list = parseWatchlist(
      !matrix
        ? symbol
        : scope === 'loaded'
          ? stocks.join(',')
          : scope === 'watch'
            ? settings.watchlist
            : scope === 'scan'
              ? analyses.map((a) => a.row.symbol).join(',')
              : scope === 'bulk'
                ? BULK_PRESET.join(',')
                : manual,
    );
    if (list.length > (matrix ? 500 : 1))
      throw Error(matrix ? 'Tối đa 500 mã.' : 'Nhập một mã hoặc chuyển sang Ma trận.');
    return list;
  }
  let symbols: string[] = [];
  try {
    symbols = selection();
  } catch {
    /* Validation messages appear on submit. */
  }
  const preview =
    !matrix && feeds[symbol] && /demo/i.test(feeds[symbol].source) !== real && source !== 'api'
      ? feeds[symbol]
      : undefined;
  const available = symbols.filter((s) => feeds[s] && /demo/i.test(feeds[s].source) !== real).length;
  function baseRun(codes: string[], o: StrategyOptions, tf: Frames): Run {
    const now = Date.now();
    return {
      id: now.toString() + '-' + Math.random().toString(36).slice(2, 8),
      startedAt: new Date(now).toISOString(),
      settings: structuredClone(settings),
      options: structuredClone({ ...o, clock: now }),
      version: schema,
      frames: tf,
      mode: real ? 'live' : 'demo',
      symbols: codes,
      boards: Object.fromEntries(codes.map((s) => [s, o.config.exchange ?? boardFor(settings, s)])),
      sectors: Object.fromEntries(codes.map((s) => [s, membership[s]?.name ?? 'Chưa rõ'])),
      stamps: Object.fromEntries(
        codes
          .filter((s) => feeds[s] && source !== 'api' && /demo/i.test(feeds[s].source) !== real)
          .map((s) => [s, feedFingerprint(feeds[s])]),
      ),
      source: source === 'auto' ? (matrix ? 'snapshot' : 'missing') : source,
    };
  }
  function run() {
    try {
      const list = selection();
      if (!jobsPlan.length) throw Error('Chọn ít nhất một chiến thuật hợp lệ trên khung này.');
      const o = { ...options, frame: jobsPlan[0].frame, ids: [...new Set(jobsPlan.map((c) => c.id))] };
      validateOptions(o);
      if (o.splitOn && (!Number.isFinite(Date.parse(o.splitOn)) || o.sampleMode === 'EXPLORE'))
        throw Error('Ngày chia chung không hợp lệ.');
      const request = baseRun(list, o, frames);
      setDirty(false);
      void jobs.start(request, feeds, apiKey).then((ok) => {
        if (!ok) setDirty(true);
      });
    } catch (e) {
      setMessage(String(e));
    }
  }
  function openProfile(p: SymbolProfile, r: RuleProfile) {
    const f = feeds[p.symbol] && prefix(feeds[p.symbol], p.cut, p.first),
      bm = feeds.VNINDEX && prefix(feeds.VNINDEX, p.cut, p.bmFirst);
    if (!f || !bm || p.stamp !== feedFingerprint(f) || p.bmStamp !== feedFingerprint(bm)) {
      setMessage('Thiếu dữ liệu khớp ngày chốt hồ sơ.');
      return;
    }
    const run = baseRun(
      [p.symbol],
      { ...strategyDefaults(settings), sampleMode: 'SPLIT', ids: [r.id], frame: r.frame },
      r.frame,
    );
    run.mode = mode;
    run.source = 'profile';
    run.boards = {};
    run.stamps = {};
    setDirty(true);
    void jobs.start(run, { [p.symbol]: f, VNINDEX: bm }, apiKey);
  }
  function toggle(id: SmartId) {
    update((o) => ({ ...o, ids: o.ids.includes(id) ? o.ids.filter((x) => x !== id) : [...o.ids, id] }));
  }
  function choose(ids: SmartId[], tf: Frames) {
    setFrames(tf);
    update((o) => ({ ...o, ids }));
    setDirty(true);
  }
  const numeric = (k: keyof typeof cfg, label: string, disabled = false) => (
    <label>
      {label}
      <input
        type="number"
        step="any"
        disabled={disabled}
        value={cfg[k] as number}
        onChange={(e) => config({ [k]: +e.target.value })}
      />
    </label>
  );
  const refresh = () =>
    listRuns()
      .then(setSaved)
      .catch(() => setMessage('Trình duyệt không cho đọc IndexedDB.'));
  return (
    <>
      <section className="panel sl-panel">
        <div className="lab-line">
          <h2>{matrix ? 'Ma trận chiến thuật' : 'Backtest đúng bộ lọc'}</h2>
          <span className="badge neutral">{real ? 'OHLCV' : 'DEMO TỔNG HỢP'}</span>
          <details
            onToggle={(e) => {
              if (e.currentTarget.open) void refresh();
            }}
          >
            <summary>Lượt đã lưu</summary>
            {saved.map((s) => (
              <div key={s.run.id} className="lab-line">
                <button
                  className="button ghost"
                  disabled={busy}
                  onClick={() => {
                    setDirty(true);
                    void jobs.open(s, feeds);
                  }}
                >
                  {s.run.startedAt.slice(0, 19)} · {s.run.mode} · {s.run.symbols[0]} · {s.done}/{s.run.symbols.length}{' '}
                  mã × {plan(s.run.options.ids, s.run.frames).length} · {Object.keys(s.errors).length} lỗi
                </button>
                <button
                  className="button subtle"
                  disabled={busy}
                  onClick={async () => {
                    if (confirm('Xóa lượt đã lưu này?')) {
                      await forget(s.run);
                      await refresh();
                    }
                  }}
                >
                  Xóa
                </button>
              </div>
            ))}
            <button
              disabled={busy}
              className="button subtle"
              onClick={() => {
                setDirty(true);
                void jobs.open(undefined, feeds);
              }}
            >
              Nạp lượt Strategy Lab cũ
            </button>
          </details>
        </div>
        <fieldset disabled={busy} onChange={() => setDirty(true)}>
          <div className="sl-form">
            {matrix ? (
              <label>
                Danh sách
                <select value={scope} onChange={(e) => setScope(e.target.value)}>
                  <option value="loaded">Đã tải ({stocks.length})</option>
                  <option value="watch">Watchlist trong Cài đặt</option>
                  <option value="scan">Đã phân tích ({analyses.length})</option>
                  <option value="bulk">Rổ {BULK_PRESET.length} mã</option>
                  <option value="custom">Scanner / nhập mã</option>
                </select>
              </label>
            ) : (
              <label>
                Mã cổ phiếu
                <input
                  value={symbol}
                  onChange={(e) => {
                    const next = e.target.value.toUpperCase();
                    setSymbol(next);
                    onSymbol?.(next);
                  }}
                />
              </label>
            )}
            {matrix && scope === 'custom' && (
              <label>
                Danh sách mã
                <input value={manual} onChange={(e) => setManual(e.target.value)} />
              </label>
            )}
            <label>
              Nguồn dữ liệu
              <select value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="auto">
                  {mode === 'demo'
                    ? 'Demo theo workspace'
                    : matrix
                      ? 'Snapshot hiện tại'
                      : 'Snapshot hoặc tải mã thiếu'}
                </option>
                <option value="snapshot">Chỉ snapshot thật</option>
                <option value="missing">Giá thật · tải mã thiếu</option>
                {!matrix && <option value="api">Tải mới mã và VNINDEX</option>}
                <option value="demo">Demo tổng hợp</option>
              </select>
            </label>
            <label>
              Chiến thuật
              <select
                value={options.ids.length === 1 ? options.ids[0] : ''}
                onChange={(e) => choose([e.target.value as SmartId], frames)}
              >
                <option value="" disabled>
                  {options.ids.length} chiến thuật
                </option>
                {STRATEGY_GROUPS.map((g) => (
                  <optgroup key={g} label={g}>
                    {EXACT_SMART_PRESETS.filter((p) => strategyGroup(p.id) === g).map((p) => (
                      <option key={p.id} value={p.id} disabled={!plan([p.id], frames).length}>
                        {p.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label>
              Khung tín hiệu
              <select value={frames} onChange={(e) => setFrames(e.target.value as Frames)}>
                <option value="D">Ngày D</option>
                <option value="W">Tuần W đã chốt</option>
                <option value="DW">D và W hợp lệ</option>
              </select>
            </label>
            {(['start', 'end'] as const).map((k) => (
              <label key={k}>
                {k === 'start' ? 'Từ ngày' : 'Đến ngày'}
                <input type="date" value={cfg[k]} onChange={(e) => config({ [k]: e.target.value })} />
              </label>
            ))}
          </div>
          {options.ids.length === 1 && (
            <p>
              {options.ids[0]} · {EXACT_SMART_PRESETS.find((p) => p.id === options.ids[0])?.note}
            </p>
          )}
          <details>
            <summary>
              Chọn chiến thuật để so sánh ({options.ids.length}/{EXACT_SMART_PRESETS.length})
            </summary>
            <div className="sl-form">
              <label>
                Tìm tên hoặc ID
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
              </label>
              <label>
                Nhóm kỹ thuật
                <select value={group} onChange={(e) => setGroup(e.target.value)}>
                  <option value="">Tất cả</option>
                  {STRATEGY_GROUPS.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="lab-line">
              <button
                className="button ghost"
                onClick={() =>
                  choose(
                    presets.filter((p) => plan([p.id], frames).length).map((p) => p.id),
                    frames,
                  )
                }
              >
                Chọn nhóm đang xem
              </button>
              <button
                className="button ghost"
                onClick={() =>
                  choose(
                    EXACT_SMART_PRESETS.map((p) => p.id),
                    'D',
                  )
                }
              >
                Tất cả rule D
              </button>
              <button
                className="button ghost"
                onClick={() =>
                  choose(
                    EXACT_SMART_PRESETS.map((p) => p.id),
                    'DW',
                  )
                }
              >
                Tất cả D và W hợp lệ
              </button>
              <button className="button subtle" onClick={() => choose([], frames)}>
                Bỏ chọn
              </button>
            </div>
            <div className="sl-presets">
              {presets.map((p) => (
                <label key={p.id}>
                  <input
                    type="checkbox"
                    disabled={!plan([p.id], frames).length && !options.ids.includes(p.id)}
                    checked={options.ids.includes(p.id)}
                    onChange={() => toggle(p.id)}
                  />
                  <span>
                    {p.name}
                    <small>
                      {p.id} · {plan([p.id], 'W').length ? 'D/W' : 'D'} · {p.note}
                    </small>
                  </span>
                </label>
              ))}
            </div>
            <p>
              {SMART_CONTEXT.size} bộ lọc bối cảnh chỉ dùng để nghiên cứu. DG_W và DG_M dùng nến D. S1–S6, S8, S9 thuộc
              hệ thống chấm điểm Scanner, chưa có luồng giao dịch độc lập trong ma trận. Rule đúng bộ lọc vẫn xét 249
              nến khởi tạo, giá và thanh khoản. Ticket Scanner có kiểm định riêng.
            </p>
          </details>
          <details>
            <summary>
              Vốn, Chi phí, thanh toán và chia mẫu · {cfg.capital.toLocaleString('vi-VN')} đ ·{' '}
              {options.sampleMode === 'EXPLORE' ? 'Toàn kỳ' : (options.splitOn ?? 'Train ' + cfg.splitPct + '%')}
            </summary>
            <div className="sl-form">
              <label>
                Sàn áp dụng
                <select
                  value={cfg.exchange ?? ''}
                  onChange={(e) => config({ exchange: (e.target.value as typeof cfg.exchange) || undefined })}
                >
                  <option value="">Theo mã · mặc định {settings.defaultExchange ?? 'HOSE'}</option>
                  {['HOSE', 'HNX', 'UPCOM'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              {numeric('capital', 'Vốn ban đầu (đ)')}
              {numeric('riskPct', 'Rủi ro / lệnh %')}
              {numeric('maxPositionPct', 'Tỷ trọng tối đa %')}
              {numeric('participationPct', 'Tham gia KL %')}
              {numeric('buyFee', 'Phí mua %')}
              {numeric('sellFee', 'Phí bán %')}
              {numeric('sellTax', 'Thuế bán %')}
              {numeric('slippage', 'Trượt giá %')}
              {numeric('minSellSessions', 'Bán sớm nhất (phiên)')}
              {numeric('cashSettlementSessions', 'Tiền về (phiên)')}
              <label>
                Phạm vi bằng chứng
                <select
                  value={options.sampleMode}
                  onChange={(e) =>
                    update({
                      ...options,
                      sampleMode: e.target.value as StrategyOptions['sampleMode'],
                      splitOn: undefined,
                    })
                  }
                >
                  <option value="SPLIT">Chia Train/Test</option>
                  <option value="EXPLORE">Khảo sát toàn kỳ</option>
                </select>
              </label>
              {options.sampleMode === 'SPLIT' && (
                <>
                  {numeric('splitPct', 'Train %', !!options.splitOn)}
                  <label>
                    Test từ ngày chung (tùy chọn)
                    <input
                      type="date"
                      value={options.splitOn ?? ''}
                      onChange={(e) => update({ ...options, splitOn: e.target.value || undefined })}
                    />
                  </label>
                </>
              )}
              <label>
                Ngưỡng mẫu · Wilson
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={options.minTestTrades}
                  onChange={(e) => update({ ...options, minTestTrades: +e.target.value })}
                />
              </label>
            </div>
            <label>
              <input
                type="checkbox"
                checked={options.stressCosts}
                onChange={(e) => update({ ...options, stressCosts: e.target.checked })}
              />{' '}
              Thử phí mua/bán và trượt giá ×2, giữ thuế
            </label>
            <p>
              Xếp hạng theo dữ liệu Train, mặc định ưu tiên đủ mẫu và cận dưới Wilson. Có thể đổi sang Win rate, PF hoặc
              lợi nhuận ròng.
            </p>
            <button
              className="button subtle"
              onClick={() => {
                update({ ...defaults(settings), ids: options.ids });
                setDirty(true);
              }}
            >
              Nạp lại mặc định từ Cài đặt
            </button>
          </details>
          <details>
            <summary>Quản trị thoát lệnh · {exitDescription(cfg.exitPlan)}</summary>
            <div className="sl-form">
              <label>
                SL
                <select
                  value={cfg.stopPolicy}
                  onChange={(e) => config({ stopPolicy: e.target.value as typeof cfg.stopPolicy })}
                >
                  <option value="SIGNAL">Theo tín hiệu</option>
                  <option value="FIXED">Cố định</option>
                </select>
              </label>
              {numeric('stopPct', 'SL cố định / dự phòng %')}
              {numeric('takeProfitPct', 'TP cũ %', !!cfg.exitPlan)}
              {numeric('maxHold', 'Giữ tối đa (phiên D)', cfg.exitPlan?.timeExit === 'NONE')}
            </div>
            <ExitControls
              value={cfg.exitPlan}
              disabled={busy}
              onChange={(exitPlan) => {
                config({ exitPlan });
                setDirty(true);
              }}
            />
          </details>
        </fieldset>
        <div className="sl-actions">
          {busy ? (
            <button onClick={jobs.stop} className="button stop">
              Dừng · giữ kết quả
            </button>
          ) : (
            <button className="button primary" onClick={run}>
              Chạy backtest
            </button>
          )}
          <span>
            {symbols.length} mã × {jobsPlan.length} tổ hợp = {symbols.length * jobsPlan.length} ·{' '}
            {real ? 'Có giá thật trong snapshot ' + available + '/' + symbols.length : 'Tạo Demo cho mã thiếu'}
            {preview
              ? ' · ' + preview.source + ' · ' + preview.sessionDate + ' · ' + preview.candles.length + ' nến'
              : ''}{' '}
            · SMC {settings.smcSwingPct}%
          </span>
          {frames === 'W' && options.ids.length !== jobsPlan.length && (
            <span className="amber-text">
              {options.ids.length - jobsPlan.length} rule không hỗ trợ W, sẽ không chạy
            </span>
          )}
          {batch && batch.run.id !== 'legacy' && batch.done < batch.run.symbols.length && (
            <button
              className="button ghost"
              disabled={busy}
              onClick={() => jobs.start(batch.run, feeds, apiKey, batch)}
            >
              Tiếp tục / thử lại mã lỗi
            </button>
          )}
        </div>
        {batch && dirty && (
          <p className="amber-text">Form và kết quả đã chụp độc lập. Chạy lại để áp dụng cấu hình mới.</p>
        )}
        <span role="status">{message}</span>
      </section>
      {batch && <Results key={batch.run.id} jobs={jobs} batch={batch} onOpen={onOpen} />}
      {matrix && (
        <ProfileLab
          key={profileKey(settings, mode)}
          feeds={feeds}
          settings={settings}
          mode={mode}
          onSelect={openProfile}
          locked={busy}
        />
      )}
    </>
  );
}
