import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as session} from '../quant/dates';
import type {Candle} from '../quant/types';
import {validVsaBar, vsaBarStatsAt, vsaRelativeVolume, VSA_BASE_SESSIONS, type VsaBarStats} from './vsa-bar';

export const VSA_VOLUME = {low: .75, high: 1.25, ultra: 1.8} as const;
export const VSA_FOLLOW_THROUGH = 5;
export const VSA_REACTION_LOOKBACK = 10;
export type VsaVolumeTier = 'LOW' | 'NORMAL' | 'HIGH' | 'ULTRA';
export const VSA_VOLUME_COLORS: Record<VsaVolumeTier, string> = {
  LOW: '#38bdf8',
  NORMAL: '#a0b4d0',
  HIGH: '#f59e0b',
  ULTRA: '#e879a8',
};
export const VSA_UNRATED_VOLUME_COLOR = '#56677e';

function volumeTier(ratio: number): VsaVolumeTier {
  if (ratio >= VSA_VOLUME.ultra) return 'ULTRA';
  if (ratio >= VSA_VOLUME.high) return 'HIGH';
  return ratio <= VSA_VOLUME.low ? 'LOW' : 'NORMAL';
}

function availableDaily(candles: Candle[], asOf: number) {
  const date = session(asOf / 1000);
  return closedDaily(candles.filter(bar => {
    const barDate = session(bar.time);
    return barDate && barDate <= date;
  }), asOf);
}

export function vsaVolumeTiers(candles: Candle[], asOf: number): Map<number, VsaVolumeTier> {
  const bars = availableDaily(candles, asOf);
  const tiers = new Map<number, VsaVolumeTier>();
  for (let i = VSA_BASE_SESSIONS; i < bars.length; i++) {
    const ratio = vsaRelativeVolume(bars, i);
    if (ratio != null) tiers.set(bars[i].time, volumeTier(ratio));
  }
  return tiers;
}

type Side = 'SUPPORT' | 'RESISTANCE';
type Phase = 'WATCH' | 'CONFIRMED' | 'INVALIDATED' | 'EXPIRED';
interface Reaction {
  side: Side;
  kind: 'RECLAIM' | 'LIMITED_PROGRESS';
  time: number;
  level: number;
  breakLevel: number;
  invalidation: number;
  stats: VsaBarStats;
}

export interface VsaReaction extends Reaction {
  phase: Phase;
  resolvedAt: number | null;
  confirmedStats?: VsaBarStats;
  remaining: number;
}

const closeStrength = (stats: VsaBarStats, side: Side) =>
  side === 'SUPPORT' ? stats.closeLocation >= .65 : stats.closeLocation <= .35;

function reactionAt(bars: readonly Candle[], i: number, stats = vsaBarStatsAt(bars, i)): Reaction | null {
  if (!stats || stats.rvol < VSA_VOLUME.high) return null;
  const bar = bars[i], previous = bars[i - 1];
  const prior = bars.slice(i - VSA_BASE_SESSIONS, i);
  const support = Math.min(...prior.map(b => b.low));
  const resistance = Math.max(...prior.map(b => b.high));
  const range = resistance - support;
  const previousLocation = (previous.close - support) / range;

  for (const side of ['SUPPORT', 'RESISTANCE'] as const) {
    const isSupport = side === 'SUPPORT';
    const direction = isSupport ? 1 : -1;
    const level = isSupport ? support : resistance;
    const edge = isSupport ? bar.low : bar.high;
    // Price must have approached the relevant edge before the event, with the day's wick testing it.
    if ((isSupport ? previousLocation > .35 : previousLocation < .65)
      || direction * (edge - level) > .35 * stats.medianSpread
      || direction * (bar.close - level) < 0
      || !closeStrength(stats, side)) continue;
    const reclaim = direction * (edge - level) < 0;
    const limitedProgress = stats.spreadRatio <= 1.1
      && direction * (previous.close - bar.close) <= .35 * stats.medianSpread;
    if (reclaim || limitedProgress) return {
      side, kind: reclaim ? 'RECLAIM' : 'LIMITED_PROGRESS', time: bar.time, level,
      breakLevel: isSupport ? bar.high : bar.low, invalidation: edge, stats,
    };
  }
  return null;
}

/** Describe a single closed candle with the evidence available at that candle. */
export function readVsaCandle(bars: readonly Candle[], i: number) {
  const stats = vsaBarStatsAt(bars, i);
  const rvol = stats?.rvol ?? vsaRelativeVolume(bars, i);
  return {
    stats, rvol, tier: rvol == null ? null : volumeTier(rvol),
    reaction: reactionAt(bars, i, stats),
  };
}

function outcome(bars: Candle[], i: number, reaction: Reaction): VsaReaction {
  const direction = reaction.side === 'SUPPORT' ? 1 : -1;
  const end = Math.min(i + VSA_FOLLOW_THROUGH, bars.length - 1);
  for (let j = i + 1; j <= end; j++) {
    const bar = bars[j];
    if (!validVsaBar(bar)) continue;
    if (direction * (bar.close - reaction.invalidation) < 0)
      return {...reaction, phase: 'INVALIDATED', resolvedAt: bar.time, remaining: 0};
    if (direction * (bar.close - reaction.breakLevel) <= 0) continue;
    const stats = vsaBarStatsAt(bars, j);
    if (stats && stats.rvol >= VSA_VOLUME.high && stats.spreadRatio >= 1 && closeStrength(stats, reaction.side))
      return {...reaction, phase: 'CONFIRMED', resolvedAt: bar.time, confirmedStats: stats, remaining: 0};
  }
  const remaining = VSA_FOLLOW_THROUGH - (end - i);
  return {...reaction, phase: remaining ? 'WATCH' : 'EXPIRED', resolvedAt: remaining ? null : bars[end].time, remaining};
}

/** Every reaction uses its own prior context and keeps its threshold until a terminal outcome. */
export function readVsaContext(candles: Candle[], asOf: number) {
  const bars = availableDaily(candles, asOf);
  const i = bars.length - 1;
  const stats = vsaBarStatsAt(bars, i);
  const rvol = stats?.rvol ?? vsaRelativeVolume(bars, i);
  const reactions: VsaReaction[] = [];
  for (let j = i; j >= Math.max(VSA_BASE_SESSIONS, bars.length - VSA_REACTION_LOOKBACK); j--) {
    const reaction = reactionAt(bars, j);
    if (reaction) reactions.push(outcome(bars, j, reaction));
  }
  return {
    time: bars[i]?.time, excluded: bars.length < candles.length, stats, rvol,
    tier: rvol == null ? null : volumeTier(rvol), reactions,
  };
}
