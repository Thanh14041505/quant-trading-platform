import type {Frame} from '../technical';
import {divergenceQuality,DIVERGENCE_MAX_AGE,DIVERGENCE_VERSION} from './divergence-policy';
import type {DivergenceKind,Oscillator} from './divergence-policy';
import {computeFeatures} from './indicators';
import type {Features} from './indicators';
import type {Candle} from './types';

export const EARLY_DIVERGENCE_VERSION = 'DIV-EARLY-1';
const PIVOT_LEFT = 3;
const PIVOT_RIGHT = 3;
const MIN_GAP = 5;
const MAX_GAP = 60;
const EPSILON = 1e-12;

const oscillatorSeries = {
  RSI:'rsi14', MACD:'macd', MFI:'mfi14', CMF:'cmf20',
} as const satisfies Record<Oscillator,keyof Features>;
const oscillators = Object.keys(oscillatorSeries) as Oscillator[];
const sides = ['low','high'] as const;
type Side = typeof sides[number];
export type EarlyDivergenceStatus = 'FORMING' | 'EARLY' | 'CONFIRMED' | 'INVALIDATED' | 'EXPIRED';

export function isDivergenceWatch(status: EarlyDivergenceStatus): boolean {
  return status === 'EARLY' || status === 'FORMING';
}

export interface EarlyDivergenceTransition {
  status: EarlyDivergenceStatus;
  at: number;
  time: number;
  reason: string;
}

export interface EarlyDivergenceEpisode {
  id: string;
  frame: Frame;
  indicator: Oscillator;
  kind: DivergenceKind;
  a: number;
  b: number;
  aTime: number;
  bTime: number;
  aPrice: number;
  bPrice: number;
  oscA: number;
  oscB: number;
  /** First closed bar that exposed the pair, with or without a reaction. */
  earlyAt: number;
  earlyTime: number;
  reactionPrice: number;
  reactionOsc: number;
  reclaimPrice: number;
  invalidationPrice: number;
  expectedConfirmAt: number;
  qualityVersion: string;
  qualityReason: string;
  transitions: EarlyDivergenceTransition[];
}

export interface EarlyDivergenceRead extends EarlyDivergenceEpisode {
  status: EarlyDivergenceStatus;
  statusAt: number;
  statusTime: number;
  statusReason: string;
  confirmedAt: number | null;
  confirmationTime: number | null;
}

interface Options {
  /** Features of the exact candle input or a matching causal supersequence. */
  features?: Features;
  /** First reaction index to include. The detector still hydrates prior pivots from candles. */
  from?: number;
  /** Effective close session time for each frame bar, if different from its candle timestamp. */
  availableTimes?: readonly number[];
}

function direction(side: Side): 1 | -1 {
  return side === 'low' ? 1 : -1;
}

/** Match the strict 3/3 price pivot tie policy on the known portion of its right side. */
function pricePivot(candles: Candle[], b: number, side: Side, right: number): boolean {
  if (b < PIVOT_LEFT) return false;
  const price = candles[b][side], sign = direction(side);
  if (!Number.isFinite(price) || price <= 0) return false;
  for (let k = b - PIVOT_LEFT; k <= b + right; k++) {
    if (k === b) continue;
    const other = candles[k][side], delta = sign * (other - price);
    if (!Number.isFinite(other) || other <= 0 || (k < b ? delta < 0 : delta <= 0)) return false;
  }
  return true;
}

/** Strict uses the nearest prior qualifying-gap pivot with a reported oscillator, even if geometry then fails. */
function priorPivot(pivots: number[], osc: (number|null)[], b: number): number | undefined {
  for (let j = pivots.length - 1; j >= 0; j--) {
    const a = pivots[j], gap = b - a;
    if (gap > MAX_GAP) break;
    if (gap >= MIN_GAP && osc[a] != null) return a;
  }
}

function pairing(side: Side, aPrice: number, bPrice: number, oscA: number, oscB: number): DivergenceKind | null {
  const priceDirection = Math.sign(bPrice - aPrice);
  if (!priceDirection || priceDirection !== -Math.sign(oscB - oscA)) return null;
  if (side === 'low') return priceDirection < 0 ? 'bull_reg' : 'bull_hid';
  return priceDirection > 0 ? 'bear_reg' : 'bear_hid';
}

function oscillatorNoise(indicator: Oscillator, atr: number): number {
  if (indicator === 'MACD') return .025 * atr;
  return indicator === 'CMF' ? .01 : 1;
}

function reaction(
  candles: Candle[], osc: (number|null)[], indicator: Oscillator, b: number, at: number, side: Side, atr: number,
) {
  const baseClose = candles[b].close, lastClose = candles[at].close, prevClose = candles[at - 1].close;
  const baseOsc = osc[b], lastOsc = osc[at], prevOsc = osc[at - 1];
  if (baseOsc == null || lastOsc == null || prevOsc == null ||
      ![baseClose,lastClose,prevClose,baseOsc,lastOsc,prevOsc].every(Number.isFinite) || baseClose <= 0) return null;
  const sign = direction(side);
  const priceNoise = Math.max(.001 * baseClose,.10 * atr);
  const reclaimPrice = baseClose + sign * priceNoise;
  return {
    reactionPrice:lastClose,reactionOsc:lastOsc,reclaimPrice,
    priceTurn:sign * (lastClose - prevClose) > 0 && sign * (lastClose - reclaimPrice) >= -EPSILON,
    indicatorTurn:sign * (lastOsc - prevOsc) > 0 && sign * (lastOsc - baseOsc) >= oscillatorNoise(indicator,atr) - EPSILON,
  };
}

function makeEpisode(
  candles: Candle[], features: Features, pivots: number[], frame: Frame, side: Side, b: number, at: number,
  indicator: Oscillator, time: number,
): EarlyDivergenceEpisode | null {
  const osc = features[oscillatorSeries[indicator]], atr = features.atr14[b];
  const a = priorPivot(pivots,osc,b), oscB = osc[b];
  if (a == null || oscB == null || atr == null || !Number.isFinite(atr) || atr <= 0) return null;
  const aPrice = candles[a][side], bPrice = candles[b][side], oscA = osc[a]!;
  const kind = pairing(side,aPrice,bPrice,oscA,oscB);
  if (!kind) return null;
  const move = reaction(candles,osc,indicator,b,at,side,atr);
  if (!move) return null;
  const {reactionPrice,reactionOsc,reclaimPrice,priceTurn,indicatorTurn} = move;
  const reacted = priceTurn && indicatorTurn;
  if (!reacted && at - b !== PIVOT_RIGHT - 1) return null;
  // The common quality check reads the geometry and features at B. Its legacy timestamps are unused.
  const quality = divergenceQuality({indicator,kind,a,b,aPrice,bPrice,oscA,oscB,confirmedAt:at,confirmationTime:time},features);
  if (!quality.ok) return null;
  const aTime = candles[a].time, bTime = candles[b].time;
  const missing = [!priceTurn && 'giá',!indicatorTurn && indicator].filter(Boolean).join(' và ');
  return {
    id: [EARLY_DIVERGENCE_VERSION,frame,indicator,kind,aTime,bTime].join(':'),
    frame,indicator,kind,a,b,aTime,bTime,aPrice,bPrice,oscA,oscB,
    earlyAt:at,earlyTime:time,reactionPrice,reactionOsc,reclaimPrice,invalidationPrice:bPrice,expectedConfirmAt:b + PIVOT_RIGHT,
    qualityVersion:DIVERGENCE_VERSION,qualityReason:quality.reason,
    transitions:[{status:reacted ? 'EARLY' : 'FORMING',at,time,reason:!reacted
      ? `Cặp A–B đạt chuẩn trên hai nến phải đã đóng. Chờ ${missing} phản ứng và kiểm tra nến thứ ba.`
      : side === 'low'
      ? 'Giá đóng phục hồi qua mốc phản ứng và chỉ báo quay lên. Đang chờ đủ ba nến xác nhận pivot B.'
      : 'Giá đóng suy yếu qua mốc phản ứng và chỉ báo quay xuống. Đang chờ đủ ba nến xác nhận pivot B.'}],
  };
}

function advance(episode: EarlyDivergenceEpisode, candle: Candle, at: number, time: number): EarlyDivergenceStatus {
  const {expectedConfirmAt,invalidationPrice,kind,transitions} = episode;
  const bull = kind.startsWith('bull');
  const beforeConfirmation = at <= expectedConfirmAt;
  const breaksClose = bull ? candle.close < invalidationPrice : candle.close > invalidationPrice;
  const resetsPivot = beforeConfirmation && (bull ? candle.low <= invalidationPrice : candle.high >= invalidationPrice);
  const previous = transitions.at(-1)!.status;
  const update = (status: EarlyDivergenceStatus, reason: string) => {
    transitions.push({status,at,time,reason});
    return status;
  };
  if (breaksClose || resetsPivot) return update('INVALIDATED',breaksClose
    ? 'Giá đóng đã xuyên mốc vô hiệu tại pivot B.'
    : 'Biên nến đã chạm hoặc vượt pivot B trước khi đủ ba nến phải. Cặp pivot này mất hiệu lực.');
  if (at === expectedConfirmAt) return update('CONFIRMED','Cùng cặp pivot A–B đã đủ ba nến phải theo DIV-STRICT-1.');
  if (at > expectedConfirmAt + DIVERGENCE_MAX_AGE) {
    return update('EXPIRED','Đã qua cửa sổ theo dõi sau xác nhận.');
  }
  return previous;
}

/** Receives only closed bars of one frame, in chronological order. Emits no actionable entry or exit. */
export function detectEarlyDivergences(candles: Candle[], frame: Frame, options: Options = {}): EarlyDivergenceEpisode[] {
  const from = Math.max(0,Math.trunc(options.from ?? 0));
  const start = Math.max(PIVOT_LEFT + PIVOT_RIGHT,from - MAX_GAP - PIVOT_RIGHT);
  if (start >= candles.length || from >= candles.length) return [];
  const features = options.features ?? computeFeatures(candles);
  const pivots: Record<Side,number[]> = {low:[],high:[]};
  const episodes: EarlyDivergenceEpisode[] = [];
  const active = new Set<EarlyDivergenceEpisode>();
  const seen = new Set<string>();
  for (let at = start; at < candles.length; at++) {
    const time = options.availableTimes?.[at] ?? candles[at].time;
    for (const episode of active) {
      const status = advance(episode,candles[at],at,time);
      if (status === 'INVALIDATED' || status === 'EXPIRED') active.delete(episode);
    }
    for (const side of sides) {
      const pivot = at - PIVOT_RIGHT;
      if (pricePivot(candles,pivot,side,PIVOT_RIGHT)) pivots[side].push(pivot);
      if (at < from - 1) continue;
      // At B+3 the setup belongs only to the existing confirmed stream.
      for (let right = PIVOT_RIGHT - 1; right >= 1; right--) {
        const b = at - right;
        if (!pricePivot(candles,b,side,right)) continue;
        for (const indicator of oscillators) {
          const episode = makeEpisode(candles,features,pivots[side],frame,side,b,at,indicator,time);
          if (!episode || seen.has(episode.id)) continue;
          seen.add(episode.id);
          if (at < from) continue;
          episodes.push(episode);
          active.add(episode);
        }
      }
    }
  }
  return episodes;
}

/** Project the newest episode per frame, indicator, and divergence kind onto a closed frame-bar index. */
export function readEarlyDivergencesAt(episodes: readonly EarlyDivergenceEpisode[], index: number): EarlyDivergenceRead[] {
  const latest = new Map<string,EarlyDivergenceRead>();
  for (const episode of episodes) {
    if (episode.earlyAt > index) continue;
    const key = [episode.frame,episode.indicator,episode.kind].join(':');
    const old = latest.get(key);
    if (old && (old.earlyAt > episode.earlyAt || (old.earlyAt === episode.earlyAt && old.b > episode.b))) continue;
    const transitions = episode.transitions.filter(transition=>transition.at <= index);
    const status = transitions.at(-1);
    if (!status) continue;
    const confirmed = transitions.find(transition=>transition.status === 'CONFIRMED');
    latest.set(key,{
      ...episode,transitions,status:status.status,statusAt:status.at,statusTime:status.time,statusReason:status.reason,
      confirmedAt:confirmed?.at ?? null,confirmationTime:confirmed?.time ?? null,
    });
  }
  return [...latest.values()].sort((a,b)=>b.earlyAt - a.earlyAt || b.b - a.b);
}
