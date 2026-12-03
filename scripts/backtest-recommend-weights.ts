// ===========================================================================
// BACKTEST TRỌNG SỐ "KHUYẾN NGHỊ TỔNG HỢP"
// ---------------------------------------------------------------------------
// Mục tiêu: kiểm tra xem bộ trọng số chấm điểm 3 nhóm (T+, Hold, Vùng mua gom)
// có thực sự xếp hạng tốt các mã theo lợi nhuận tương lai hay không, và thử
// random-search để tìm bộ trọng số cho tương quan (Spearman) cao hơn.
//
// Cách chạy:  node --import tsx scripts/backtest-recommend-weights.ts
//
// LƯU Ý QUAN TRỌNG: backtest này dùng DỮ LIỆU TỔNG HỢP (demoFeeds) — chuỗi giá
// mô phỏng, KHÔNG phải dữ liệu thị trường thật. Vì vậy kết quả chỉ dùng để
// kiểm tra TÍNH NHẤT QUÁN của mô hình trọng số (mã điểm cao có outperform
// trong chính tập dữ liệu này không), KHÔNG phải bằng chứng hiệu quả thực tế.
// ===========================================================================

import { writeFileSync, mkdirSync } from 'node:fs';
import { analyze, demoFeeds, defaults } from '../src/model';
import type { Analysis, Feed } from '../src/model';
import { buildRecommendations } from '../src/recommend/engine';
import {
  TPLUS_WEIGHTS, HOLD_WEIGHTS, ACCUMULATE_WEIGHTS, RECOMMEND_CONFIG,
  type WeightSet,
} from '../src/recommend/config';
import { FULL_WATCHLIST } from '../src/quant/config';

// --- Tham số backtest ------------------------------------------------------
const N_SYMBOLS = 20;          // số mã đưa vào backtest
const BARS = 560;              // số nến lịch sử mỗi mã
const WIN_FROM_END = 150;      // cửa sổ bắt đầu từ nến thứ -150
const WIN_TO_END = 20;         // ... đến nến thứ -20
const STEP = 5;                // bước nhảy giữa các cửa sổ (nến)
const FORWARD = { tplus: 5, hold: 60, accumulate: 20 } as const; // số nến giữ
// Thắng = return > ngưỡng (Hold yêu cầu >2% vì khung dài hơn)
const WIN_THRESHOLD = { tplus: 0, hold: 0.02, accumulate: 0 } as const;
const TOP_N = 5;               // Precision@N
const RANDOM_TRIES = 400;      // số bộ trọng số ngẫu nhiên thử mỗi nhóm
const MIN_WEIGHT = 0.05;       // trọng số tối thiểu mỗi factor
const IMPROVE_REL = 0.10;      // ngưỡng cải thiện tương đối để coi là "đáng đổi"
const SEED = 12345;            // seed ngẫu nhiên để tái lập

type Cat = 'tplus' | 'hold' | 'accumulate';
const CATS: Cat[] = ['tplus', 'hold', 'accumulate'];
const WEIGHTS: Record<Cat, WeightSet> = { tplus: TPLUS_WEIGHTS, hold: HOLD_WEIGHTS, accumulate: ACCUMULATE_WEIGHTS };
const CAT_VI: Record<Cat, string> = { tplus: 'Mua T+', hold: 'Hold dài hạn', accumulate: 'Vùng mua gom' };

// --- PRNG tái lập (mulberry32) --------------------------------------------
function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);

// --- Thống kê --------------------------------------------------------------
// Spearman rank correlation. Tự implement theo công thức hạng (xử lý hạng trùng
// bằng trung bình hạng để chính xác khi có giá trị bằng nhau).
function rankArray(xs: number[]): number[] {
  const idx = xs.map((v, i) => [v, i] as [number, number]).sort((a, b) => a[0] - b[0]);
  const ranks = new Array(xs.length).fill(0);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1; // hạng trung bình (1-based)
    for (let k = i; k <= j; k++) ranks[idx[k][1]] = avg;
    i = j + 1;
  }
  return ranks;
}
function spearman(a: number[], b: number[]): number {
  const n = a.length;
  if (n < 3) return 0;
  const ra = rankArray(a), rb = rankArray(b);
  // Dùng Pearson trên hạng để chịu được hạng trùng.
  const ma = ra.reduce((s, x) => s + x, 0) / n, mb = rb.reduce((s, x) => s + x, 0) / n;
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < n; i++) { const da = ra[i] - ma, db = rb[i] - mb; cov += da * db; va += da * da; vb += db * db; }
  return va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : 0;
}
const mean = (xs: number[]) => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;

// --- Lấy mẫu Dirichlet (sum=1) với sàn tối thiểu --------------------------
function sampleWeights(keys: string[]): WeightSet {
  // Gamma(1) = -ln(U) → chuẩn hoá cho Dirichlet đều.
  let g = keys.map(() => -Math.log(1 - rand()));
  let s = g.reduce((a, b) => a + b, 0);
  let w = g.map(x => x / s);
  // Áp sàn MIN_WEIGHT rồi chuẩn hoá lại phần dư.
  const floor = MIN_WEIGHT;
  const free = 1 - floor * keys.length;
  w = w.map(x => floor + x * free);
  const out: WeightSet = {};
  keys.forEach((k, i) => { out[k] = w[i]; });
  return out;
}

// ---------------------------------------------------------------------------
// 1) Dựng dữ liệu + chạy walk-forward để thu thập mẫu picks có forward return
// ---------------------------------------------------------------------------
interface Sample { cat: Cat; symbol: string; win: number; score: number; v: number[]; ret: number; }

function run() {
  const t0 = Date.now();
  const symbols = FULL_WATCHLIST.slice(0, N_SYMBOLS);
  console.log(`[1/4] Dựng ${symbols.length} mã demo, ${BARS} nến/mã...`);
  const feeds = demoFeeds(symbols, BARS);
  const fullCandles: Record<string, Feed['candles']> = {};
  for (const [s, f] of Object.entries(feeds)) fullCandles[s] = f.candles;
  const len = feeds[symbols[0]].candles.length;

  // Nới cấu hình engine tạm thời để thu TẤT CẢ mã đủ điều kiện (không lọc theo
  // minScore / perGroupLimit) → mẫu phủ cả dải điểm, đánh giá tương quan trung thực.
  const cfg = RECOMMEND_CONFIG as unknown as {
    perGroupLimit: number; minScore: Record<string, number>; minAvgValue: number;
  };
  const orig = { perGroupLimit: cfg.perGroupLimit, minScore: { ...cfg.minScore }, minAvgValue: cfg.minAvgValue };
  cfg.perGroupLimit = 10_000;
  cfg.minScore = { tplus: 0, hold: 0, accumulate: 0 };

  const keys: Record<Cat, string[]> = {
    tplus: Object.keys(TPLUS_WEIGHTS), hold: Object.keys(HOLD_WEIGHTS), accumulate: Object.keys(ACCUMULATE_WEIGHTS),
  };
  const samples: Sample[] = [];

  const iStart = len - WIN_FROM_END, iEnd = len - WIN_TO_END;
  const windows: number[] = [];
  for (let i = iStart; i <= iEnd; i += STEP) windows.push(i);
  console.log(`[2/4] Walk-forward: ${windows.length} cửa sổ (nến ${iStart}→${iEnd}, bước ${STEP})...`);

  let done = 0;
  for (const i of windows) {
    // Cắt dữ liệu tại nến i (loại hẳn nến tương lai → chống look-ahead).
    const clock = fullCandles[symbols[0]][i].time * 1000 + 2 * 86400 * 1000;
    const cut: Record<string, Feed> = {};
    for (const s of Object.keys(feeds)) {
      const c = fullCandles[s].slice(0, i + 1);
      cut[s] = { ...feeds[s], candles: c, fetchedAt: clock, sessionDate: feeds[s].sessionDate };
    }
    const bench = cut.VNINDEX;
    const analyses: Analysis[] = symbols.map(s => analyze(s, cut[s], bench, defaults, true, true, clock));
    const report = buildRecommendations(analyses, cut, defaults, undefined, 'demo');

    for (const cat of CATS) {
      const N = FORWARD[cat];
      if (i + N > len - 1) continue; // không đủ dữ liệu tương lai
      const picks = report[cat];
      for (const p of picks) {
        const base = fullCandles[p.symbol][i].close;
        const fut = fullCandles[p.symbol][i + N].close;
        if (!(base > 0) || !(fut > 0)) continue;
        const ret = fut / base - 1;
        // Khôi phục mức đạt chuẩn hoá v của từng factor từ thanh điểm đã lưu:
        // points = w*v*100, max = w*100  ⇒  v = points/max.
        const v = p.factors.map(f => (f.max > 0 ? Math.max(0, Math.min(1, f.points / f.max)) : 0));
        samples.push({ cat, symbol: p.symbol, win: i, score: p.score, v, ret });
      }
    }
    done++;
    if (done % 5 === 0 || done === windows.length) console.log(`   ... ${done}/${windows.length} cửa sổ`);
  }

  // Phục hồi cấu hình gốc.
  cfg.perGroupLimit = orig.perGroupLimit; cfg.minScore = orig.minScore; cfg.minAvgValue = orig.minAvgValue;

  // -------------------------------------------------------------------------
  // 2) Chỉ số chất lượng + tối ưu trọng số theo từng nhóm
  // -------------------------------------------------------------------------
  console.log(`[3/4] Tính chỉ số & tối ưu trọng số (${RANDOM_TRIES} lượt/nhóm)...`);

  const scoreFrom = (w: WeightSet, ks: string[], v: number[]) =>
    ks.reduce((s, k, idx) => s + w[k] * (v[idx] ?? 0) * 100, 0);

  const winFlag = (cat: Cat, ret: number) => ret > WIN_THRESHOLD[cat];

  function metricsFor(cat: Cat, ss: Sample[], scoreOf: (s: Sample) => number) {
    const scores = ss.map(scoreOf), rets = ss.map(s => s.ret);
    const rho = spearman(scores, rets);
    // Top-N theo điểm (gộp toàn bộ cửa sổ) → win rate & avg return.
    const ranked = ss.map((s, idx) => ({ s, sc: scores[idx] })).sort((a, b) => b.sc - a.sc);
    const topN = ranked.slice(0, Math.min(TOP_N * 6, ranked.length)); // ~top mỗi nhóm trên toàn bộ pool
    const winsAll = ss.filter(s => winFlag(cat, s.ret)).length;
    const winRateAll = ss.length ? winsAll / ss.length : 0;
    const winRateTop = topN.length ? topN.filter(x => winFlag(cat, x.s.ret)).length / topN.length : 0;
    const avgRetAll = mean(rets);
    const avgRetTop = mean(topN.map(x => x.s.ret));
    return { rho, winRateAll, winRateTop, avgRetAll, avgRetTop, n: ss.length };
  }

  const results: any = { meta: {}, groups: {} };

  for (const cat of CATS) {
    const ss = samples.filter(s => s.cat === cat);
    const ks = keys[cat];
    const nf = ks.length;

    // Tương quan từng factor với forward return (giải thích tăng/giảm trọng số).
    const factorRho = ks.map((k, idx) => {
      const fv = ss.map(s => s.v[idx]);
      return { factor: k, rho: spearman(fv, ss.map(s => s.ret)) };
    });

    // Baseline (trọng số gốc).
    const baseScoreOf = (s: Sample) => scoreFrom(WEIGHTS[cat], ks, s.v);
    const base = metricsFor(cat, ss, baseScoreOf);

    // Random search: tối đa hoá Spearman(score, forward return).
    let best = { w: WEIGHTS[cat], rho: base.rho };
    for (let t = 0; t < RANDOM_TRIES; t++) {
      const w = sampleWeights(ks);
      const rho = spearman(ss.map(s => scoreFrom(w, ks, s.v)), ss.map(s => s.ret));
      if (rho > best.rho) best = { w, rho };
    }
    // Làm tròn 2 chữ số & chuẩn hoá lại tổng = 1.00 chính xác.
    const rounded = roundWeights(best.w, ks);
    const optScoreOf = (s: Sample) => scoreFrom(rounded, ks, s.v);
    const opt = metricsFor(cat, ss, optScoreOf);

    const relImprove = base.rho !== 0 ? (opt.rho - base.rho) / Math.abs(base.rho) : (opt.rho > 0 ? 1 : 0);
    const adopt = relImprove >= IMPROVE_REL && opt.rho > base.rho;

    results.groups[cat] = {
      label: CAT_VI[cat], forwardBars: FORWARD[cat], winThreshold: WIN_THRESHOLD[cat], samples: ss.length,
      factorRho, baseline: { weights: WEIGHTS[cat], ...base },
      optimized: { weights: rounded, ...opt },
      relImprove, adopt,
    };
    console.log(`   ${CAT_VI[cat]}: n=${ss.length} · Spearman gốc=${base.rho.toFixed(3)} → tối ưu=${opt.rho.toFixed(3)} (cải thiện tương đối ${(relImprove * 100).toFixed(1)}%) · ${adopt ? 'ĐỀ XUẤT ĐỔI' : 'giữ nguyên'}`);
  }

  results.meta = {
    generatedAt: new Date().toISOString(),
    dataSource: 'demoFeeds (dữ liệu tổng hợp, không phải thị trường thật)',
    symbols, nSymbols: symbols.length, bars: BARS, windows: windows.length,
    windowRange: [iStart, iEnd], step: STEP, forward: FORWARD, winThreshold: WIN_THRESHOLD,
    randomTries: RANDOM_TRIES, minWeight: MIN_WEIGHT, improveRelThreshold: IMPROVE_REL, seed: SEED,
    totalSamples: samples.length, elapsedSec: Math.round((Date.now() - t0) / 1000),
  };

  // -------------------------------------------------------------------------
  // 3) Ghi kết quả
  // -------------------------------------------------------------------------
  console.log('[4/4] Ghi báo cáo...');
  mkdirSync('docs', { recursive: true });
  writeFileSync('docs/backtest-weights-report.json', JSON.stringify(results, null, 2), 'utf8');
  const md = renderMarkdown(results);
  writeFileSync('/home/ubuntu/backtest-weights-report.md', md, 'utf8');
  writeFileSync('docs/backtest-weights-report.md', md, 'utf8');
  console.log('Đã ghi: docs/backtest-weights-report.json, docs/backtest-weights-report.md, /home/ubuntu/backtest-weights-report.md');
  console.log(`Xong sau ${results.meta.elapsedSec}s.`);
  return results;
}

function roundWeights(w: WeightSet, ks: string[]): WeightSet {
  let r = ks.map(k => Math.round(w[k] * 100) / 100);
  // Hiệu chỉnh sai số làm tròn vào factor lớn nhất để tổng = 1.00.
  const sum = r.reduce((a, b) => a + b, 0);
  const diff = Math.round((1 - sum) * 100) / 100;
  if (diff !== 0) { const mi = r.indexOf(Math.max(...r)); r[mi] = Math.round((r[mi] + diff) * 100) / 100; }
  const out: WeightSet = {}; ks.forEach((k, i) => { out[k] = r[i]; }); return out;
}

// --- Kết xuất Markdown (tiếng Việt) ---------------------------------------
function pct(x: number, d = 1) { return (x * 100).toFixed(d) + '%'; }
function renderMarkdown(r: any): string {
  const m = r.meta;
  const L: string[] = [];
  L.push('# Báo cáo backtest tối ưu trọng số — Khuyến nghị tổng hợp');
  L.push('');
  L.push(`*Tạo lúc: ${m.generatedAt} · Thời gian chạy: ${m.elapsedSec}s*`);
  L.push('');
  L.push('> ⚠️ **Cảnh báo dữ liệu:** backtest này dùng **dữ liệu tổng hợp (demoFeeds)** — chuỗi giá mô phỏng dạng sóng, **KHÔNG phải dữ liệu thị trường thật**. Kết quả chỉ dùng để kiểm tra **tính nhất quán** của mô hình trọng số (mã điểm cao có thực sự xếp hạng tốt theo lợi nhuận tương lai trong chính tập dữ liệu này không), **không phải bằng chứng hiệu quả giao dịch thật**.');
  L.push('');
  L.push('## 1. Thiết lập backtest');
  L.push('');
  L.push(`- **Số mã:** ${m.nSymbols} (lấy từ \`FULL_WATCHLIST\`): ${m.symbols.join(', ')}`);
  L.push(`- **Số nến/mã:** ${m.bars}`);
  L.push(`- **Walk-forward:** ${m.windows} cửa sổ, nến ${m.windowRange[0]}→${m.windowRange[1]}, bước ${m.step} nến (cắt dữ liệu tại mỗi điểm, loại hẳn nến tương lai để chống look-ahead).`);
  L.push(`- **Khung giữ (forward):** T+ = ${m.forward.tplus} nến · Hold = ${m.forward.hold} nến · Vùng mua gom = ${m.forward.accumulate} nến.`);
  L.push(`- **Định nghĩa thắng:** T+ & Vùng mua gom: return > 0 · Hold: return > 2%.`);
  L.push(`- **Tối ưu:** random search ${m.randomTries} bộ trọng số/nhóm (Dirichlet, mỗi factor ≥ ${m.minWeight}, tổng = 1), mục tiêu **tối đa hoá Spearman(điểm, lợi nhuận tương lai)**. Seed = ${m.seed} (tái lập được).`);
  L.push(`- **Tổng số mẫu picks thu được:** ${m.totalSamples}.`);
  L.push(`- **Ngưỡng áp dụng:** chỉ đổi trọng số khi Spearman cải thiện **≥ ${pct(m.improveRelThreshold, 0)}** tương đối.`);
  L.push('');
  L.push('## 2. Kết quả tổng hợp (trước → sau tối ưu)');
  L.push('');
  L.push('| Nhóm | Số mẫu | Spearman gốc | Spearman tối ưu | Cải thiện tương đối | Win rate gốc | Win rate tối ưu | Avg return Top | Quyết định |');
  L.push('|------|-------:|-------------:|----------------:|--------------------:|-------------:|----------------:|---------------:|-----------|');
  for (const cat of CATS) {
    const g = r.groups[cat];
    L.push(`| ${g.label} | ${g.samples} | ${g.baseline.rho.toFixed(3)} | ${g.optimized.rho.toFixed(3)} | ${pct(g.relImprove)} | ${pct(g.baseline.winRateAll)} | ${pct(g.optimized.winRateAll)} | ${pct(g.optimized.avgRetTop)} | ${g.adopt ? '**Đổi trọng số**' : 'Giữ nguyên'} |`);
  }
  L.push('');
  L.push('*Win rate ở đây tính trên toàn bộ pool mẫu (không phụ thuộc trọng số — vì cùng tập mã); cột quan trọng để so sánh chất lượng xếp hạng là **Spearman** và **Avg return Top**.*');
  L.push('');
  L.push('## 3. Chi tiết từng nhóm');
  for (const cat of CATS) {
    const g = r.groups[cat];
    L.push('');
    L.push(`### ${g.label} (giữ ${g.forwardBars} nến)`);
    L.push('');
    L.push(`- Spearman(điểm, lợi nhuận): **${g.baseline.rho.toFixed(3)} → ${g.optimized.rho.toFixed(3)}** (${pct(g.relImprove)} tương đối).`);
    L.push(`- Win rate Top (${TOP_N}×6 mã điểm cao nhất): ${pct(g.baseline.winRateTop)} → ${pct(g.optimized.winRateTop)}.`);
    L.push(`- Avg return — toàn bộ: ${pct(g.optimized.avgRetAll)} · nhóm Top: **${pct(g.optimized.avgRetTop)}**.`);
    L.push('');
    L.push('**Trọng số gốc vs tối ưu & tương quan từng factor:**');
    L.push('');
    L.push('| Factor | Trọng số gốc | Trọng số tối ưu | Spearman(factor, return) | Nhận xét |');
    L.push('|--------|-------------:|----------------:|-------------------------:|----------|');
    const ks = Object.keys(g.baseline.weights);
    for (const k of ks) {
      const fr = g.factorRho.find((x: any) => x.factor === k)?.rho ?? 0;
      const wb = g.baseline.weights[k], wo = g.optimized.weights[k];
      const note = fr >= 0.15 ? 'Tương quan dương rõ — xứng đáng trọng số cao' :
        fr <= -0.15 ? 'Tương quan âm — nên giảm ảnh hưởng' :
          Math.abs(fr) < 0.05 ? 'Gần như không tương quan trong tập này' : 'Tương quan yếu';
      const arrow = wo > wb + 0.001 ? ' ↑' : wo < wb - 0.001 ? ' ↓' : ' =';
      L.push(`| \`${k}\` | ${wb.toFixed(2)} | ${wo.toFixed(2)}${arrow} | ${fr.toFixed(3)} | ${note} |`);
    }
    L.push('');
    L.push(`**Quyết định:** ${g.adopt ? '✅ **Áp dụng trọng số tối ưu** (cải thiện vượt ngưỡng).' : '⏸️ **Giữ trọng số gốc** — cải thiện dưới ngưỡng ' + pct(m.improveRelThreshold, 0) + ' tương đối, trọng số hiện tại đã hợp lý.'}`);
  }
  L.push('');
  L.push('## 4. Giải thích & khuyến nghị tinh chỉnh khi có dữ liệu thật');
  L.push('');
  L.push('- **Vì sao một số factor quan trọng hơn:** factor có Spearman dương cao với lợi nhuận tương lai nghĩa là, trong tập dữ liệu, mã được factor đó chấm điểm cao thường tăng giá sau đó → nên giữ/nâng trọng số. Factor tương quan ~0 hoặc âm đóng góp ít (hoặc nhiễu) cho việc xếp hạng.');
  L.push('- **Hạn chế dữ liệu tổng hợp:** chuỗi demo có cấu trúc sóng mượt, nên các factor bắt xu hướng/động lượng dễ tương quan cao một cách "nhân tạo". Con số tuyệt đối (Spearman, win rate) **không** chuyển trực tiếp sang thị trường thật.');
  L.push('- **Khi có dữ liệu thật:** nên (1) thay `demoFeeds` bằng feed lịch sử thật (nguồn VNDirect/VPS) cho ≥ 100 mã, nhiều năm; (2) tách **train/validation theo thời gian** (tối ưu trên nửa đầu, kiểm tra trên nửa sau) để tránh overfit; (3) thêm chi phí giao dịch vào forward return; (4) kiểm định ổn định của trọng số qua nhiều giai đoạn thị trường (bull/bear/sideways) trước khi chốt.');
  L.push('- **Cách tái chạy:** `node --import tsx scripts/backtest-recommend-weights.ts`. Điều chỉnh tham số ở đầu file (số mã, cửa sổ, số lượt random, ngưỡng áp dụng).');
  L.push('');
  return L.join('\n');
}

run();
