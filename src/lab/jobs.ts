import { useEffect, useRef, useState } from 'react';
import { demoFeeds, type Feed } from '../model';
import { createMarketReader } from '../market-feed';
import { readRecord, writeRecord } from '../hold/storage.mjs';
import {
  type Block,
  type Run,
  type Cell,
  type Detail,
  type compute,
  validateDetail,
  plan,
  signature,
  optionsFor,
  summary,
  schema,
} from './matrix';
import { getBlock, save, cached, type Saved } from './store';
import { feedFingerprint, strategyCacheKey, type StrategyResult } from '../strategy-lab/backtest';
import { closedDaily } from '../money-flow/pack';

export interface Batch extends Saved {
  blocks: Record<string, Block>;
}
type Output = ReturnType<typeof compute>;
export function submit(
  worker: Worker,
  signal: AbortSignal,
  run: Run,
  symbol: string,
  feed: Feed,
  progress: (n: number) => void,
  cell?: Pick<Cell, 'id' | 'frame'>,
  experiment = false,
) {
  return new Promise<Output>((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => {
      worker.terminate();
      reject(signal.reason);
    };
    signal.addEventListener('abort', cancel, { once: true });
    const finish = () => signal.removeEventListener('abort', cancel);
    worker.onerror = (e) => {
      finish();
      reject(Object.assign(Error(e.message || 'Worker lỗi'), { fatal: true }));
    };
    worker.onmessageerror = () => {
      finish();
      reject(Object.assign(Error('Không đọc được dữ liệu worker'), { fatal: true }));
    };
    worker.onmessage = ({ data }) => {
      if (data.progress) {
        progress(data.progress);
        return;
      }
      finish();
      if (data.error) reject(Error(data.error));
      else resolve(data.result);
    };
    const options = optionsFor(run, symbol);
    if (cell) options.ids = [cell.id];
    worker.postMessage({
      symbol,
      feed,
      benchmark: run.benchmark,
      settings: run.settings,
      options,
      frames: cell?.frame ?? run.frames,
      detail: !!cell,
      experiment,
    });
  });
}
export function labWorker() {
  return new Worker(new URL('./matrix.worker.ts', import.meta.url), { type: 'module' });
}

export async function loadPrice(symbol: string, bars: number, apiKey: string, signal: AbortSignal) {
  const res = await fetch('/api/market?symbols=' + symbol + '&bars=' + bars, {
    headers: apiKey ? { 'x-market-key': apiKey } : {},
    signal: AbortSignal.any([signal, AbortSignal.timeout(27000)]),
  });
  if (!res.ok)
    throw Object.assign(Error('API giá HTTP ' + res.status), { fatal: [401, 403, 429].includes(res.status) });
  const data = await res.json();
  if (!data.series?.[symbol]) throw Error('Không tải được ' + symbol);
  return createMarketReader(bars, signal)(symbol, data.series[symbol]);
}

export async function restore(saved: Saved, signal: AbortSignal) {
  if (saved.run.version !== schema) throw Error('Khác phiên bản engine. Cần chạy lượt mới.');
  const blocks: Record<string, Block> = {};
  for (const s of saved.run.symbols) {
    signal.throwIfAborted();
    const b = await getBlock(saved.run.id, s);
    if (!b) continue;
    if (signature(saved.run, s, b.feed) !== b.signature) throw Error('Snapshot đã thay đổi ở ' + s);
    blocks[s] = b;
  }
  return { ...saved, blocks, done: Object.keys(blocks).length };
}

export async function legacy(feeds: Record<string, Feed>): Promise<Batch> {
  const old = await readRecord('strategy-lab:last');
  if (!old?.results?.length) throw Error('Chưa có lượt cũ.');
  const run: Run = {
    ...old,
    id: 'legacy',
    frames: old.options.frame,
    symbols: old.cohort,
    boards: {},
    sectors: {},
    source: 'Strategy Lab cũ',
    benchmark: feeds.VNINDEX,
  };
  const blocks: Record<string, Block> = {};
  for (const r of old.results as StrategyResult[]) {
    const f = feeds[r.symbol];
    const match =
      f && old.signatures?.[r.symbol] === strategyCacheKey(r.symbol, f, feeds.VNINDEX, old.settings, old.options);
    const block = (blocks[r.symbol] ??= {
      feed: f,
      rows: [],
      liquidity: 0,
      signature: match ? signature(run, r.symbol, f) : '',
    });
    block.rows.push(summary(r, old.options.minTestTrades));
  }
  return { run, blocks, errors: old.errors ?? {}, done: Object.keys(blocks).length };
}

export function useJobs() {
  const [batch, setBatch] = useState<Batch>(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const [detail, setDetail] = useState<Detail>();
  const active = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.abort();
    };
  }, []);
  function stop() {
    active.current?.abort();
  }
  async function execute(task: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setMessage('');
    try {
      await task(controller.signal);
      return true;
    } catch (e) {
      if (mounted.current) setMessage(controller.signal.aborted ? 'Đã dừng. Giữ phần đã hoàn thành.' : String(e));
    } finally {
      active.current = null;
      if (mounted.current) setBusy(false);
    }
  }
  function open(saved: Saved | undefined, feeds: Record<string, Feed>) {
    return execute(async (signal) => {
      const data = saved ? await restore(saved, signal) : await legacy(feeds);
      signal.throwIfAborted();
      setBatch(data);
      setDetail(undefined);
      setMessage('Đã mở ' + data.run.startedAt);
    });
  }
  function inspect(b: Batch, row: Cell, experiment = false) {
    return execute(async (signal) => {
      const { run } = b,
        block = b.blocks[row.symbol],
        f = block.feed;
      if (!f || !block.signature || block.signature !== signature(run, row.symbol, f))
        throw Error('Thiếu snapshot khớp với lượt đã lưu. Hãy chạy lại.');
      const worker = labWorker();
      setMessage('Dựng báo cáo ' + row.symbol + ' · ' + row.id);
      try {
        const out = await submit(worker, signal, run, row.symbol, f, () => {}, row, experiment);
        signal.throwIfAborted();
        validateDetail(row, out.selected!);
        setDetail(out.selected);
        setMessage('');
      } finally {
        worker.terminate();
      }
    });
  }
  function start(input: Run, feeds: Record<string, Feed>, apiKey: string, previous?: Batch) {
    return execute(async (signal) => {
      const run = { ...input };
      const { symbols, settings, mode } = run;
      const real = mode === 'live',
        allowFetch = run.source === 'api' || run.source === 'missing';
      const price = async (s: string) => {
        const f = feeds[s];
        if (!real) return f && /demo/i.test(f.source) ? f : demoFeeds([s], settings.bars, run.options.clock)[s];
        if (run.source !== 'api' && f && !/demo/i.test(f.source)) return f;
        if (!allowFetch) throw Error('Chưa có giá thật trong snapshot. Chọn tải mã thiếu.');
        return loadPrice(s, settings.bars, apiKey, signal);
      };
      setMessage('Đang chụp dữ liệu…');
      if (!previous) run.benchmark = await price('VNINDEX');
      signal.throwIfAborted();
      if (!run.benchmark?.candles.length || /demo/i.test(run.benchmark.source) === real)
        throw Error('VNINDEX không hợp lệ.');
      const blocks = { ...previous?.blocks },
        errors = { ...previous?.errors };
      const size = plan(run.options.ids, run.frames).length;
      const state = (): Saved => ({ run, done: Object.keys(blocks).length, errors: { ...errors } });
      const publish = () => {
        if (mounted.current) {
          setDetail(undefined);
          setBatch({ ...state(), blocks: { ...blocks } });
        }
      };
      const worker = labWorker();
      let lastProgress = 0,
        hits = 0,
        temp = false,
        updated = 0,
        first: Detail | undefined;
      try {
        for (const [i, symbol] of symbols.entries()) {
          signal.throwIfAborted();
          if (blocks[symbol]) continue;
          const progress = (n: number) => {
            if (lastProgress && Date.now() - lastProgress < 150) return;
            lastProgress = Date.now();
            setMessage(
              symbol +
                ' · ' +
                i +
                '/' +
                symbols.length +
                ' mã · ' +
                (i * size + n) +
                '/' +
                symbols.length * size +
                ' tổ hợp · ' +
                hits +
                ' mã dùng lại',
            );
          };
          progress(0);
          try {
            const f = await price(symbol);
            signal.throwIfAborted();
            if (!f.candles.length || /demo/i.test(f.source) === real) throw Error('Sai nguồn dữ liệu.');
            if (previous && run.stamps?.[symbol] && run.stamps[symbol] !== feedFingerprint(f))
              throw Error('Giá đã thay đổi, cần chạy lượt mới.');
            if (real && !run.stamps?.[symbol] && f.sessionDate > run.benchmark.sessionDate)
              throw Error('Giá mới hơn VNINDEX đã lưu.');
            const stamp = signature(run, symbol, f);
            const single = symbols.length * size === 1;
            const hit = !single && (await cached(symbol, stamp).catch(() => undefined));
            signal.throwIfAborted();
            if (hit) {
              blocks[symbol] = { ...hit, feed: f };
              hits++;
            } else {
              const { rows, liquidity, selected } = await submit(
                worker,
                signal,
                run,
                symbol,
                f,
                progress,
                single ? plan(run.options.ids, run.frames)[0] : undefined,
              );
              signal.throwIfAborted();
              if (selected) first = selected;
              blocks[symbol] = { signature: stamp, rows, liquidity, feed: f };
            }
            delete errors[symbol];
          } catch (e) {
            signal.throwIfAborted();
            errors[symbol] = String(e);
            if ((e as { fatal?: boolean }).fatal) throw e;
          }
          await save(state(), symbol, blocks[symbol]).catch(() => {
            temp = true;
          });
          if (Date.now() - updated > 600) {
            publish();
            updated = Date.now();
          }
        }
        signal.throwIfAborted();
        setMessage(
          'Hoàn thành ' +
            state().done * size +
            ' tổ hợp · ' +
            hits +
            ' mã dùng lại · ' +
            Object.keys(errors).length +
            ' mã lỗi' +
            (temp ? ' · Không lưu được đầy đủ, hãy xuất JSON trước khi đóng.' : ''),
        );
      } finally {
        worker.terminate();
        if (Object.keys(blocks).length) {
          publish();
          if (first && mounted.current) setDetail(first);
          if (run.options.sampleMode !== 'EXPLORE') {
            const results = Object.values(blocks).flatMap((b) =>
              b.rows
                .filter((r) => r.regimes?.length)
                .map((r) => ({ id: r.id, frame: r.frame, test: { regimes: r.regimes } })),
            );
            await writeRecord('backtest:regimes', { results, mode, startedAt: run.startedAt });
            if (mounted.current) window.dispatchEvent(new Event('tplus-regimes'));
          }
        } else if (!signal.aborted && Object.keys(errors).length)
          throw Error(
            'Không có mã hoàn thành. ' +
              Object.entries(errors)
                .slice(0, 5)
                .map(([s, e]) => s + ' · ' + e)
                .join(' / '),
          );
      }
    });
  }
  return { batch, detail, message, setMessage, busy, stop, start, inspect, open, clear: () => setDetail(undefined) };
}
