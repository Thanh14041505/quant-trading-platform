import type {Candle} from './types';

/** Caller supplies 21 consecutive closed sessions on the reference calendar. */
export function relativeVolume20(bars: readonly Candle[] | undefined): number | null {
  if (bars?.length !== 21 || !bars.every(bar=>Number.isFinite(bar.volume) && bar.volume >= 0)) return null;
  const baseline = bars.slice(0,-1).reduce((sum,bar)=>sum+bar.volume,0) / 20;
  if (!(baseline > 0 && Number.isFinite(baseline))) return null;
  const ratio = bars[20].volume / baseline;
  return Number.isFinite(ratio) ? ratio : null;
}
