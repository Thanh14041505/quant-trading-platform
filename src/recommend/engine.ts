// ===========================================================================
// ENGINE "KHUYẾN NGHỊ TỔNG HỢP"
// Tái sử dụng các engine sẵn có (focus.ts, strength, accumulation, ticket,
// market-map) để trả lời: dòng tiền vào đâu · mua T+ mã nào · hold mã nào ·
// vùng mua gom · chiến thuật nào hợp mã nào. Không tính lại chỉ báo gốc.
// ===========================================================================
import type { Analysis, Feed, Settings } from '../model';
import { buildFocusReport } from '../focus';
import type { FocusRead } from '../focus';
import { buildMarketMap } from '../market-map/engine.mjs';
import { formations, impulse } from '../structure/engine.mjs';
import { confirmedPivots } from '../quant/pivots';
import { closedChartFrame } from '../quant/chart-structure';
import {
  TPLUS_WEIGHTS, HOLD_WEIGHTS, ACCUMULATE_WEIGHTS, REVERSAL_WEIGHTS, RECOMMEND_CONFIG, confidenceLabel,
} from './config';
import type { WeightSet } from './config';

export type Category = 'tplus' | 'hold' | 'accumulate' | 'reversal';

export interface Factor { label: string; points: number; max: number; detail: string }
export interface Pick {
  symbol: string;
  category: Category;
  score: number;             // 0–100
  confidence: string;        // Cao / Khá / Trung bình / Thấp
  timeframe: string;         // khung thời gian phù hợp
  factors: Factor[];         // phân rã điểm theo yếu tố (thanh điểm)
  reasons: string[];         // lý do ủng hộ (tiếng Việt)
  risks: string[];           // rủi ro / lưu ý
  buyZone: [number, number] | null;  // vùng mua gợi ý (VNĐ)
  stop: number | null;       // mốc vô hiệu
  targets: number[];         // mục tiêu
  rr: number | null;         // R:R ròng (nếu có ticket)
  price: number;
  strategy: string;          // chiến thuật phù hợp nhất
  thesis: string;            // luận điểm ngắn (chiến thuật + mẫu hình + vị thế + động lượng)
}
export interface SectorFlow {
  name: string; rs: number | null; momentum: number | null; flow: number | null;
  breadth: number | null; rotationState: string | null; flowState: string | null;
  accumulation: number; leaders: string[]; rank: number | null; inflow: boolean; note: string;
}
export interface RecommendReport {
  asOf: string;
  regime: string;
  summary: {
    headline: string;        // "Hôm nay nên làm gì"
    marketText: string;
    exposure: string;        // gợi ý tỷ trọng
    topSectors: string[];
    topTplus: string[];
    topHold: string[];
    topAccumulate: string[];
    topReversal: string[];
    strongBear: boolean;
  };
  sectorFlow: SectorFlow[];
  tplus: Pick[];
  hold: Pick[];
  accumulate: Pick[];
  reversal: Pick[];
  byStrategy: { strategy: string; picks: Pick[] }[];
  excluded: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const norm = (v: number | null | undefined, lo: number, hi: number) =>
  v == null || !Number.isFinite(v) ? 0 : clamp01((v - lo) / (hi - lo));
const round = (v: number) => Math.round(v);

// Điểm từ một nhóm yếu tố đã chuẩn hoá về 0–1, dùng trọng số trong config.
function scoreGroup(weights: WeightSet, factors: Record<string, { v: number; label: string; detail: string }>): { score: number; bars: Factor[] } {
  const bars: Factor[] = [];
  let total = 0;
  for (const key of Object.keys(weights)) {
    const w = weights[key];
    const f = factors[key] ?? { v: 0, label: key, detail: '—' };
    const pts = w * clamp01(f.v) * 100;
    total += pts;
    bars.push({ label: f.label, points: Math.round(pts * 10) / 10, max: Math.round(w * 100 * 10) / 10, detail: f.detail });
  }
  return { score: round(total), bars };
}

const avgValue20 = (a: Analysis) => {
  const c = a.feed.candles;
  return c.length >= 20 ? c.slice(-20).reduce((s, b) => s + b.close * b.volume, 0) / 20 : 0;
};
const groupPct = (a: Analysis, id: string) => {
  const g = a.strength?.groups?.find(x => x.id === id);
  return g && g.max > 0 ? g.points / g.max : 0;
};
const rsRead = (a: Analysis, period: number) => a.strength?.relative?.find(r => r.period === period)?.relative ?? null;

// Mốc hỗ trợ gần nhất dưới giá hiện tại (đáy nền / Fib / MA200 / swing).
function nearestSupport(a: Analysis): { level: number; label: string } | null {
  const price = a.row.price;
  const cands: { level: number; label: string }[] = [];
  const acc = a.accumulation;
  if (acc?.floor) cands.push({ level: acc.floor, label: 'đáy nền tích lũy' });
  if (acc?.fib618) cands.push({ level: acc.fib618, label: 'Fib 0.618' });
  if (acc?.swingLow) cands.push({ level: acc.swingLow, label: 'swing low' });
  const ma200 = a.technical?.bands?.D?.ma200, ma50 = a.technical?.bands?.D?.ma50;
  if (ma200) cands.push({ level: ma200, label: 'MA200' });
  if (ma50) cands.push({ level: ma50, label: 'MA50' });
  if (a.shortBase?.floor) cands.push({ level: a.shortBase.floor, label: 'đáy nền ngắn' });
  const below = cands.filter(c => c.level > 0 && c.level <= price * 1.001);
  if (!below.length) return null;
  return below.sort((x, y) => y.level - x.level)[0]; // gần giá nhất từ dưới lên
}

// Vùng tiền (VNĐ) chia cho hiển thị — engine giữ nguyên đơn vị VNĐ.
function num(v: number | null | undefined): number | null { return v != null && Number.isFinite(v) ? v : null; }

// --------------------------------------------------------------------------
// ĐỌC CẤU TRÚC / MẪU HÌNH (structure engine) cho mỗi mã — dùng cho factor
// `pattern` (T+ khung D, Hold khung W) và nhóm Đảo chiều từ đáy.
// --------------------------------------------------------------------------
interface PatternRead { name: string; sign: string; state: string; level: number; target: number | null; stop: number | null }
interface StructRead {
  dScore: number; wScore: number;
  topBull: PatternRead | null; topBullW: PatternRead | null;
  impulseUp: number; impulseDown: number;
}

// Mẫu hình cho một khung thời gian (D/W/M) từ nến đã đóng + pivot xác nhận.
function framePatterns(candles: any[], frame: 'D' | 'W' | 'M', clock: number): PatternRead[] {
  try {
    const { bars } = closedChartFrame(candles as any, frame, clock);
    const b = bars.slice(-510);
    if (b.length < 12) return [];
    const pivots = confirmedPivots(b.slice(0, -1) as any);
    return (formations(b, pivots) || []) as PatternRead[];
  } catch { return []; }
}

// Điểm mẫu hình 0–1: chọn mẫu hình TĂNG mạnh nhất (vừa xác nhận 1.0 / đang tạo 0.6);
// nếu mẫu hình giảm nhiều hơn mẫu hình tăng thì giảm một nửa điểm.
function patternScore(patterns: PatternRead[]): { score: number; top: PatternRead | null } {
  let bull = 0, bear = 0, best = 0; let top: PatternRead | null = null;
  for (const p of patterns) {
    if (p.sign === 'tăng') {
      bull++;
      const s = p.state === 'Vừa xác nhận' ? 1 : 0.6;
      if (s > best) { best = s; top = p; }
    } else bear++;
  }
  return { score: bear > bull ? best * 0.5 : best, top };
}

function structureFor(a: Analysis): StructRead {
  const candles = a.feed.candles, clock = a.feed.fetchedAt;
  const d = patternScore(framePatterns(candles, 'D', clock));
  const w = patternScore(framePatterns(candles, 'W', clock));
  let up = 0, down = 0;
  try { const im = impulse(candles.slice(-60)); up = im.up; down = im.down; } catch { /* dữ liệu ngắn */ }
  return { dScore: d.score, wScore: w.score, topBull: d.top, topBullW: w.top, impulseUp: up, impulseDown: down };
}

const EMPTY_STRUCT: StructRead = { dScore: 0, wScore: 0, topBull: null, topBullW: null, impulseUp: 0, impulseDown: 0 };

// Luận điểm ngắn (tiếng Việt) = chiến thuật + mẫu hình + vị thế nền + động lượng.
function thesisFor(a: Analysis, cat: Category, strategy: string, st: StructRead): string {
  const parts: string[] = [strategy];
  const top = cat === 'hold' ? st.topBullW : st.topBull;
  if (top) parts.push(`mẫu hình ${top.name.split('·')[0].trim()} (${top.state})`);
  const acc = a.accumulation, b = a.technical?.bands?.D;
  if (cat === 'reversal') {
    if (b?.ma200 && a.row.price < b.ma200) parts.push('giá dưới MA200 (vùng thấp)');
    if (st.impulseUp >= 2) parts.push('động lượng hồi sớm');
  } else {
    if (acc?.extended) parts.push('giá đã giãn khỏi nền');
    else if (acc?.state === 'BASE') parts.push('đang giữ nền tích lũy');
    if (st.impulseUp >= 2) parts.push('động lượng hồi sớm');
    else if (st.impulseDown >= 2) parts.push('động lượng suy yếu');
  }
  return parts.join(' · ') + '.';
}

// Phạt khi giá giãn xa khỏi MA50/đáy nền (giảm thiên lệch chọn mã đã chạy xa).
function extensionPenalty(a: Analysis): number {
  const b = a.technical?.bands?.D, price = a.row.price;
  const ref = num(b?.ma50) ?? num(a.accumulation?.floor);
  if (!ref || ref <= 0) return 0;
  const ext = price / ref - 1;
  return ext > 0.15 ? Math.min(8, (ext - 0.15) * 40) : 0;
}

// --------------------------------------------------------------------------
// Gán chiến thuật phù hợp nhất dựa trên đặc điểm hiện tại của mã.
// --------------------------------------------------------------------------
function strategyFor(a: Analysis, cat: Category): string {
  const acc = a.accumulation?.state, d = a.decision, setup = a.setup;
  if (cat === 'accumulate' || acc === 'BASE') return 'Mua gom vùng nền (Wyckoff/VCP)';
  if (setup === 'MAJOR_REVERSAL' || setup === 'DOWNTREND_RELIEF_RALLY') return 'Bắt đáy đảo chiều (có xác nhận)';
  if (setup === 'UPTREND_BREAKOUT_CONTINUATION' || d === 'WAIT_BREAKOUT') return 'Mua breakout khỏi nền';
  if (d === 'WAIT_PRICE' || d === 'PROBE') return 'Mua pullback / retest';
  if (cat === 'hold') return 'Theo xu hướng / nắm giữ (trend following)';
  if (a.methodFit?.name) return a.methodFit.name;
  return 'Theo xu hướng / nắm giữ';
}

// --------------------------------------------------------------------------
// Dựng một Pick cho từng nhóm.
// --------------------------------------------------------------------------
function buildTplus(a: Analysis, focus: FocusRead | undefined, st: StructRead): Pick {
  const b = a.technical?.bands?.D;
  const factors = {
    focus: { v: (focus?.score ?? 0) / 100, label: 'Điểm ưu tiên T+', detail: focus ? `Engine focus ${focus.score}/100 (MA/BB/DG/SMC/thực thi)` : 'Chưa có điểm focus' },
    strength: { v: (a.strength?.score ?? 0) / 100, label: 'Sức mạnh kỹ thuật', detail: `STRENGTH-1 ${a.strength?.score ?? '—'}/100` },
    execution: { v: a.decision === 'BUY_NOW' ? 1 : a.decision === 'PROBE' ? 0.7 : ['WAIT_PRICE', 'WAIT_BREAKOUT', 'WAIT_CONFIRMATION'].includes(a.decision) ? 0.4 : 0, label: 'Sẵn sàng vào lệnh', detail: `Trạng thái engine: ${a.decision}` },
    flow: { v: a.cmf != null && a.cmf >= 0 ? norm(a.cmf, 0, 0.2) + 0.3 : 0, label: 'Dòng tiền CMF', detail: a.cmf != null ? `CMF20 = ${a.cmf.toFixed(3)}` : 'Thiếu CMF' },
    rs20: { v: norm(rsRead(a, 20), 0, 10), label: 'RS20 so VNINDEX', detail: rsRead(a, 20) != null ? `RS20 = ${rsRead(a, 20)!.toFixed(1)}%` : 'Thiếu RS20' },
    pattern: { v: st.dScore, label: 'Mẫu hình khung D', detail: st.topBull ? `${st.topBull.name} · ${st.topBull.state}` : 'Chưa có mẫu hình tăng' },
  };
  const g = scoreGroup(TPLUS_WEIGHTS, factors);
  const bars = g.bars;
  const score = Math.max(0, g.score - extensionPenalty(a));
  const reasons: string[] = [], risks: string[] = [];
  if (focus?.buyText) reasons.push(focus.buyText);
  if (b?.maBase) reasons.push('MA9 bám nền, cấu trúc ngắn hạn ổn định.');
  if (a.cmf != null && a.cmf >= 0) reasons.push('Dòng tiền CMF không âm, bên mua còn hiện diện.');
  if (rsRead(a, 20) != null && rsRead(a, 20)! > 0) reasons.push(`Mạnh hơn VNINDEX 20 phiên (RS20 +${rsRead(a, 20)!.toFixed(1)}%).`);
  if (b?.maLoss) risks.push('Đã có phiên đóng dưới MA9 — ưu tiên chờ lấy lại.');
  if (a.technical?.strongResistance) risks.push(`Sát kháng cự ${a.technical.strongResistance.label}: dễ bị chặn.`);
  if (focus?.exclusions?.length) risks.push(focus.exclusions[0]);
  const t = a.ticket;
  return {
    symbol: a.row.symbol, category: 'tplus', score, confidence: confidenceLabel(score), timeframe: 'Ngắn hạn · vài phiên → ~2 tuần',
    factors: bars, reasons: reasons.slice(0, 4), risks: risks.slice(0, 3),
    buyZone: t ? [t.low, Math.min(t.high, t.maxBuyPrice)] : null,
    stop: num(t?.sl), targets: [num(t?.tp1), num(t?.tp2)].filter((x): x is number => x != null),
    rr: num(t?.netRR), price: a.row.price, strategy: strategyFor(a, 'tplus'),
    thesis: thesisFor(a, 'tplus', strategyFor(a, 'tplus'), st),
  };
}

function buildHold(a: Analysis, st: StructRead): Pick {
  const b = a.technical?.bands?.D, price = a.row.price;
  const trendOk = [price > (b?.ma50 ?? Infinity), price > (b?.ma200 ?? Infinity), (b?.ma50 ?? 0) > (b?.ma200 ?? Infinity), b?.maSlopeUp].filter(Boolean).length;
  const factors = {
    trend: { v: Math.max(groupPct(a, 'TREND'), trendOk / 4), label: 'Trend template', detail: `${trendOk}/4 điều kiện (giá>MA50>MA200, MA dốc lên)` },
    rs: { v: groupPct(a, 'RELATIVE'), label: 'Sức mạnh tương đối', detail: `RS20 ${rsRead(a, 20)?.toFixed(1) ?? '—'}% · RS60 ${rsRead(a, 60)?.toFixed(1) ?? '—'}%` },
    strength: { v: (a.strength?.score ?? 0) / 100, label: 'Sức mạnh tổng', detail: `STRENGTH-1 ${a.strength?.score ?? '—'}/100` },
    flow: { v: (a.cmf != null && a.cmf >= 0 ? 0.6 : 0) + (a.accumulation?.state === 'BASE' || a.accumulation?.state === 'RECENT_BREAKOUT' ? 0.4 : 0), label: 'Dòng tiền & nền', detail: `CMF ${a.cmf?.toFixed(3) ?? '—'} · nền ${a.accumulation?.state ?? '—'}` },
    base: { v: a.accumulation?.state === 'BASE' ? 1 : a.accumulation?.state === 'RECENT_BREAKOUT' ? 0.7 : 0.3, label: 'Chất lượng nền', detail: a.accumulation?.reason?.split('·')[0] ?? '—' },
    pattern: { v: st.wScore, label: 'Mẫu hình khung W/M', detail: st.topBullW ? `${st.topBullW.name} · ${st.topBullW.state}` : 'Chưa có mẫu hình tăng' },
  };
  const g = scoreGroup(HOLD_WEIGHTS, factors);
  const bars = g.bars;
  const score = Math.max(0, g.score - extensionPenalty(a));
  const reasons: string[] = [], risks: string[] = [];
  if (trendOk >= 3) reasons.push('Đạt trend template: giá trên MA50/MA200, đường trung bình hướng lên.');
  if (groupPct(a, 'RELATIVE') >= 0.5) reasons.push('Dẫn dắt theo sức mạnh tương đối dài hạn so VNINDEX.');
  if (a.accumulation?.state === 'BASE') reasons.push('Đang xây nền giá tốt, chưa giãn xa.');
  if (price < (b?.ma200 ?? 0)) risks.push('Giá dưới MA200 — xu hướng dài hạn chưa xác nhận.');
  if (a.row.regime === 'BEAR' || a.row.regime === 'STRONG_BEAR') risks.push('Thị trường chung yếu — giải ngân từng phần, kỷ luật.');
  if (!risks.length) risks.push('Theo dõi MA50/MA200; thủng nền dài hạn thì hạ tỷ trọng.');
  const stop = num(b?.ma200) ?? num(a.accumulation?.floor);
  const zoneLo = num(b?.ma50) ?? num(a.accumulation?.fib618), zoneHi = num(b?.ma20) ?? price;
  return {
    symbol: a.row.symbol, category: 'hold', score, confidence: confidenceLabel(score), timeframe: 'Dài hạn · vài tháng trở lên',
    factors: bars, reasons: reasons.slice(0, 4), risks: risks.slice(0, 3),
    buyZone: zoneLo != null && zoneHi != null ? [Math.min(zoneLo, zoneHi), Math.max(zoneLo, zoneHi)] : null,
    stop, targets: [], rr: null, price, strategy: strategyFor(a, 'hold'),
    thesis: thesisFor(a, 'hold', strategyFor(a, 'hold'), st),
  };
}

function buildAccumulate(a: Analysis, st: StructRead): Pick {
  const b = a.technical?.bands?.D, price = a.row.price, acc = a.accumulation;
  const sup = nearestSupport(a);
  const distPct = sup ? Math.abs(price / sup.level - 1) * 100 : 99;
  const factors = {
    base: { v: acc?.state === 'BASE' ? 1 : acc?.state === 'RECENT_BREAKOUT' ? 0.4 : a.shortBase?.state === 'PREPARE' ? 0.7 : 0, label: 'Trạng thái nền', detail: `Nền ${acc?.state ?? '—'}${a.shortBase?.state === 'PREPARE' ? ' · nền ngắn đang giữ' : ''}` },
    nearSupport: { v: norm(RECOMMEND_CONFIG.nearSupportPct - distPct, 0, RECOMMEND_CONFIG.nearSupportPct), label: 'Sát hỗ trợ', detail: sup ? `Cách ${sup.label} ${distPct.toFixed(1)}%` : 'Chưa gần hỗ trợ xác định' },
    dryUp: { v: a.rvol != null ? norm(RECOMMEND_CONFIG.dryUpRvol * 1.5 - a.rvol, 0, RECOMMEND_CONFIG.dryUpRvol * 1.5) : 0.3, label: 'Khô cung (RVOL thấp)', detail: a.rvol != null ? `RVOL = ${a.rvol.toFixed(2)}` : 'Thiếu RVOL' },
    structure: { v: acc?.state !== 'BROKEN' && !b?.maLoss ? 1 : acc?.state === 'BROKEN' ? 0 : 0.5, label: 'Cấu trúc chưa gãy', detail: acc?.state === 'BROKEN' ? 'Nền đã mất' : b?.maLoss ? 'Mất MA9' : 'Giữ cấu trúc' },
    flow: { v: a.cmf != null && a.cmf >= 0 ? 1 : a.cmf != null ? 0.2 : 0.3, label: 'Dòng tiền không xấu', detail: a.cmf != null ? `CMF20 = ${a.cmf.toFixed(3)}` : 'Thiếu CMF' },
  };
  const { score, bars } = scoreGroup(ACCUMULATE_WEIGHTS, factors);
  const reasons: string[] = [], risks: string[] = [];
  if (acc?.state === 'BASE') reasons.push(`Đang giữ nền ${acc.days} phiên, khô cung — vùng gom dần hợp lý.`);
  if (sup && distPct <= RECOMMEND_CONFIG.nearSupportPct) reasons.push(`Giá về sát ${sup.label}, biên rủi ro rõ ràng.`);
  if (a.rvol != null && a.rvol <= RECOMMEND_CONFIG.dryUpRvol) reasons.push(`Khối lượng cạn (RVOL ${a.rvol.toFixed(2)}): áp lực bán yếu.`);
  if (a.shortBase?.state === 'PREPARE') reasons.push('Nền ngắn đang hình thành, chờ cầu vào.');
  if (acc?.extended) risks.push('Giá đã giãn khỏi nền — không coi là vùng gom tốt nữa.');
  if (a.cmf != null && a.cmf < 0) risks.push('Dòng tiền CMF âm — gom từng phần, chờ cầu xác nhận.');
  risks.push('Mua gom từng phần; thủng đáy nền thì dừng và xem lại.');
  const floor = num(acc?.floor) ?? num(a.shortBase?.floor) ?? num(sup?.level);
  const top = num(acc?.fib618) ?? num(b?.ma20) ?? price;
  return {
    symbol: a.row.symbol, category: 'accumulate', score, confidence: confidenceLabel(score), timeframe: 'Trung–dài hạn · gom dần theo vùng',
    factors: bars, reasons: reasons.slice(0, 4), risks: risks.slice(0, 3),
    buyZone: floor != null && top != null ? [Math.min(floor, top), Math.max(floor, top)] : null,
    stop: floor != null ? floor * 0.97 : null,
    targets: [num(acc?.ceiling)].filter((x): x is number => x != null),
    rr: null, price, strategy: strategyFor(a, 'accumulate'),
    thesis: thesisFor(a, 'accumulate', strategyFor(a, 'accumulate'), st),
  };
}

// --------------------------------------------------------------------------
// Nhóm ĐẢO CHIỀU / HỒI KỸ THUẬT TỪ ĐÁY (v1.70).
// Mã ở vị thế giá thấp + lực giảm yếu dần + mẫu hình đảo chiều tăng.
// --------------------------------------------------------------------------
function buildReversal(a: Analysis, st: StructRead): Pick {
  const b = a.technical?.bands?.D, price = a.row.price, acc = a.accumulation;
  const c = a.feed.candles;
  const high120 = c.length ? c.slice(-120).reduce((m, x) => Math.max(m, x.high), 0) : price;
  const ddFromHigh = high120 > 0 ? 1 - price / high120 : 0;               // mức giảm từ đỉnh 120 phiên
  const belowMa200 = b?.ma200 ? price < b.ma200 : false;
  const nearBoxBottom = acc?.floor ? price <= acc.floor * 1.08 : false;
  const lowPosition = belowMa200 || ddFromHigh >= 0.15 || nearBoxBottom;

  const low10 = c.length ? c.slice(-10).reduce((m, x) => Math.min(m, x.low), Infinity) : price;
  const rvol = a.rvol;
  const sup = nearestSupport(a);
  const distPct = sup ? Math.abs(price / sup.level - 1) * 100 : 99;

  let position = (belowMa200 ? 0.4 : 0) + norm(ddFromHigh, 0.15, 0.5) + (nearBoxBottom ? 0.3 : 0);
  position = clamp01(position);
  const fading = clamp01((st.impulseUp >= 2 ? 0.6 : st.impulseUp >= 1 ? 0.35 : 0) + (rvol != null && rvol <= 1.1 ? 0.3 : 0) + (st.impulseDown === 0 ? 0.1 : 0));

  const factors = {
    position: { v: position, label: 'Vị thế giá thấp', detail: `${belowMa200 ? 'Dưới MA200 · ' : ''}giảm ${Math.round(ddFromHigh * 100)}% từ đỉnh 120 phiên${nearBoxBottom ? ' · sát đáy hộp' : ''}` },
    fading: { v: fading, label: 'Lực giảm yếu dần', detail: `Impulse hồi ${st.impulseUp}/4${rvol != null ? ` · RVOL ${rvol.toFixed(2)}` : ''}` },
    pattern: { v: st.dScore, label: 'Mẫu hình đảo chiều (D)', detail: st.topBull ? `${st.topBull.name} · ${st.topBull.state}` : 'Chưa có mẫu hình tăng' },
    flow: { v: norm(a.cmf, -0.15, 0.1), label: 'Dòng tiền cải thiện', detail: a.cmf != null ? `CMF20 = ${a.cmf.toFixed(3)}` : 'Thiếu CMF' },
    support: { v: norm(RECOMMEND_CONFIG.nearSupportPct - distPct, 0, RECOMMEND_CONFIG.nearSupportPct), label: 'Sát hỗ trợ', detail: sup ? `Cách ${sup.label} ${distPct.toFixed(1)}%` : 'Chưa gần hỗ trợ' },
  };
  const g = scoreGroup(REVERSAL_WEIGHTS, factors);
  // Không ở vị thế giá thấp thì không phải bắt đáy — chặn điểm để lọc minScore loại ra.
  const score = lowPosition ? g.score : Math.min(g.score, 20);

  const top = st.topBull;
  const buyLo = num(top?.stop) ?? (Number.isFinite(low10) ? low10 : null) ?? num(acc?.floor);
  const buyHi = top ? num(top.level) : (num(b?.ma20) ?? price);
  const buyZone: [number, number] | null = buyLo != null && buyHi != null ? [Math.min(buyLo, buyHi), Math.max(buyLo, buyHi)] : null;
  const stop = top?.stop != null ? top.stop * 0.98 : (Number.isFinite(low10) ? low10 * 0.97 : (acc?.floor ? acc.floor * 0.97 : null));
  const rawTargets: number[] = [];
  if (top?.target != null) rawTargets.push(top.target);
  if (b?.ma50 && b.ma50 > price) rawTargets.push(b.ma50);
  if (acc?.ceiling) rawTargets.push(acc.ceiling);
  const targets = [...new Set(rawTargets.filter(t => t > price))].sort((x, y) => x - y).slice(0, 2);
  const entry = buyZone ? (buyZone[0] + buyZone[1]) / 2 : price;
  const rr = stop != null && targets.length && entry > stop ? Math.round(((targets[0] - entry) / (entry - stop)) * 100) / 100 : null;

  const reasons: string[] = [], risks: string[] = [];
  if (belowMa200) reasons.push('Giá ở vùng thấp (dưới MA200) — còn dư địa hồi phục kỹ thuật.');
  if (ddFromHigh >= 0.2) reasons.push(`Đã chiết khấu ${Math.round(ddFromHigh * 100)}% từ đỉnh 120 phiên.`);
  if (st.topBull) reasons.push(`Xuất hiện mẫu hình ${st.topBull.name} (${st.topBull.state}).`);
  if (st.impulseUp >= 2) reasons.push('Động lượng (RSI/MFI/CMF/MACD) đang hồi sớm từ vùng thấp.');
  if (a.cmf != null && a.cmf > -0.05) reasons.push('Dòng tiền CMF cải thiện, áp lực bán giảm dần.');
  if (sup && distPct <= RECOMMEND_CONFIG.nearSupportPct) reasons.push(`Giá sát ${sup.label}, biên rủi ro rõ.`);
  risks.push('Bắt đáy khi xu hướng chính còn giảm — đây là ỨNG VIÊN, chưa phải tín hiệu mua đã xác nhận.');
  if (st.topBull?.state !== 'Vừa xác nhận') risks.push('Mẫu hình chưa xác nhận breakout — chờ phá vùng kèm khối lượng.');
  risks.push('Tuân thủ cắt lỗ, vào từng phần, không bình quân giá xuống vô kỷ luật.');

  const strategy = 'Bắt đáy đảo chiều (có xác nhận)';
  return {
    symbol: a.row.symbol, category: 'reversal', score, confidence: confidenceLabel(score), timeframe: 'Ngắn–trung hạn · hồi kỹ thuật từ đáy',
    factors: g.bars, reasons: reasons.slice(0, 4), risks: risks.slice(0, 3),
    buyZone, stop: num(stop), targets, rr, price, strategy,
    thesis: thesisFor(a, 'reversal', strategy, st),
  };
}

// --------------------------------------------------------------------------
// Lọc mã đủ điều kiện xét (thanh khoản + dữ liệu).
// --------------------------------------------------------------------------
function eligible(a: Analysis): string | null {
  if (a.row.status !== 'OK') return 'Mã lỗi/không đạt trạng thái OK.';
  if (!(a.row.price > 0)) return 'Giá không hợp lệ.';
  if (a.feed.candles.length < RECOMMEND_CONFIG.minCandles) return `Thiếu lịch sử (<${RECOMMEND_CONFIG.minCandles} nến).`;
  if (avgValue20(a) < RECOMMEND_CONFIG.minAvgValue) return `Thanh khoản thấp (<${Math.round(RECOMMEND_CONFIG.minAvgValue / 1e9)} tỷ/phiên).`;
  if (!a.hasBenchmark) return 'Thiếu benchmark VNINDEX để so sánh.';
  return null;
}

export function buildRecommendations(
  analyses: Analysis[], feeds: Record<string, Feed>, settings: Settings,
  industryMap?: Record<string, { id: string; name: string }>, mode: 'live' | 'demo' = 'live',
): RecommendReport {
  const benchmark = feeds.VNINDEX;
  const focus = buildFocusReport(analyses, benchmark, settings, { limit: 40 });
  const focusBySymbol = new Map(focus.reads.map(r => [r.symbol, r]));
  const regime = focus.regime;
  const strongBear = regime === 'STRONG_BEAR';

  const pool = analyses.filter(a => !eligible(a));
  const excluded = analyses.length - pool.length;

  // Đọc cấu trúc / mẫu hình một lần cho mỗi mã trong pool (dùng chung cho các nhóm).
  const structBySymbol = new Map<string, StructRead>();
  for (const a of pool) {
    try { structBySymbol.set(a.row.symbol, structureFor(a)); } catch { structBySymbol.set(a.row.symbol, EMPTY_STRUCT); }
  }
  const st = (a: Analysis) => structBySymbol.get(a.row.symbol) ?? EMPTY_STRUCT;

  const cfg = RECOMMEND_CONFIG;
  const tplus = pool.map(a => buildTplus(a, focusBySymbol.get(a.row.symbol), st(a)))
    .filter(p => p.score >= cfg.minScore.tplus).sort((x, y) => y.score - x.score).slice(0, cfg.perGroupLimit);
  const hold = pool.map(a => buildHold(a, st(a)))
    .filter(p => p.score >= cfg.minScore.hold).sort((x, y) => y.score - x.score).slice(0, cfg.perGroupLimit);
  const accumulate = pool.map(a => buildAccumulate(a, st(a)))
    .filter(p => p.score >= cfg.minScore.accumulate).sort((x, y) => y.score - x.score).slice(0, cfg.perGroupLimit);
  const reversal = pool.map(a => buildReversal(a, st(a)))
    .filter(p => p.score >= cfg.minScore.reversal).sort((x, y) => y.score - x.score).slice(0, cfg.perGroupLimit);

  // --- Dòng tiền ngành qua market-map ---
  let sectorFlow: SectorFlow[] = [];
  try {
    if (industryMap && Object.keys(industryMap).length) {
      const symbols = analyses.map(a => a.row.symbol);
      // buildMarketMap kỳ vọng industryMap[symbol] = {id,name,...}; truyền nguyên dạng.
      const map = buildMarketMap(feeds, symbols, industryMap as Record<string, { id: string; name: string }>, { horizon: 20, minMembers: 3, allowDemo: mode === 'demo' });
      sectorFlow = (map.sectors as any[]).filter(s => s.ready).map(s => {
        const inflow = (s.rotationState === 'LEADING' || s.rotationState === 'IMPROVING') && (s.flow ?? 0) >= 0;
        return {
          name: s.name, rs: s.rs ?? null, momentum: s.momentum ?? null, flow: s.flow ?? null,
          breadth: s.breadth?.[20]?.value ?? null, rotationState: s.rotationState ?? null, flowState: s.flowState ?? null,
          accumulation: s.accumulation ?? 0, leaders: s.leaders ?? [], rank: s.rank ?? null, inflow,
          note: inflow ? 'Dòng tiền & RS đang cải thiện — ưu tiên theo dõi leaders.' : (s.flow ?? 0) < 0 ? 'Dòng tiền rút ra — thận trọng.' : 'Trung tính.',
        };
      });
    }
  } catch { sectorFlow = []; }

  // --- Theo chiến thuật ---
  const byStratMap = new Map<string, Pick[]>();
  for (const p of [...tplus, ...hold, ...accumulate, ...reversal]) {
    const arr = byStratMap.get(p.strategy) ?? [];
    if (!arr.some(x => x.symbol === p.symbol)) arr.push(p);
    byStratMap.set(p.strategy, arr);
  }
  const byStrategy = [...byStratMap.entries()]
    .map(([strategy, picks]) => ({ strategy, picks: picks.sort((a, b) => b.score - a.score).slice(0, 8) }))
    .sort((a, b) => b.picks.length - a.picks.length);

  // --- Tóm tắt ---
  const topSectors = sectorFlow.filter(s => s.inflow).slice(0, 3).map(s => s.name);
  const exposure = strongBear
    ? 'Giữ tỷ trọng tiền mặt cao. Chỉ gom thăm dò ở vùng nền tốt, không lướt T+ khi thị trường giảm mạnh.'
    : regime === 'BEAR' ? 'Thận trọng: tỷ trọng thấp, ưu tiên nền tích lũy & hold có kỷ luật, hạn chế mua đuổi.'
    : regime === 'SIDEWAYS' ? 'Chọn lọc: giải ngân vừa phải vào nền/retest có xác nhận, tránh mua đuổi.'
    : regime === 'BULL' || regime === 'STRONG_BULL' ? 'Thuận lợi: có thể nâng tỷ trọng vào leaders, tuân thủ ngân sách rủi ro.'
    : 'Cân bằng: ưu tiên mã mạnh, điểm vào rõ ràng và quản trị rủi ro.';
  const headline = strongBear
    ? `Thị trường giảm mạnh — ưu tiên giữ tiền, chỉ gom dần ở vùng nền tốt và quản trị vị thế đang giữ.${reversal.length ? ' Có ' + reversal.length + ' ứng viên đảo chiều từ đáy (rủi ro cao, cần xác nhận).' : ''}`
    : `Bối cảnh ${regime.replaceAll('_', ' ')} — ${topSectors.length ? 'dòng tiền chú ý ngành ' + topSectors.join(', ') + '. ' : ''}${tplus.length ? 'Có ' + tplus.length + ' mã đáng chú ý cho T+, ' : ''}${hold.length ? hold.length + ' mã cho hold, ' : ''}${accumulate.length ? accumulate.length + ' mã ở vùng gom' : ''}${reversal.length ? ', ' + reversal.length + ' mã đảo chiều từ đáy' : ''}.`;

  return {
    asOf: benchmark?.sessionDate ?? analyses[0]?.feed.sessionDate ?? '—',
    regime,
    summary: {
      headline, marketText: focus.marketText, exposure, topSectors,
      topTplus: tplus.slice(0, 3).map(p => p.symbol),
      topHold: hold.slice(0, 3).map(p => p.symbol),
      topAccumulate: accumulate.slice(0, 3).map(p => p.symbol),
      topReversal: reversal.slice(0, 3).map(p => p.symbol),
      strongBear,
    },
    sectorFlow, tplus, hold, accumulate, reversal, byStrategy, excluded,
  };
}
