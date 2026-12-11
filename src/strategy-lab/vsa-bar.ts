import type {Candle} from '../quant/types';
import type {FramePack} from '../research';

export interface VsaBarStats {
  rvol:number;
  spreadRatio:number;
  closeLocation:number;
  medianSpread:number;
}

const cache=new WeakMap<FramePack,(VsaBarStats|null|undefined)[]>();
export const VSA_BASE_SESSIONS=20;
const median20=(values:number[])=>{
  const sorted=values.sort((a,b)=>a-b), middle=VSA_BASE_SESSIONS/2;
  return (sorted[middle-1]+sorted[middle])/2;
};

export function validVsaBar(b:Candle|undefined):b is Candle {
  return !!b&&[b.high,b.low,b.open,b.close,b.volume].every(Number.isFinite)&&b.volume>0&&b.low>0&&
    b.low<=b.open&&b.open<=b.high&&b.low<=b.close&&b.close<=b.high;
}

function referenceBars(c:readonly Candle[],i:number) {
  const bar=c[i];
  if(i<VSA_BASE_SESSIONS||!validVsaBar(bar))return null;
  const prior=c.slice(i-VSA_BASE_SESSIONS,i);
  return prior.every(validVsaBar)?{bar,prior}:null;
}

/** A one-price session still measures activity, even when spread has no meaning. */
export function vsaRelativeVolume(c:readonly Candle[],i:number):number|null {
  const reference=referenceBars(c,i);
  return reference?reference.bar.volume/median20(reference.prior.map(bar=>bar.volume)):null;
}

/** Reference windows contain only the 20 completed observations preceding the event. */
export function vsaBarStatsAt(c:readonly Candle[],i:number):VsaBarStats|null {
  const reference=referenceBars(c,i);
  if(!reference)return null;
  const {bar,prior}=reference;
  const spread=bar.high-bar.low,medianSpread=median20(prior.map(x=>x.high-x.low));
  if(spread<=0||medianSpread<=0)return null;
  return {rvol:bar.volume/median20(prior.map(x=>x.volume)),spreadRatio:spread/medianSpread,
    closeLocation:(bar.close-bar.low)/spread,medianSpread};
}

export function vsaBarStats(p:FramePack,i:number):VsaBarStats|null {
  let reads=cache.get(p);
  if(!reads){reads=[];cache.set(p,reads);}
  if(reads[i]!==undefined)return reads[i];
  return reads[i]=vsaBarStatsAt(p.candles,i);
}
