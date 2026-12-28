import { createMarketReader } from './market-feed';
import { needsVndirectBasis } from './provider-prices.mjs';
import { closedDaily } from './money-flow/pack';
import { ExitStudyPanel } from './ExitStudyPanel';
import { ExitControls } from './ExitControls';
import { exitPlanDefaults } from './exit-engine';
import { profileLabel } from './strategy-profile';
import { smcSwingPercent } from './quant/smc-config';
import type { Family } from './research';
import { type SmartFrame } from './smart-filters';
import { BULK_PRESET } from './bulk-backtest';
import { BulkBacktest } from './BulkBacktest';
import { BacktestRanking } from './BacktestRanking';
import { useEffect, useRef, useState } from 'react';
import type { Settings, Feed } from './model';
import { demoFeeds } from './model';
import { backtestLabDefaults, validateBacktest } from './backtest';
import type { BacktestConfig, BacktestRun } from './backtest';
import { FAMILIES, FAMILY_NAMES } from './research';
import type { Candle } from './quant/types';

import { Report } from './lab/Report';
import { periods } from './lab/matrix';
import type { Period } from './strategy-lab/backtest';
export function BacktestLab({
  settings,
  feeds,
  apiKey,
  mode,
  initialSymbol,
  initialFamily,
  initialFrame,
  launchAt,
  onSymbol,
}: {
  onSymbol?: (s: string) => void;
  launchAt?: number;
  initialFamily?: Family;
  initialFrame?: SmartFrame;
  settings: Settings;
  feeds: Record<string, Feed>;
  apiKey: string;
  mode: string;
  initialSymbol: string;
}) {
  const [dataMode, setDataMode] = useState(mode),
    [symbol, setSymbol] = useState(initialSymbol),
    [cfg, setCfg] = useState<BacktestConfig>(() => ({
      ...backtestLabDefaults(settings),
      exitPlan: exitPlanDefaults(),
      ...(initialFamily ? { family: initialFamily } : {}),
      ...(initialFrame ? { frame: initialFrame } : {}),
    })),
    [compare, setCompare] = useState(false),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(''),
    [error, setError] = useState(''),
    [report, setReport] = useState<BacktestRun | null>(null),
    [testedData, setTestedData] = useState<Candle[]>([]);
  const [bulk, setBulk] = useState(false),
    [bulkBusy, setBulkBusy] = useState(false);
  const [period, setPeriod] = useState<Period>('full'),
    [picked, setPicked] = useState<Family>();
  const [captured, setCaptured] = useState(settings);
  useEffect(() => {
    setSymbol(initialSymbol);
    setCfg((c) => ({ ...c, exchange: undefined }));
  }, [initialSymbol]);
  useEffect(() => {
    if (launchAt) setCfg((c) => ({ ...c, family: initialFamily ?? 'MA', frame: initialFrame ?? 'D' }));
  }, [initialFrame, initialFamily, launchAt]);
  const worker = useRef<Worker | null>(null),
    controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      worker.current?.terminate();
      controller.current?.abort();
    },
    [],
  );
  const stop = () => {
    worker.current?.terminate();
    controller.current?.abort();
    worker.current = null;
    setBusy(false);
    setProgress('Đã hủy lượt backtest đang chạy.');
  };
  const run = async () => {
    if (busy) return;
    setError('');
    let config = { ...cfg };
    try {
      validateBacktest(config);
      if (!/^[A-Z][A-Z0-9]{1,7}$/.test(symbol.trim().toUpperCase())) throw Error('Mã không hợp lệ.');
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    setBusy(true);
    setProgress('Chuẩn bị OHLCV cho một mã…');
    const abort = new AbortController();
    controller.current = abort;
    try {
      const ticker = symbol.trim().toUpperCase();
      let feed = feeds[ticker];
      if (dataMode === 'demo') {
        feed = feed && /demo/i.test(feed.source) ? feed : demoFeeds([ticker], settings.bars)[ticker];
      } else if (
        !feed ||
        /demo/i.test(feed.source) ||
        needsVndirectBasis(ticker, feed) ||
        Date.now() - feed.fetchedAt > 90000 ||
        feed.candles.length < Math.min(settings.bars, 1000)
      ) {
        const res = await fetch(`/api/market?symbols=${ticker}&bars=${settings.bars}`, {
          headers: apiKey ? { 'x-market-key': apiKey } : {},
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(27000)]),
        });
        const payload = await res.json();
        feed = payload.series?.[ticker];
        if (!feed) throw Error(payload.errors?.[ticker] || payload.error || 'Nguồn giá không có dữ liệu.');
        feed = await createMarketReader(settings.bars, abort.signal)(ticker, feed);
      }
      if (abort.signal.aborted) return;
      if (!feed?.candles.length || /demo/i.test(feed.source) !== (dataMode === 'demo'))
        throw Error('Chưa có dữ liệu cho mã này.');
      const closed = closedDaily(feed.candles, feed.fetchedAt);
      setProgress('Đang mô phỏng giao dịch trong worker…');
      worker.current?.terminate();
      const w = new Worker(new URL('./backtest.worker.ts', import.meta.url), { type: 'module' });
      worker.current = w;
      w.onmessage = (e) => {
        if (worker.current !== w) return;
        if (e.data.type === 'progress') setProgress(`So sánh ${e.data.done}/${e.data.total} chiến thuật…`);
        else {
          setBusy(false);
          setProgress('');
          if (e.data.type === 'error') setError(e.data.error);
          else {
            setPeriod('full');
            setPicked(undefined);
            setCaptured(settings);
            setReport(e.data.report);
            setTestedData(closed);
          }
          w.terminate();
          worker.current = null;
        }
      };
      w.onerror = () => {
        setError('Worker backtest gặp lỗi; hãy giảm lịch sử hoặc chạy lại.');
        setBusy(false);
        w.terminate();
        worker.current = null;
      };
      w.postMessage({
        candles: closed,
        config,
        settings,
        compare,
        meta: { symbol: ticker, source: feed.source, mode: dataMode, runAt: new Date().toISOString() },
      });
    } catch (e) {
      if (!abort.signal.aborted) setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
      setProgress('');
    }
  };
  const preset = () => {
    const p =
      cfg.frame === 'D'
        ? { stopPct: 4, takeProfitPct: 12, trailingPct: 0, maxHold: 25, minHoldBars: 5 }
        : cfg.frame === 'W'
          ? { stopPct: 10, takeProfitPct: 35, trailingPct: 0, maxHold: 250, minHoldBars: 10 }
          : { stopPct: 15, takeProfitPct: 40, trailingPct: 0, maxHold: 750, minHoldBars: 3 };
    setCfg({ ...cfg, ...p, exitPlan: undefined, exitPolicy: 'ADAPTIVE', extendTrend: true });
  };
  const field = (key: keyof BacktestConfig, label: string, step = 1) => (
    <label className="form-field" key={key}>
      {label}
      <input
        disabled={
          busy ||
          (!!cfg.exitPlan &&
            (['takeProfitPct', 'trailingPct', 'minHoldBars'].includes(key) ||
              (key === 'maxHold' && cfg.exitPlan.timeExit === 'NONE')))
        }
        type="number"
        step={step}
        value={cfg[key] as number}
        onChange={(e) => setCfg({ ...cfg, [key]: Number(e.target.value) })}
      />
    </label>
  );
  const comparison = report?.comparisons.find((c) => c.family === (picked ?? report.selected.config.family));
  const selected = comparison ? (period === 'full' ? comparison.result : comparison[period]) : report?.selected;
  if (bulk)
    return (
      <div className="backtest-lab">
        <button className="button subtle" disabled={bulkBusy} onClick={() => setBulk(false)}>
          ← Tham số / backtest một mã
        </button>
        <BulkBacktest
          config={{ ...cfg, exchange: undefined }}
          settings={settings}
          feeds={feeds}
          apiKey={apiKey}
          onBusy={setBulkBusy}
          onConfig={setCfg}
          onPick={(r) => {
            setSymbol(r.symbol);
            setCfg(r.config);
            setReport(null);
            setBulk(false);
            setBulkBusy(false);
          }}
        />
      </div>
    );
  return (
    <div className="backtest-lab">
      <section className="panel bt-controls">
        <div className="bt-heading">
          <div>
            <span className="eyebrow">RESEARCH · ONE SYMBOL · LONG ONLY</span>
            <h2>Đối chứng độc lập · D/W/M</h2>
            <p className="muted">
              Ưu tiên Scanner: {profileLabel(settings)}. Backtest ở đây vẫn chạy đúng rule được chọn; hồ sơ ưu tiên
              không tự đổi quy tắc vào/ra. Dùng kiểm định Scanner để đánh giá thay đổi khuyến nghị tổng hợp.
            </p>
            <p>
              SMC dùng ngưỡng chung hiện tại: <b>{smcSwingPercent(settings)}%</b> · đổi tại Cài đặt & danh sách.
            </p>
            <p>
              Chọn chiến thuật độc lập, nến tín hiệu D/W/M. Khớp trên phiên ngày kế tiếp, có phí/slippage và giới hạn cổ
              phiếu về tài khoản.
            </p>
          </div>
          <span className={'badge ' + (dataMode === 'demo' ? 'amber' : 'neutral')}>
            {dataMode === 'demo' ? 'DEMO TỔNG HỢP' : 'DỮ LIỆU THỰC'}
          </span>
        </div>
        <div className="bt-form">
          <label className="form-field">
            Nguồn chạy
            <select disabled={busy} value={dataMode} onChange={(e) => setDataMode(e.target.value)}>
              <option value="live">OHLCV thật · API một mã</option>
              <option value="demo">Demo tổng hợp</option>
            </select>
          </label>
          <label className="form-field">
            Mã cổ phiếu
            <input
              disabled={busy}
              value={symbol}
              onChange={(e) => {
                setSymbol(e.target.value.toUpperCase());
                onSymbol?.(e.target.value.toUpperCase());
                setCfg({ ...cfg, exchange: undefined });
              }}
            />
          </label>
          <label className="form-field">
            Sàn của mã
            <select
              disabled={busy}
              value={cfg.exchange ?? ''}
              onChange={(e) =>
                setCfg({ ...cfg, exchange: (e.target.value || undefined) as BacktestConfig['exchange'] })
              }
            >
              <option value="">Chưa rõ · ±7%</option>
              <option>HOSE</option>
              <option>HNX</option>
              <option>UPCOM</option>
            </select>
          </label>
          <label className="form-field">
            Chiến thuật
            <select
              disabled={busy}
              value={cfg.family}
              onChange={(e) => setCfg({ ...cfg, family: e.target.value as BacktestConfig['family'] })}
            >
              {FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {FAMILY_NAMES[f]}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            Khung tín hiệu
            <select
              disabled={busy}
              value={cfg.frame}
              onChange={(e) => setCfg({ ...cfg, frame: e.target.value as BacktestConfig['frame'] })}
            >
              {['D', 'W', 'M'].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label className="form-field">
            Từ ngày (trống = tất cả)
            <input
              disabled={busy}
              type="date"
              value={cfg.start}
              onChange={(e) => setCfg({ ...cfg, start: e.target.value })}
            />
          </label>
          <label className="form-field">
            Đến ngày
            <input
              disabled={busy}
              type="date"
              value={cfg.end}
              onChange={(e) => setCfg({ ...cfg, end: e.target.value })}
            />
          </label>
          {field('capital', 'Vốn ban đầu VNĐ', 1000000)}
        </div>
        <ExitControls value={cfg.exitPlan} disabled={busy} onChange={(exitPlan) => setCfg({ ...cfg, exitPlan })} />
        <div className="bt-preset">
          <button className="button subtle" disabled={busy} onClick={preset}>
            Nạp cấu hình cũ theo khung {cfg.frame}
          </button>
          <small hidden={!!cfg.exitPlan}>
            Thích ứng: D giữ tối thiểu5 phiên, SL4%, TP12%, tối đa25 phiên; W tối thiểu10 tuần đã đóng, TP35%; M3
            tháng/TP40%. SL4/10/15% vẫn bảo vệ sớm. Trailing mặc định tắt; có thể gia hạn khi còn xu hướng/nền. Chỉ là
            giả thuyết khởi đầu, chưa tối ưu; đổi khung không tự thay các thông số.
          </small>
        </div>
        <details className="bt-parameters">
          <summary>Quản trị vốn, chi phí và giả định khớp lệnh</summary>
          <div className="bt-form">
            <label className="form-field">
              Chế độ thoát
              <select
                disabled={busy || !!cfg.exitPlan}
                value={cfg.exitPolicy ?? 'LEGACY'}
                onChange={(e) => setCfg({ ...cfg, exitPolicy: e.target.value as 'LEGACY' | 'ADAPTIVE' })}
              >
                <option value="LEGACY">Cũ · tín hiệu + TP/trailing</option>
                <option value="ADAPTIVE">Thích ứng thử nghiệm · giữ tối thiểu rồi đánh giá</option>
              </select>
            </label>
            {field('minHoldBars', 'Giữ tối thiểu · nến D/W/M (SL vẫn ưu tiên)')}
            <label>
              <input
                type="checkbox"
                disabled={busy || !!cfg.exitPlan}
                checked={cfg.extendTrend ?? true}
                onChange={(e) => setCfg({ ...cfg, extendTrend: e.target.checked })}
              />{' '}
              Gia hạn khi còn xu hướng/nền
            </label>
          </div>
          <p>
            Thử trên3 mã cho kết quả trái chiều, chưa xác nhận tốt hơn chế độ cũ. Thích ứng: TP và thoát kỹ thuật chỉ
            sau mốc giữ tối thiểu; SL cố định vẫn được kích hoạt sớm theo điều kiện cổ phiếu đã được bán. Mất MA9/20
            trong2 nến hoặc PK âm đã xác nhận không được gia hạn. Chạm MA200/DG phía trên giá mua là cơ sở xem xét chốt,
            khớp tại open kế tiếp; không bảo đảm còn lãi sau gap/phí.
          </p>
          <div className="bt-form">
            {field('riskPct', 'Rủi ro mỗi lệnh %', 0.1)}
            {field('maxPositionPct', 'Tỷ trọng mỗi lệnh %')}
            {field('stopPct', 'SL cố định %', 0.1)}
            {field('takeProfitPct', 'TP % · 0 = chỉ exit/trailing', 0.1)}
            {field('trailingPct', 'Trailing % · 0 = tắt', 0.1)}
            {field('maxHold', 'Giữ tối đa · số phiên ngày')}
            {field('buyFee', 'Phí mua %', 0.01)}
            {field('sellFee', 'Phí bán %', 0.01)}
            {field('sellTax', 'Thuế bán %', 0.01)}
            {field('slippage', 'Slippage mỗi chiều %', 0.01)}
            {field('minSellSessions', 'Được bán sau N phiên · mặc định 3')}
            {field('cashSettlementSessions', 'Tiền bán khả dụng sau N phiên')}
            {field('participationPct', 'Entry: tối đa % volume phiên trước', 0.1)}
            {field('minTrades', 'Mốc số lệnh OOS để ghi chú mẫu nhỏ')}
            {field('splitPct', 'Tỷ lệ train %')}
          </div>
          <p>
            Mặc định không bán trước phiên ngày thứ 3 sau mua: mô hình D1 bảo thủ, không mô phỏng chính xác phiên chiều
            T+2. Stop/TP cùng chạm trong một nến thì xét stop trước. Không tự đóng lệnh cuối kỳ. MAE/MFE lấy các nến đã
            giữ hoàn tất và giá thoát, không biết chính xác đường đi intraday.
          </p>
        </details>
        <label className="checkbox-line">
          <input disabled={busy} type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} /> So
          sánh tất cả chiến thuật trên cùng mã/khung, tách train/test theo thời gian
        </label>
        <div className="bt-actions">
          <button className="button subtle" disabled={busy} onClick={() => setBulk(true)}>
            Backtest diện rộng · {BULK_PRESET.length} mã
          </button>
          {busy ? (
            <button className="button stop" onClick={stop}>
              Hủy backtest
            </button>
          ) : (
            <button className="button primary" onClick={run}>
              Chạy backtest
            </button>
          )}
          <span>{progress}</span>
        </div>
        {error && (
          <div className="warning negative" role="alert">
            {error}
          </div>
        )}
      </section>
      {report && selected && (
        <>
          {comparison && (
            <>
              <BacktestRanking report={report} onPick={setPicked} />
              <div className="lab-line">
                {(Object.keys(periods) as Period[]).map((p) => (
                  <button key={p} className="button subtle" aria-pressed={period === p} onClick={() => setPeriod(p)}>
                    {periods[p]}
                  </button>
                ))}
              </div>
            </>
          )}
          <Report
            key={report.runAt + period + selected.config.family}
            result={selected}
            candles={testedData}
            label={[
              report.symbol,
              FAMILY_NAMES[selected.config.family],
              selected.config.frame,
              'Độc lập',
              periods[period],
              report.source,
              'SMC ' + report.indicatorConfig.smcSwingPct + '%',
            ].join(' · ')}
            file={[
              report.symbol,
              selected.config.family,
              selected.config.frame,
              period,
              report.runAt.replaceAll(':', '-'),
            ].join('-')}
            meta={{
              ...report,
              selected: undefined,
              ruleDefinition:
                selected.config.family === report.selected.config.family ? report.ruleDefinition : undefined,
            }}
          />
          <section className="panel sl-panel">
            {selected.config.family === report.selected.config.family && <p>{report.ruleDefinition}</p>}
            <ExitStudyPanel
              key={report.runAt + selected.config.family + period}
              daily={testedData}
              config={selected.config}
              settings={captured}
            />
          </section>
        </>
      )}
    </div>
  );
}
