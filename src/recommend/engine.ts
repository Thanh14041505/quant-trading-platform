import type {HorizonRecord} from '../decision/horizons';
import type {ResearchPolicy} from '../decision/research-policy';
import {detectRegime} from '../quant/regime';
import {isLeader,applyExposure} from '../alpha/position-limit';
import type {ExposureRead} from '../alpha/exposure';
import {reversalConfirmations,reversalConfig} from '../alpha/reversal';
import {TURN_WEIGHTS} from './config';
import {stage2Read,tranches,type Tranche} from './hold-stage2';
import {closedWeekly} from '../money-flow/pack';
import {sectorConfig,sectorScore,type SectorRead} from './sector-grade';
import type {Universe} from '../alpha/universe';
import type {FlowRead} from '../money-flow/real-flow';
import {rsRating,relativeStrength,rsLineState,type RankRead} from '../alpha/rs-rank';
import {TPLUS_RANK,HOLD_RANK} from './config';
import {holdStructure,incomePlan,type Income} from './income';
import {liquidity20,liquidityFloor} from '../liquidity';
import {intersectZone} from '../hold/position-plan.mjs';
import {ticketEntry,longTradeEconomics} from '../execution';
// ===========================================================================
// ENGINE "KHUYẾN NGHỊ TỔNG HỢP"
// Tái sử dụng các engine sẵn có (focus.ts, strength, accumulation, ticket,
// market-map) để trả lời: dòng tiền vào đâu · mua T+ mã nào · hold mã nào ·
// vùng mua gom · chiến thuật nào hợp mã nào. Không tính lại chỉ báo gốc.
// ===========================================================================
import type { DecisionRow } from './session';
import type { Analysis, Feed, Settings, Ticket } from '../model';
import { familyIsLead } from '../strategy-profile';
import type { StrategyFamily } from '../strategy-profile';
import { vnDateFromUnix } from '../quant/dates';
import type { BuyGate } from '../execution';
import { buildFocusReport,focusShortlist } from '../focus';
import type { FocusRead } from '../focus';
import { buildMarketMap,sectorConclusion } from '../market-map/engine.mjs';
import { impulse } from '../structure/engine.mjs';
import { closedDaily } from '../money-flow/pack';
import { bandRead } from '../technical';
import {higherFrame,patternFrame} from './pattern-history';
import {
  TPLUS_WEIGHTS, HOLD_WEIGHTS, TECH_HOLD_WEIGHTS, ACCUMULATE_WEIGHTS, REVERSAL_WEIGHTS, RECOMMEND_CONFIG, confidenceLabel,
} from './config';
import type { WeightSet } from './config';
import { structureConfluence } from './structure-confluence';
import type { StructureConfluenceRow } from './structure-confluence';
import {rangePlan,holdRoom} from './range-plan';
import { RANGE_ENTRY_LABEL } from './range-entry';
import type { RangeEntry, Resistance } from './range-entry';

export type Category = 'tplus' | 'hold' | 'accumulate' | 'reversal';

export interface Factor { normalized?:number; label: string; points: number; max: number; detail: string }
type Alpha={sector?:SectorRead;flow?:FlowRead;rank?:RankRead;line?:ReturnType<typeof rsLineState>};
function rankFactor(x?:Alpha):Record<string,{v:number;label:string;detail:string}>{
 const r=x?.rank;
 return r?.rating==null?{}:{rank:{v:r.rating/100,label:'RS theo rổ',detail:r.rating.toFixed(1)+' · '+r.n+' mã'}};
}
export interface Pick {
  sector?:SectorRead;flowReal?:FlowRead;
  rsRating?:number|null;rsLeadsPrice?:boolean;rankCoverage?:number;
  tranches?:Tranche[];stage2?:ReturnType<typeof stage2Read>;
  ticketShares?:number;
  holdStructure?:ReturnType<typeof holdStructure>;
  incomePlan?:ReturnType<typeof incomePlan>;
  structure?: StructureConfluenceRow;
  structureSelected?: boolean;
  rangeEntry?: RangeEntry;
  targetSource?: string;
  entryRR?:number;
  stopBasis?:string;
  target1Projected?: boolean;
  target2Kind?: 'conditional' | 'projected';
  projectedTarget?: number;
  label?: string;
  sectorContext?: string;
  valueCeiling?: number;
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
  rr: number | null;         // R:R ròng tại giá phiên
  price: number;
  strategy: string;          // chiến thuật phù hợp nhất
  thesis: string;            // luận điểm ngắn (chiến thuật + mẫu hình + vị thế + động lượng)
}
export interface SectorFlow {
  name: string; rs: number | null; momentum: number | null; flow: number | null;
  breadth: number | null; rotationState: string | null; flowState: string | null;
  coverage: number; members: number; baseSymbols: string[]; accumulation: number; leaders: string[]; rank: number | null; inflow: boolean; note: string;
}
export interface RecommendReport {
  dividendNotices?:Readonly<Record<string,readonly string[]>>;
  longBasket?:ReturnType<typeof import('../overview/long-basket').longBasket>;
  investment?:import('../decision/action-plan').InvestmentBook;
  horizonRecords?:HorizonRecord[];
  horizonRun?:import('../decision/horizons').HorizonRun;
  decisionRun?:import('../decision/record').DecisionRun;
  market?:ExposureRead|null;
  marketObservation?:ExposureRead|null;
  regimeObservation?:{score:number|null;reason:string;regime:string};
  alpha?:ReadonlyMap<string,Alpha>;
  rotationLeaders?:(SectorRead&{symbols:string[]})[];
  issued?:Pick[];
  tplusExecution: ReadonlyMap<string, TplusExecution>;
  holdReview: ReadonlyMap<string, string>;
  decisions: DecisionRow[];
  asOf: string;
  provisional: boolean;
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
  watch: Pick[];
  holdWatch: Pick[];
  technicalHold: Pick[];
  fast?:import('./fast-report').FastReport;
  cashScreen?:import('./cash-structure').CashScreen;
  missingFinancials: string[];
  exclusionReasons: Record<string,number>;
  covered: number;
  eligibleCount: number;
  excluded: number;
}
export interface TplusExecution {
  sized?:Ticket;
  exposure?:{level:ExposureRead['level'];leader:boolean};
  status:'READY'|'PROBE'|'WAIT'|'BLOCKED';
  reason?:string;
  gates: BuyGate[];
  excluded?: boolean;
  patternOnly?:boolean;
  scannerStatus?: 'READY'|'PROBE'|'WAIT';
  source?: 'SCANNER'|'STRUCTURE';
  structure?: StructureConfluenceRow;
  structures?: readonly StructureConfluenceRow[];
  admissionGates?: BuyGate[];
  focusGates?: BuyGate[];
  sizingGate?: BuyGate;
}

export function recommendationTicket(a: {ticket:Ticket|null}, execution?: TplusExecution): Ticket | null {
  if(execution?.sized)return execution.sized;
  return execution?.source === 'STRUCTURE' ? execution.structure?.ticket ?? null : a.ticket;
}

export function isStructureWatch(row: StructureConfluenceRow | undefined): boolean {
  return row?.entry != null && (row.status==='WAIT_PRICE'||row.status==='WAIT_CONFIRMATION');
}

function scannerStatus(a: Analysis): NonNullable<TplusExecution['scannerStatus']> {
  return a.decision === 'BUY_NOW' ? 'READY' : a.decision === 'PROBE' ? 'PROBE' : 'WAIT';
}

function applyStructurePolicy(row: StructureConfluenceRow, a: Analysis, focus: BuyGate[], settings: Settings, mode: 'live' | 'demo'): StructureConfluenceRow {
  const families: StrategyFamily[] = ['PRICE_VOLUME'];
  if (row.evidence.divergence) families.push('DIVERGENCE');
  if (row.evidence.zone) families.push('SMC');
  const inherited = focus.filter(gate => ['data','liquidity','veto','policy'].includes(gate.id)
    && !(gate.id==='policy'&&row.gates.some(blocker=>blocker.id==='policy')));
  if (!familyIsLead(families,settings)) inherited.push({id:'policy',detail:'Thiết lập cấu trúc nằm ngoài các họ chiến thuật chủ đạo đang bật.'});
  if (mode==='demo') inherited.push({id:'data',detail:'Dữ liệu demo dùng để xem cách đọc cấu trúc.'});
  const gates = [...new Map([...row.gates,...inherited].map(gate=>[gate.detail,gate])).values()];
  return inherited.length>0 && (row.status==='READY'||isStructureWatch(row))
    ? {...row,gates,status:'BLOCKED',ticket:null,reason:inherited[0].detail} : {...row,gates};
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const norm = (v: number | null | undefined, lo: number, hi: number) =>
  v == null || !Number.isFinite(v) ? 0 : clamp01((v - lo) / (hi - lo));
const round = (v: number) => Math.round(v);

// Điểm từ một nhóm yếu tố đã chuẩn hoá về 0–1, dùng trọng số trong config.
export function scoreGroup(weights: WeightSet, factors: Record<string, { v: number; label: string; detail: string }>): { score: number; bars: Factor[] } {
  const bars: Factor[] = [];
  let total = 0;
  const keys=Object.keys(weights).filter(k=>Number.isFinite(factors[k]?.v));
  const mass=keys.reduce((s,k)=>s+weights[k],0);
  for (const key of keys) {
    const w = weights[key]/mass;
    const f = factors[key] ?? { v: 0, label: key, detail: '—' };
    const pts = w * clamp01(f.v) * 100;
    total += pts;
    bars.push({ normalized:clamp01(f.v), label: f.label, points: Math.round(pts * 10) / 10, max: Math.round(w * 100 * 10) / 10, detail: f.detail });
  }
  // Dồn sai số làm tròn vào dòng cuối để tổng tỷ trọng hiển thị đúng 100%.
  const last=bars.at(-1);
  if(last&&keys.length<Object.keys(weights).length){
    last.max=(1000-bars.slice(0,-1).reduce((s,b)=>s+Math.round(b.max*10),0))/10;
    last.points=Math.round(last.max*last.normalized!*10)/10;
  }
  return { score: round(total), bars };
}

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

// Điểm mẫu hình 0–1: chọn mẫu hình TĂNG mạnh nhất (vừa xác nhận 1.0 / đang tạo 0.6);
// nếu mẫu hình giảm nhiều hơn mẫu hình tăng thì giảm một nửa điểm.
export function patternScore(patterns: PatternRead[]): { score: number; top: PatternRead | null } {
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

const structures = new WeakMap<Analysis,StructRead>();
function structureFor(a: Analysis): StructRead {
  const cached = structures.get(a);
  if (cached) return cached;
  const candles = a.feed.candles;
  const d = patternScore(patternFrame(a.feed,'D').current);
  const w = patternScore(patternFrame(a.feed,'W').current);
  let up = 0, down = 0;
  try { const im = impulse(candles.slice(-60)); up = im.up; down = im.down; } catch { /* dữ liệu ngắn */ }
  const result = {dScore:d.score, wScore:w.score, topBull:d.top, topBullW:w.top, impulseUp:up, impulseDown:down};
  structures.set(a,result);
  return result;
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


// --------------------------------------------------------------------------
// Gán chiến thuật phù hợp nhất dựa trên đặc điểm hiện tại của mã.
// --------------------------------------------------------------------------
function strategyFor(a: Analysis, cat: Category): string {
  const acc = a.accumulation?.state, d = a.decision, setup = a.setup;
  if (cat === 'hold') return 'Chất lượng & định giá theo ngành';
  if (cat === 'tplus') {
    const plan = a.playbooks?.find(p => p.id === a.primaryId);
    if (plan?.name) return plan.name;
  }
  if (cat === 'accumulate') return 'Theo dõi nền tích lũy (Wyckoff/VCP)';
  if (acc === 'BASE') return 'Mua gom vùng nền (Wyckoff/VCP)';
  if (setup === 'MAJOR_REVERSAL' || setup === 'DOWNTREND_RELIEF_RALLY') return 'Bắt đáy đảo chiều (có xác nhận)';
  if (setup === 'UPTREND_BREAKOUT_CONTINUATION' || d === 'WAIT_BREAKOUT') return 'Mua breakout khỏi nền';
  if (d === 'WAIT_PRICE' || d === 'PROBE') return 'Mua pullback / retest';
  if (a.methodFit?.name) return a.methodFit.name;
  return 'Theo xu hướng / nắm giữ';
}

// --------------------------------------------------------------------------
// Dựng một Pick cho từng nhóm.
// --------------------------------------------------------------------------
function buildTplus(a: Analysis, focus: FocusRead | undefined, st: StructRead, execution: TplusExecution,settings:Settings,alpha?:Alpha): Pick {
  const b = a.technical?.bands?.D;
  const selected = execution.source==='STRUCTURE' ? execution.structure : undefined;
  const strategy = selected ? selected.formation.name : strategyFor(a, 'tplus');
  const factors = {
    strength: { v: (a.strength?.score ?? 0) / 100, label: 'Sức mạnh kỹ thuật', detail: `STRENGTH-1 ${a.strength?.score ?? '—'}/100` },
    pattern: { v: st.dScore, label: 'Mẫu hình khung D', detail: st.topBull ? `${st.topBull.name} · ${st.topBull.state}` : 'Chưa có mẫu hình tăng' },
  };
  const weights=settings.alphaRank||settings.alphaFlow?TPLUS_RANK:TPLUS_WEIGHTS;
  const extra:Record<string,{v:number;label:string;detail:string}>={};
  if(settings.alphaFlow&&alpha?.flow?.score!=null)extra.flowReal={v:alpha.flow.score,label:'Tổng hợp giá, thanh khoản và giao dịch nhóm',detail:alpha.flow.state};
  const g=scoreGroup(weights,{...factors,...(settings.alphaRank?rankFactor(alpha):{}),...extra});
  const bars = g.bars;
  const score = g.score;
  const reasons: string[] = [], risks: string[] = [];
  if (a.vsa==='DISTRIBUTION') risks.push('VSA cảnh báo áp lực bán trên một nến, chưa kiểm chứng tác động.');
  if (selected) reasons.push(selected.reason);
  else if (focus?.buyText) reasons.push(focus.buyText);
  if (b?.maBase) reasons.push('MA9 bám nền, cấu trúc ngắn hạn ổn định.');
  if (a.cmf != null && a.cmf >= 0) reasons.push('Dòng tiền CMF không âm, bên mua còn hiện diện.');
  if (rsRead(a, 20) != null && rsRead(a, 20)! > 0) reasons.push(`Mạnh hơn VNINDEX 20 phiên (RS20 +${rsRead(a, 20)!.toFixed(1)}%).`);
  if (b?.maLoss) risks.push('Đã có phiên đóng dưới MA9 — ưu tiên chờ lấy lại.');
  if (a.technical?.strongResistance) risks.push(`Sát kháng cự ${a.technical.strongResistance.label}: dễ bị chặn.`);
  if (!selected && focus?.exclusions?.length) risks.push(focus.exclusions[0]);
  const ticket = recommendationTicket(a,execution);
  const zone=ticketEntry(ticket);
  const t = ticket && (!ticket.pricing||zone) && ticket.state !== 'INVALIDATED' && ticket.state !== 'TARGET_PASSED' ? ticket : null;
  return {
    symbol: a.row.symbol, ticketShares:ticket?.shares, category: 'tplus', score, confidence: confidenceLabel(score), timeframe: 'Ngắn hạn · vài phiên → ~2 tuần',
    factors: bars, reasons: reasons.slice(0, 4), risks: risks.slice(0, 3),
    buyZone: zone ? [zone.low,zone.high] : null,
    entryRR:t?.pricing?.atCap?.netRR??(zone&&t?longTradeEconomics(zone.high,t.sl,t.tp1,settings)?.netRR:undefined),
    stopBasis:t?.stopSource,
    stop: num(t?.sl), targets: [num(t?.tp1), num(t?.tp2)].filter((x): x is number => x != null), targetSource: t?.targetSource,
    target1Projected: !!t?.targetSource && !t.tp1Zone && (t.projectionSource === t.targetSource || /dự phóng/i.test(t.targetSource)),
    target2Kind: t?.tp2Projected ? 'projected' : t?.tp2Conditional ? 'conditional' : undefined,
    rr: num(t?.netRRNow), price: a.row.price, strategy,
    thesis: selected?.trigger ?? thesisFor(a, 'tplus', strategy, st), structure: execution.structure, structureSelected:!!selected,
  };
}

export interface HoldEvidence {
  ratioDate?:string;
  momentum?:number|null;
  balance?:{bank:boolean;debtEquity:number|null;npl:number|null;llr:number|null};
  income?:Income;
  receivedAt?:number;
  qualityFailures?:string[];
  quality: boolean; ratio: number; metric: string; multiple: number; reference: number;
  basis: string; roe: number|null; roa: number|null; day: string; valueCeiling: number|null;
  sectorName?:string; cycle?:string; qualityText?:string;
}
function trendFrame(a: Analysis, frame: 'W'|'M') {
  const {bars} = higherFrame(a.feed,frame);
  const band = bandRead(bars), close = bars.at(-1)?.close, ma = band.ma20;
  if (close == null || ma == null || band.ma9 == null) return null;
  return {ma, above: close >= ma, aligned: band.ma9 >= ma, rising: band.maSlopeUp,
    detail: `Đóng ${frame} ${Math.round(close)} · MA9 ${Math.round(band.ma9)} · MA20 ${Math.round(ma)} đ`};
}

function technicalHoldPick(a: Analysis, st: StructRead,alpha?:Alpha): Pick | null {
  const w = trendFrame(a,'W'), m = trendFrame(a,'M'), price = a.row.price;
  if (!w || !m || !w.above || !m.above || price < w.ma || price < m.ma) return null;
  const frameValue = (f: typeof w) => (.5 + Number(f.aligned)*.3 + Number(f.rising)*.2);
  const rs = rsRead(a,60);
  const {score,bars} = scoreGroup(alpha?HOLD_RANK:TECH_HOLD_WEIGHTS,{...rankFactor(alpha),
    week:{v:frameValue(w),label:'Xu hướng tuần',detail:w.detail},
    month:{v:frameValue(m),label:'Xu hướng tháng',detail:m.detail},
    relative:{v:norm(rs,0,12),label:'RS60 so VNINDEX',detail:rs == null ? 'Thiếu RS60' : rs.toFixed(1)+'%'},
    flow:{v:norm(a.cmf,0,.2),label:'Áp lực mua CMF20',detail:a.cmf?.toFixed(3) ?? 'Thiếu CMF'},
    pattern:{v:st.wScore,label:'Mẫu hình tuần',detail:st.topBullW?.name ?? 'Chưa có mẫu hình tăng'},
  });
  if (score < 55) return null;
  const support = Math.max(w.ma,m.ma);
  const zone: [number,number] = [support,support*1.02];
  const distance = (price/zone[1]-1)*100;
  const timing = distance<=0 ? 'Trong vùng test MA20' : distance<=RECOMMEND_CONFIG.nearSupportPct ?
    `Gần vùng test · cách biên trên ${distance.toFixed(1)}%` : `Chờ pullback · cách biên trên ${distance.toFixed(1)}%`;
  const anchor = w.ma >= m.ma ? 'tuần' : 'tháng';
  const closed=closedDaily(a.feed.candles,a.feed.fetchedAt);
  const structure=closed.length===a.feed.candles.length?holdStructure(closed,a.accumulation?.state==='BROKEN'):undefined;
  return {symbol:a.row.symbol, category:'hold',score,confidence:confidenceLabel(score),
    holdStructure:structure,
    timeframe:'Vài tháng trở lên · tuần/tháng đã đóng', strategy:'Hold theo xu hướng W/M', label:timing,
    thesis:`Giá giữ MA20 trên cả hai khung. Theo dõi phản ứng khi giá test MA20 ${anchor}.`,
    factors:bars,reasons:[w.detail,m.detail,...(structure?[`Vị thế ${structure.position.toFixed(1)}% biên 252 phiên · ${structure.holding?'giữ đáy 20 phiên':'đáy thấp hơn hoặc gãy nền'}`]:[])],risks:[`Đánh giá lại nếu đóng ${anchor} dưới hỗ trợ ${Math.round(support)} đ.`],
    buyZone:zone,stop:support,targets:[],rr:null,price};
}

export function combinedHoldPick(technical: Pick, e: HoldEvidence): Pick {
  const display=(value:number|null)=>value==null?'N/A':(100*value).toFixed(1)+'%';
  const quality = [e.sectorName,`ROE ${display(e.roe)} · ROA ${display(e.roa)}`,e.qualityText,e.cycle].filter(Boolean).join(' · ');
  const valuation = `${e.metric.toUpperCase()} ${e.multiple.toFixed(2)} so với ${e.reference.toFixed(2)} (${e.basis})`;
  const {score,bars} = scoreGroup(HOLD_WEIGHTS,{
    technical:{v:technical.score/100,label:'Hold theo PTKT',detail:technical.thesis},
    valuation:{v:norm(1.2-e.ratio,0,.4),label:'Định giá tương đối',detail:valuation},
  });
  const band=technical.buyZone&&intersectZone(technical.buyZone[0],e.valueCeiling);
  const buyZone:[number,number]|null=band?[band[0],band[1]]:null;
  const label=buyZone&&technical.price>buyZone[1]?'Chờ giá về vùng giao giữa MA20 và định giá':technical.label;
  const income=incomePlan(technical,e,buyZone);
  return {...technical, score, buyZone, incomePlan:income,
    label:income.eligible?'Cân nhắc gom từng phần khi cầu xác nhận · MA20 + định giá + cổ tức':label, confidence:confidenceLabel(score), valueCeiling:e.valueCeiling??undefined,
    strategy:income.eligible?'Hold · tích sản cổ tức':'Hold theo PTKT + cơ bản', factors:bars, thesis:valuation+' · '+quality+'.',
    reasons:[quality,valuation,...technical.reasons]};
}

function holdWithRoom(p:Pick,feed:Feed,s:Settings,alpha?:Alpha):Pick{
  if(!p.buyZone)return p;
  const {stop,read}=holdRoom(p.buyZone,feed,s,p.symbol);
  const inside=read.state==='IN_RANGE';
  const incomePlan=p.incomePlan&&{...p.incomePlan,eligible:p.incomePlan.eligible&&inside};
  const parts=s.alphaHold&&s.planMode!=='CLASSIC'?tranches(closedWeekly(closedDaily(feed.candles,feed.fetchedAt)),read.entry,stop,
   {rating:alpha?.rank?.rating??null,grade:alpha?.sector?.grade},inside):undefined;
  return {...p,tranches:parts,stop,rangeEntry:read,rr:read.economics?.netRR??null,buyZone:read.entry,incomePlan,
    label:incomePlan?.eligible?p.label:RANGE_ENTRY_LABEL[read.state]};
}

function buildAccumulate(a: Analysis, st: StructRead, settings: Settings): Pick {
  const b = a.technical?.bands?.D, price = a.row.price, acc = a.accumulation;
  const sup = nearestSupport(a);
  const distPct = sup ? Math.abs(price / sup.level - 1) * 100 : 99;
  const factors = {
    base: { v: acc?.state === 'BASE' ? 1 : acc?.state === 'RECENT_BREAKOUT' ? 0.4 : a.shortBase?.state === 'PREPARE' ? 0.7 : 0, label: 'Trạng thái nền', detail: `Nền ${acc?.state ?? '—'}${a.shortBase?.state === 'PREPARE' ? ' · nền ngắn đang giữ' : ''}` },
    nearSupport: { v: norm(RECOMMEND_CONFIG.nearSupportPct - distPct, 0, RECOMMEND_CONFIG.nearSupportPct), label: 'Sát hỗ trợ', detail: sup ? `Cách ${sup.label} ${distPct.toFixed(1)}%` : 'Chưa gần hỗ trợ xác định' },
    dryUp: { v: a.rvol != null ? norm(RECOMMEND_CONFIG.dryUpRvol * 1.5 - a.rvol, 0, RECOMMEND_CONFIG.dryUpRvol * 1.5) : 0, label: 'Khô cung (RVOL thấp)', detail: a.rvol != null ? `RVOL = ${a.rvol.toFixed(2)}` : 'Thiếu RVOL' },
    structure: { v: acc?.state !== 'BROKEN' && !b?.maLoss ? 1 : acc?.state === 'BROKEN' ? 0 : 0.5, label: 'Cấu trúc chưa gãy', detail: acc?.state === 'BROKEN' ? 'Nền đã mất' : b?.maLoss ? 'Mất MA9' : 'Giữ cấu trúc' },
    flow: { v: a.cmf != null && a.cmf >= 0 ? 1 : a.cmf != null ? 0.2 : 0, label: 'Dòng tiền không xấu', detail: a.cmf != null ? `CMF20 = ${a.cmf.toFixed(3)}` : 'Thiếu CMF' },
  };
  const { score, bars } = scoreGroup(ACCUMULATE_WEIGHTS, factors);
  const reasons: string[] = [], risks: string[] = [];
  if (acc?.state === 'BASE') reasons.push(`Đang giữ nền ${acc.days} phiên.`);
  if (sup && distPct <= RECOMMEND_CONFIG.nearSupportPct) reasons.push(`Giá về sát ${sup.label}, biên rủi ro rõ ràng.`);
  if (a.rvol != null && a.rvol <= RECOMMEND_CONFIG.dryUpRvol) reasons.push(`Khối lượng cạn (RVOL ${a.rvol.toFixed(2)}): áp lực bán yếu.`);
  if (a.shortBase?.state === 'PREPARE') reasons.push('Nền ngắn đang hình thành, chờ cầu vào.');
  if (acc?.extended) risks.push('Giá đã giãn khỏi nền — không coi là vùng gom tốt nữa.');
  if (a.cmf != null && a.cmf < 0) risks.push('Dòng tiền CMF âm · chờ cầu xác nhận.');
  risks.push('Thủng đáy nền thì xem lại cấu trúc.');
  const short = acc?.state !== 'BASE' && a.shortBase?.state === 'PREPARE';
  const floor = short ? num(a.shortBase?.floor) : num(acc?.floor);
  const top = short ? num(a.shortBase?.ceiling) : num(acc?.fib618);
  const ceiling = short ? num(a.shortBase?.ceiling) : num(acc?.ceiling);
  const reference: [number,number] | null = floor != null && top != null && top >= floor ? [floor,top] : null;
  const {stop,read}=rangePlan({
    kind:"BASE",symbol:a.row.symbol,reference,price,feed:a.feed,settings:{...settings,minRR:Math.max(1.5,settings.minRR)},minimumNetPct:3,
    barriers:ceiling==null?[]:[{price:ceiling,source:short?'Đỉnh nền ngắn':'Đỉnh nền tích lũy'}],
    projection:ceiling&&floor&&ceiling>floor?ceiling+(ceiling-floor):undefined,
  });
  return {
    symbol: a.row.symbol, category: 'accumulate', score, confidence: confidenceLabel(score), timeframe: 'Trung–dài hạn · quan sát nền',
    factors: bars, reasons: reasons.slice(0, 4), risks: risks.slice(0, 3),
    buyZone: read.entry, stop, targets: [], rangeEntry:read, rr: read.economics?.netRR ?? null, price,
    label: RANGE_ENTRY_LABEL[read.state], strategy: strategyFor(a, 'accumulate'),
    thesis: thesisFor(a, 'accumulate', strategyFor(a, 'accumulate'), st),
  };
}

// --------------------------------------------------------------------------
// Nhóm ĐẢO CHIỀU / HỒI KỸ THUẬT TỪ ĐÁY (v1.70).
// Mã ở vị thế giá thấp + lực giảm yếu dần + mẫu hình đảo chiều tăng.
// --------------------------------------------------------------------------
function buildReversal(a: Analysis, st: StructRead, settings: Settings,index?:Feed,alpha?:Alpha,clock=a.feed.fetchedAt): Pick {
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
  const confirmed=settings.alphaTurn?reversalConfirmations(closedDaily(c,Math.min(clock,a.feed.fetchedAt)),
    index?closedDaily(index.candles,Math.min(clock,index.fetchedAt)):[],alpha?.flow?.turning):null;
  const g=confirmed?scoreGroup(TURN_WEIGHTS,{...factors,confirm:{v:confirmed.count/reversalConfig.terms,
   label:'Xác nhận đảo chiều',detail:confirmed.count+'/4 · '+confirmed.evidence.join(' · ')}}):scoreGroup(REVERSAL_WEIGHTS,factors);
  // Không ở vị thế giá thấp thì không phải bắt đáy — chặn điểm để lọc minScore loại ra.
  const score=lowPosition&&(!confirmed||confirmed.count>=reversalConfig.minimum)?g.score:Math.min(g.score,reversalConfig.cap);

  const top = st.topBull;
  const buyLo = num(top?.stop) ?? (Number.isFinite(low10) ? low10 : null) ?? num(acc?.floor);
  const buyHi = top ? num(top.level) : (num(b?.ma20) ?? price);
  const reference: [number, number] | null = buyLo != null && buyHi != null ? [Math.min(buyLo, buyHi), Math.max(buyLo, buyHi)] : null;
  const overhead: Resistance[] = [];
  if (top && top.state !== 'Vừa xác nhận') overhead.push({price:top.level,source:`Mốc xác nhận ${top.name}`});
  if (acc?.ceiling && acc.state === 'BASE') overhead.push({price:acc.ceiling,source:'Đỉnh nền tích lũy'});
  if (a.shortBase?.ceiling && a.shortBase.state === 'PREPARE') overhead.push({price:a.shortBase.ceiling,source:'Đỉnh nền ngắn'});
  if (b?.ma50 && b.ma50 > price) overhead.push({price:b.ma50,source:'MA50 ngày'});
  const {read,stop}=rangePlan({
    kind:"PROBE",symbol:a.row.symbol,reference,price,feed:a.feed,settings,barriers:overhead,
    confirmedReclaim:top?.state==='Vừa xác nhận'?top.level:undefined,
    projection:top?.target??undefined,
  });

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

  if(confirmed)reasons.unshift(confirmed.count+'/4 xác nhận · '+confirmed.evidence.join(' · '));
  const strategy = confirmed?.label??'Theo dõi đảo chiều từ đáy';
  return {
    symbol: a.row.symbol, category: 'reversal', score, confidence: confidenceLabel(score), timeframe: 'Ngắn–trung hạn · hồi kỹ thuật từ đáy',
    factors: g.bars, reasons: reasons.slice(0, 4), risks: risks.slice(0, 3),
    buyZone:read.entry, stop:num(stop), targets:[], rangeEntry:read, rr:read.economics?.netRR ?? null, price, strategy,
    label:(confirmed?confirmed.label+' · ':'')+RANGE_ENTRY_LABEL[read.state],

    thesis: thesisFor(a, 'reversal', strategy, st),
  };
}

// --------------------------------------------------------------------------
// Lọc mã đủ điều kiện xét (thanh khoản + dữ liệu).
// --------------------------------------------------------------------------
export function admissionGate(a: Analysis, settings:Settings, clock:number): BuyGate | null {
  if (a.row.status !== 'OK') {
    // Scanner đánh FILTERED cả khi chỉ thiếu thanh khoản/giá thấp. Nếu mọi lý do đã rõ và không có lý do 'data'
    // thì giữ đúng loại cổng, để màn hình không báo nhầm "Thiếu dữ liệu". Mã vẫn bị chặn như cũ.
    const filtered=a.scanGates?.length&&a.scanGates.every(g=>g.id==='liquidity'||g.id==='priceFloor')?a.scanGates[0]:undefined;
    // detail cố định (không kèm số) vì exclusionReasons đếm theo chuỗi này.
    if(filtered) return {id:filtered.id,detail:filtered.id==='priceFloor'?'Giá dưới ngưỡng lọc của Scanner.':'Thanh khoản dưới ngưỡng lọc của Scanner.'};
    return {id:'data',detail:'Mã lỗi/không đạt trạng thái OK.'};
  }
  if (!(a.row.price > 0)) return {id:'data',detail:'Giá không hợp lệ.'};
  if (a.feed.candles.length < RECOMMEND_CONFIG.minCandles) return {id:'data',detail:`Thiếu lịch sử (<${RECOMMEND_CONFIG.minCandles} nến).`};
  const {avgValue20}=liquidity20(a.feed,a.feed.candles,clock);
  const floor=liquidityFloor('shortlist',settings.minValue*1e6);
  if (avgValue20==null) return {id:'data',detail:'Thiếu GTGD20 hợp lệ.'};
  if (avgValue20 < floor) return {id:'liquidity',ruleId:'ADMISSION_LIQUIDITY',actual:avgValue20,threshold:floor,unit:'VND',detail:`Thanh khoản thấp (<${floor / 1e9} tỷ/phiên).`};
  if (!a.hasBenchmark) return {id:'data',detail:'Thiếu benchmark VNINDEX để so sánh.'};
  return null;
}

export const signalLabel={READY:'Đủ điều kiện T+',PROBE:'Thăm dò T+',WAIT:'Chờ',BLOCKED:'Bị chặn'};
export function scannerSignal(a:Analysis,execution?:TplusExecution):Analysis {
  if (!execution) return a;
  const {status,source,reason}=execution;
  const decision=status==='READY'?'BUY_NOW':status==='PROBE'?'PROBE':status==='BLOCKED'?'BLOCKED':
    ['BUY_NOW','PROBE','BLOCKED'].includes(a.decision)?'WAIT_CONFIRMATION':a.decision;
  return {...a,decision,action:signalLabel[status]+' · '+(source==='STRUCTURE'?'Cấu trúc':'Scanner'),
    reason:reason||a.reason,ticket:recommendationTicket(a,execution)};
}

// Projection only; the underlying analysis, primary rule and consensus remain raw evidence.
export function scannerDecision(a:Analysis,record?:import('../decision/record').DecisionRecord):Analysis {
 if(!record||record.finalStatus==='UNKNOWN')return {...scannerSignal(a,{status:'WAIT',gates:[],reason:'Chờ kết quả quyết định cuối.'}),ticket:null};
 const result=scannerSignal(a,{status:record.finalStatus,source:record.source??undefined,gates:record.diagnosticGates,reason:record.reason});
 return {...result,ticket:record.finalTicket};
}
// Shared admission, Focus and structure routing. No mutation of the underlying strategy reads.
export function prepareSignals(analyses:Analysis[],feeds:Record<string,Feed>,settings:Settings,mode:'live'|'demo',clock=Date.now(),universe?:Universe,experiment?:ResearchPolicy) {
  const benchmark = feeds.VNINDEX;
  const benchmarkClosed = benchmark ? closedDaily(benchmark.candles,Math.min(clock,benchmark.fetchedAt)) : [];
  const benchmarkOpen = !!benchmark && benchmarkClosed.length < benchmark.candles.length;
  const focus = buildFocusReport(analyses, benchmark, settings, { clock, asOf: vnDateFromUnix(clock/1000),experiment });
  const focusBySymbol = new Map(focus.reads.map(r => [r.symbol, r]));
  const regime = focus.regime;
  const strongBear = regime === 'STRONG_BEAR';

  const exclusionReasons:Record<string,number> = {};
  const tplusExecution = new Map<string,TplusExecution>();
  const pool = analyses.filter(a => {
    let gate = admissionGate(a,settings,clock);
    let patternOnly=false;
    if (!gate && a.feed.sessionDate !== benchmark?.sessionDate) gate = {id:'data',detail:'Khác ngày VNINDEX'};
    if (!gate && mode === 'live') {
      if (a.feed.fetchedAt>clock || (benchmark&&benchmark.fetchedAt>clock)) gate={id:'data',detail:'Dữ liệu vượt thời điểm quét'};
      else if (a.priceBasis?.needsRefresh || a.priceBasis?.benchmarkNeedsRefresh) gate = {id:'data',detail:'Nến chưa chốt phiên'};
      else if (!(a.feed.candles.at(-1)!.volume > 0) || /DEMO/i.test(a.feed.source)) gate = {id:'data',detail:'Thiếu giao dịch thật'};
      else if (regime === 'UNKNOWN') {
        // Closed stock patterns remain observable even when the benchmark has no volume.
        patternOnly=!benchmarkOpen&&!a.priceBasis?.provisional&&a.row.sessionLagDays>=0&&a.row.sessionLagDays<=3;
        gate={id:'data',detail:'VNINDEX cũ hoặc thiếu lịch sử, độ dốc hay CMF20.'};
      }
    }
    if (gate) {
      exclusionReasons[gate.detail] = (exclusionReasons[gate.detail] || 0)+1;
      tplusExecution.set(a.row.symbol,{status:'BLOCKED',source:'SCANNER',reason:a.scanGates?.[0]?.detail||gate.detail,scannerStatus:scannerStatus(a),gates:a.scanGates?.length?a.scanGates:[gate],excluded:true,patternOnly,admissionGates:[gate]});
    }
    return !gate;
  });
  const excluded = analyses.length - pool.length;
  const alpha=new Map<string,Alpha>();
  const aligned=benchmarkClosed.length?pool.flatMap(a=>{
    const c=closedDaily(a.feed.candles,Math.min(clock,a.feed.fetchedAt));
    if(!c.length||vnDateFromUnix(c.at(-1)!.time)!==vnDateFromUnix(benchmarkClosed.at(-1)!.time))return [];
    const rs=(period:number)=>relativeStrength(c,benchmarkClosed,period);
    alpha.set(a.row.symbol,{sector:universe?.sectors.get(a.row.symbol),flow:mode==='live'?universe?.flow.get(a.row.symbol):undefined,line:rsLineState(c,benchmarkClosed)});
    return [{symbol:a.row.symbol,rs20:rs(20),rs60:rs(60),rs120:rs(120)}];
  }):[];
  for(const [symbol,rank] of rsRating(aligned))alpha.get(symbol)!.rank=rank;

  for (const a of pool) {
    const f = focusBySymbol.get(a.row.symbol);
    const incomplete = mode === 'live' && (a.priceBasis?.provisional || benchmarkOpen || !closedDaily(a.feed.candles.slice(-1),Math.min(clock,a.feed.fetchedAt)).length);
    const gates:BuyGate[] = [...(f?.gateDetails ?? [])];
    if (incomplete) gates.unshift({id:'data',detail:'Chờ nến ngày của mã và VNINDEX chốt phiên.'});
    const standard = !incomplete && (f?.buy === 'READY' || f?.buy === 'PROBE') ? f.buy : 'WAIT';
    const structureRows = !incomplete ? structureConfluence(a,settings,{clock,marketSession:benchmark?.sessionDate,
      marketRegime:benchmarkClosed.length>=200 ? regime : 'UNKNOWN',ignoreMarketFreeze:experiment?.ignoreMarketFreeze,ignoreMarketGates:experiment?.ignoreMarketGates}) : [];
    const checkedStructures = structureRows.map(row=>applyStructurePolicy(row,a,gates,settings,mode));
    const structure = checkedStructures.find(row=>row.status==='READY') ?? checkedStructures.find(isStructureWatch) ?? checkedStructures[0];
    const useStructure = standard==='WAIT' && structure?.status==='READY' && !!structure.ticket;
    const status = useStructure ? 'READY' : standard;
    const source = useStructure || status==='WAIT' && isStructureWatch(structure) ? 'STRUCTURE' : 'SCANNER';
    if (status==='WAIT' && (a.decision==='BUY_NOW'||a.decision==='PROBE') && !gates.length && !a.scanGates?.length) {
      gates.push({id:'focus',detail:f?.buyText ?? 'Thiếu đánh giá từ bộ ưu tiên.'});
    }
    const execution:TplusExecution = {status,scannerStatus:scannerStatus(a),source,structure,structures:checkedStructures,focusGates:[...gates],
      gates: useStructure ? [] : source==='STRUCTURE' ? [...structure!.gates,...gates] : gates};
    if (status==='WAIT' && !incomplete && (a.decision==='BLOCKED'||gates.some(g=>['veto','liquidity','policy','data'].includes(g.id)))) {
      execution.status='BLOCKED';
    }
    execution.reason = status==='WAIT' ? execution.gates[0]?.detail || a.reason : useStructure ? structure!.reason : f?.buyText;
    if(experiment?.exposureSizing??settings.alphaExposure){
      const t=recommendationTicket(a,execution),ctx=alpha.get(a.row.symbol);
      const leader=isLeader(ctx?.rank?.rating??null,ctx?.flow?.score!=null?ctx.flow.state:undefined,
       ctx?.sector?.grade,a.trendMatrix?.D.state,a.trendMatrix?.W.state);
      const market=experiment?.exposureSizing?universe?.marketObservation??universe?.market:universe?.market;
      execution.exposure={level:market?.level??0,leader};
      if(execution.status==='PROBE'||execution.status==='READY'){
        const size=t?applyExposure(t,execution.exposure.level,leader):null;
        execution.sized=size?.ticket;
        const blocked=!market?'Thiếu dữ liệu thang tỷ trọng.':!size?'Thiếu ticket.':size.reason;
        if(blocked){
          execution.status='WAIT';execution.reason=blocked;
          execution.sizingGate={id:'policy',detail:blocked,ruleId:'EXPOSURE_SIZE'};
          execution.gates.unshift(execution.sizingGate);
          if(f){
            f.buy='WAIT';f.buyText=blocked;
            f.gateDetails.unshift({id:'policy',detail:blocked});
          }
        }
      }
    }
    tplusExecution.set(a.row.symbol,execution);
  }
  if(experiment?.exposureSizing??settings.alphaExposure){
    // Danh sách ưu tiên đã sao chép từng dòng trước khi chặn, cần xếp lại từ kết quả cuối.
    focus.shortlist=focusShortlist(focus.reads,settings);
    focus.ready=focus.shortlist.filter(r=>r.buy==='READY').length;
    focus.probe=focus.shortlist.filter(r=>r.buy==='PROBE').length;
  }
  const regimeRead=detectRegime(benchmarkClosed);
  const regimeObservation={score:Number.isFinite(regimeRead.score)?regimeRead.score:null,reason:regimeRead.reason,regime:regimeRead.regime};
  return {clock,market:universe?.market,marketObservation:universe?.marketObservation,regimeObservation,alpha,benchmark,benchmarkOpen,focus,focusBySymbol,regime,strongBear,exclusionReasons,tplusExecution,pool,excluded};
}

// Optional observer for research. It sees the eligible rows before the presentation limit.
export interface ResearchPicks {ready:Pick[];waiting:Pick[];technical:Pick[];bases:Pick[];reversals:Pick[];technicalAll:Pick[];combined:Pick[];nearValue:Pick[]}
export function buildRecommendations(
  analyses: Analysis[], feeds: Record<string, Feed>, settings: Settings,
  industryMap?: Record<string, { id: string; name: string }>, mode: 'live' | 'demo' = 'live', financials: Record<string, HoldEvidence> = {},
  clock = Date.now(), observe?:(picks:ResearchPicks,execution:ReadonlyMap<string,TplusExecution>)=>void,
  signals?:ReturnType<typeof prepareSignals>,scope?:readonly string[],
): RecommendReport {
  const {market,marketObservation,regimeObservation,alpha,benchmark,benchmarkOpen,focus,focusBySymbol,regime,strongBear,exclusionReasons,tplusExecution,pool,excluded}
    = signals??prepareSignals(analyses,feeds,settings,mode,clock);
  // Đọc cấu trúc / mẫu hình một lần cho mỗi mã trong pool (dùng chung cho các nhóm).
  const structBySymbol = new Map<string, StructRead>();
  for (const a of pool) {
    try { structBySymbol.set(a.row.symbol, structureFor(a)); } catch { structBySymbol.set(a.row.symbol, EMPTY_STRUCT); }
  }
  const st = (a: Analysis) => structBySymbol.get(a.row.symbol) ?? EMPTY_STRUCT;

  const cfg = RECOMMEND_CONFIG;
  const order=(p:Pick)=>p.rangeEntry?.state==='IN_RANGE'?0:p.rangeEntry&&!p.buyZone?2:1;
  const ranked = (picks: Pick[]) => picks.sort((x,y) => order(x)-order(y)||Number(!!y.incomePlan?.eligible)-Number(!!x.incomePlan?.eligible) || y.score-x.score || x.symbol.localeCompare(y.symbol)).slice(0,cfg.perGroupLimit);
  const ready: Pick[] = [], waiting: Pick[] = [];
  for (const a of pool) {
    const f=focusBySymbol.get(a.row.symbol);
    const execution=tplusExecution.get(a.row.symbol)!;
    const {status,source}=execution;
    const p = buildTplus(a, f, st(a), execution,settings,alpha.get(a.row.symbol));
    const sector=alpha.get(p.symbol)?.sector;
    if(sector&&settings.alphaSector){
      p.score=sectorScore(p.score,sector.grade);
      p.confidence=confidenceLabel(p.score);
      if(sector.grade==='D')p.risks.unshift('Ngành đang rút tiền · trừ 10 điểm.');
      if(sector.grade==='A')p.reasons.unshift('Ngành dẫn dắt, tăng thị phần · cộng 5 điểm.');
    }
    if (status==='READY'||status==='PROBE') {
      p.label = signalLabel[status]+(source==='STRUCTURE'?' theo cấu trúc':'');
      ready.push(p);
    } else if (source==='STRUCTURE' || p.score >= cfg.minScore.tplus && a.decision !== 'BLOCKED') {
      p.label = signalLabel[status]+' · '+execution.reason;
      waiting.push(p);
    }
  }
  const tplus = ranked(ready), watch = ranked(waiting);
  const covered = pool.filter(a => mode === 'live' && financials[a.row.symbol]?.day === a.feed.sessionDate);
  const holdReview = new Map<string,string>();
  const techBySymbol = new Map<string,Pick>();
  for (const a of pool) {
    const p = technicalHoldPick(a,st(a),settings.alphaRank?alpha.get(a.row.symbol):undefined);
    const r=alpha.get(a.row.symbol);
    if(p&&settings.alphaSector&&r?.sector?.grade==='D'){
      if((r.rank?.rating??-1)<sectorConfig.leader){
       holdReview.set(p.symbol,'Ngành D đang rút tiền, cần RS từ 80 để xét Hold.');
       continue;
      }
      p.risks.unshift('Mã dẫn dắt ngược dòng trong ngành D.');
    }
    if (p) techBySymbol.set(p.symbol,p);
  }
  // Preserve the original MA support for the valuation intersection, then apply costs once.
  const original=new Map(techBySymbol);
  for(const a of pool){
    const p=original.get(a.row.symbol);
    if(p)techBySymbol.set(p.symbol,holdWithRoom(p,a.feed,settings,alpha.get(a.row.symbol)));
  }
  // Giữ nguyên vùng MA20 khi đối chiếu định giá. Stage 2 chỉ thay cách vào ở nhóm kỹ thuật.
  const technicalView=new Map(techBySymbol);
  if(settings.alphaHold&&settings.planMode!=='CLASSIC')for(const a of pool){
   const symbol=a.row.symbol,r=alpha.get(symbol);
   if(settings.alphaSector&&r?.sector?.grade==='D'&&(r.rank?.rating??-1)<sectorConfig.leader)continue;
   const daily=closedDaily(a.feed.candles,Math.min(a.feed.fetchedAt,clock));
   const weekly=closedWeekly(daily),price=daily.at(-1)?.close;
   if(!price||!weekly.length)continue;
   const setup=stage2Read(weekly,daily,{rating:r?.rank?.rating??null,newHigh60:r?.line?.newHigh60});
   const current=technicalView.get(symbol);
   if(current)technicalView.set(symbol,{...current,stage2:setup});
   if(!setup.zone||!setup.stop)continue;
   const high=Math.max(...daily.slice(-253,-1).map(b=>b.high));
   const {read,stop}=rangePlan({kind:'HOLD',symbol,reference:setup.zone,stageStop:setup.stop,
     price,feed:a.feed,settings,barriers:high>price?[{price:high,source:'Đỉnh 252 phiên trước'}]:[]});
   const score=current?.score??a.strength?.score;
   if(score==null)continue;
   technicalView.set(symbol,{symbol,category:'hold',strategy:'Hold · Stage 2 breakout',timeframe:'Tuần đã đóng',
    score,confidence:confidenceLabel(score),price,stop,stage2:setup,rangeEntry:read,buyZone:read.entry,rr:read.economics?.netRR??null,
    label:RANGE_ENTRY_LABEL[read.state],thesis:setup.reasons.join(' '),reasons:setup.reasons,targets:read.resistance?[read.resistance.price]:[],
    risks:['Thoát khi hai tuần dưới MA30 phẳng hoặc giảm, hoặc đóng dưới Chandelier tuần.'],
    factors:current?.factors??[{label:'STRENGTH-1',points:score,max:100,normalized:score/100,detail:'Sức mạnh kỹ thuật'}]});
  }
  const technicalHold = ranked([...technicalView.values()]);
  const holdPicks: Pick[] = [], nearValue: Pick[] = [];

  for (const a of covered) {
    const e = financials[a.row.symbol];
    const tech = original.get(a.row.symbol);
    if (!tech) continue;
    if (!e.quality) {
      holdReview.set(a.row.symbol,e.qualityFailures?.join(' · ') || 'Chưa đạt chất lượng cơ bản.');
      continue;
    }
    if (!(e.ratio > 0 && e.ratio <= 1+cfg.valuationTolerancePct/100)) {
      holdReview.set(a.row.symbol,'Multiple ngoài khoảng định giá được xét.');
      continue;
    }
    const p = holdWithRoom(combinedHoldPick(tech,e),a.feed,settings,alpha.get(a.row.symbol));
    if (!p.rangeEntry?.reference) {
      holdReview.set(a.row.symbol,'Vùng test MA20 nằm trên trần định giá.');
      continue;
    }
    if (p.score < cfg.minScore.hold) {
      holdReview.set(a.row.symbol,`Điểm kết hợp ${p.score}/100 · cần ≥ ${cfg.minScore.hold}.`);
      continue;
    }
    if (e.ratio > 1) {
      p.label = `Chờ định giá · multiple cao hơn tham chiếu ${((e.ratio-1)*100).toFixed(1)}%`;
      holdReview.set(a.row.symbol,p.label);
      nearValue.push(p);
    } else {
      holdReview.set(a.row.symbol,p.incomePlan?.eligible?'Đạt vùng gom cổ tức.':'Đạt PTKT + cơ bản · '+p.label);
      holdPicks.push(p);
    }
  }
  const hold = ranked(holdPicks), holdWatch = ranked(nearValue);
  const allBase = pool.flatMap(a => {
    if (a.accumulation?.extended || a.accumulation?.state === 'BROKEN' ||
        !(a.accumulation?.state === 'BASE' || a.shortBase?.state === 'PREPARE')) return [];
    const p = buildAccumulate(a, st(a), settings), z = p.rangeEntry?.reference;
    if (!z || !(z[0] > 0 && p.price >= z[0] && p.price <= z[1]*(1+cfg.nearSupportPct/100)) ||
        p.score < cfg.minScore.accumulate) return [];
    if (p.buyZone) p.reasons.unshift('Kiểm tra giá giữ đáy nền và nến khối lượng xác nhận cầu khi test lại.');
    return [p];
  });
  const accumulate=ranked(allBase);
  const reversals=pool.map(a=>buildReversal(a,st(a),settings,benchmark,alpha.get(a.row.symbol),clock)).filter(p=>p.score>=cfg.minScore.reversal);
  const reversal=reversals.sort((x,y)=>y.score-x.score).slice(0,cfg.perGroupLimit);
  observe?.({ready,waiting,technical:[...techBySymbol.values()],bases:allBase,reversals,technicalAll:[...technicalView.values()],combined:holdPicks,nearValue},tplusExecution);

  // --- Dòng tiền ngành qua market-map ---
  let sectorFlow: SectorFlow[] = [];
  try {
    if (industryMap && Object.keys(industryMap).length) {
      const symbols = (scope??Object.keys(feeds)).filter(s => s !== 'VNINDEX');
      // buildMarketMap kỳ vọng industryMap[symbol] = {id,name,...}; truyền nguyên dạng.
      const map = buildMarketMap(feeds, symbols, industryMap as Record<string, { id: string; name: string }>, { horizon: 20, minMembers: 3, asOf:vnDateFromUnix(clock/1000), allowDemo: mode === 'demo' });
      sectorFlow = (map.sectors as any[]).map(s => {
        const {inflow,note}=sectorConclusion(s);
        return {
          name: s.name, rs: s.rs ?? null, momentum: s.momentum ?? null, flow: s.flow ?? null,
          breadth: s.breadth?.[20]?.value ?? null, rotationState: s.rotationState ?? null, flowState: s.flowState ?? null,
          accumulation: s.accumulation ?? 0, leaders: map.stocks.filter((m: any) => m.industry?.id === s.id && !m.provisional && m.flow > 0 && m.rs > 0).slice(0, 5).map((m: any) => m.symbol), rank: s.rank ?? null, inflow,
          members: s.n, coverage: s.coverage,
          baseSymbols: map.stocks.filter((m: any) => m.industry?.id === s.id && !m.provisional && m.accumulation).slice(0, 8).map((m: any) => m.symbol),
          note,
        };
      });
    }
  } catch { sectorFlow = []; }

  const sectorByName = new Map(sectorFlow.map(sec => [sec.name, sec]));
  for (const p of [...tplus, ...watch, ...hold, ...technicalHold, ...holdWatch, ...accumulate, ...reversal]) {
    const read=alpha.get(p.symbol);
    p.sector=read?.sector;
    p.flowReal=read?.flow;
    if(read?.flow?.warning)p.risks.push('GTGD bị méo bởi thỏa thuận.');
    p.rsRating=read?.rank?.rating??null;
    p.rankCoverage=read?.rank?.coverage;
    p.rsLeadsPrice=read?.line?.leadsPrice;
    const name = industryMap?.[p.symbol]?.name, sec = name && sectorByName.get(name);
    p.sectorContext = settings.alphaSector&&(!read?.sector||read.sector.grade==='C')?'Chưa đủ dữ liệu ngành':!sec ? (name || 'Chưa phân ngành') + ' · thiếu độ phủ ngành' :
      sec.name + ' · ' + sec.note;
  }

  // --- Theo chiến thuật ---
  const byStratMap = new Map<string, Pick[]>();
  for (const p of [...tplus, ...hold, ...technicalHold, ...accumulate, ...reversal, ...watch, ...holdWatch]) {
    const arr = byStratMap.get(p.strategy) ?? [];
    if (!arr.some(x => x.symbol === p.symbol)) arr.push(p);
    byStratMap.set(p.strategy, arr);
  }
  const lacksRoom=(p:Pick)=>Number(!!p.rangeEntry&&p.rangeEntry.state!=='IN_RANGE');
  const byStrategy = [...byStratMap.entries()]
    .map(([strategy, picks]) => ({ strategy, picks: picks.sort((a, b) => lacksRoom(a)-lacksRoom(b)||b.score-a.score).slice(0, 8) }))
    .sort((a, b) => b.picks.length - a.picks.length);

  const readyBy = new Map(ready.map(p=>[p.symbol,p])), gomBy = new Map(allBase.map(p=>[p.symbol,p]));
  const combinedBy = new Set(holdPicks.map(p=>p.symbol)), valid = new Set(pool);
  const decisions:DecisionRow[] = analyses.map(a=>{
    const sym=a.row.symbol, f=focusBySymbol.get(sym), trade=readyBy.get(sym), tech=techBySymbol.get(sym), gom=gomBy.get(sym), e=financials[sym], exec=tplusExecution.get(sym);
    return {symbol:sym,sector:industryMap?.[sym]?.name||'',price:a.row.price,eligible:valid.has(a),
      buy:trade?.label||signalLabel[exec?.status??'WAIT'],held:tech ? tech.risks.join(' ')+' '+(f?.heldText||'') : f?.heldText||a.reason,
      entry:trade ? trade.strategy+' · '+(exec?.source==='STRUCTURE' ? exec.structure?.reason ?? '' : f?.buyText||'') : tech?.label||gom?.label||f?.trigger||a.reason,
      planId:trade?recommendationTicket(a,exec)?.planId:undefined,fundReceivedAt:e?.receivedAt,tech:!!tech,combined:combinedBy.has(sym),fund:e?JSON.stringify([e.metric,e.reference,e.roe,e.roa,e.quality,e.valueCeiling]):'',
      valuation:e?.ratio??null,base:a.accumulation?.state==='BROKEN'?'Gãy nền':gom?.label??'Chưa có vùng gom',
      holdZone:tech?.buyZone??null,gom:gom?.buyZone??null,ticket:trade?.buyZone??null,stop:trade?.stop??null,target:trade?.targets[0]??null,rr:trade?.rr??null};
  });

  // --- Tóm tắt ---
  const topSectors = sectorFlow.filter(s => s.inflow).slice(0, 3).map(s => s.name);
  const exposure=settings.alphaExposure?(market?'Tỷ trọng tối đa '+market.level+'% · '+market.score.toFixed(1)+'/100 · phủ '+market.coverage+' mã. '+market.reasons.join(' '):'Thiếu lịch sử hoặc chỉ báo VNINDEX đã chốt để tính tỷ trọng. Tạm dừng mua mới.'):strongBear
    ? 'Giữ tỷ trọng tiền mặt cao. Chỉ gom thăm dò ở vùng nền tốt, không lướt T+ khi thị trường giảm mạnh.'
    : regime === 'BEAR' ? 'Thận trọng: tỷ trọng thấp, ưu tiên nền tích lũy & hold có kỷ luật, hạn chế mua đuổi.'
    : regime === 'SIDEWAYS' ? 'Chọn lọc: giải ngân vừa phải vào nền/retest có xác nhận, tránh mua đuổi.'
    : regime === 'BULL' || regime === 'STRONG_BULL' ? 'Thuận lợi: có thể nâng tỷ trọng vào leaders, tuân thủ ngân sách rủi ro.'
    : 'Thiếu dữ liệu VNINDEX, chờ xác nhận bối cảnh trước khi mua.';
  const headline = [
    strongBear ? 'Thị trường giảm mạnh.' : 'Bối cảnh ' + regime.replaceAll('_', ' ') + '.',
    ready.length ? `${ready.filter(p=>tplusExecution.get(p.symbol)?.status==='READY').length} mua · ${ready.filter(p=>tplusExecution.get(p.symbol)?.status==='PROBE').length} thăm dò tại giá phiên.` : 'Chưa có ticket T+ đủ điều kiện.',
    `${technicalHold.length} ứng viên Hold PTKT, ${hold.length} ứng viên Hold kết hợp, ${accumulate.length} mã trong hoặc gần vùng nền.`,
  ].join(' ');

  return {
    rotationLeaders:[...new Set([...alpha.values()].map(x=>x.sector).filter(s=>s?.changePp!=null))]
      .sort((a,b)=>Number(b!.grade==='A')-Number(a!.grade==='A')||b!.changePp!-a!.changePp!).slice(0,sectorConfig.limit)
      .map(s=>({...s!,symbols:[...alpha].filter(([,x])=>x.sector===s&&x.rank?.rating!=null)
        .sort((a,b)=>b[1].rank!.rating!-a[1].rank!.rating!||a[0].localeCompare(b[0])).slice(0,sectorConfig.limit).map(([symbol])=>symbol)})),
    market,marketObservation,regimeObservation,alpha,issued:ready, decisions, tplusExecution, holdReview, asOf: benchmark?.sessionDate ?? analyses[0]?.feed.sessionDate ?? '—',
    provisional: benchmarkOpen || pool.some(a => a.priceBasis?.provisional), regime,
    summary: {
      headline, marketText: focus.marketText, exposure, topSectors,
      topTplus: tplus.slice(0, 3).map(p => p.symbol),
      topHold: hold.filter(p=>p.rangeEntry?.state==='IN_RANGE').slice(0, 3).map(p => p.symbol),
      topAccumulate: allBase.filter(p => p.rangeEntry?.state === 'IN_RANGE').slice(0, 3).map(p => p.symbol),
      topReversal: reversal.slice(0, 3).map(p => p.symbol),
      strongBear,
    },
    sectorFlow, tplus, hold, accumulate, reversal, byStrategy, watch, holdWatch, technicalHold, exclusionReasons,
    missingFinancials: pool.filter(a => !financials[a.row.symbol] || financials[a.row.symbol].day !== a.feed.sessionDate).map(a=>a.row.symbol),
    covered: covered.length, eligibleCount: pool.length, excluded,
  };
}
