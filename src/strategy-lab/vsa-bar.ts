import type {Candle} from '../quant/types';
import type {FramePack} from '../research';

export interface VsaBarStats {
  rvol:number;
  spreadRatio:number;
  closeLocation:number;
  medianSpread:number;
}

const cache=new WeakMap<FramePack,(VsaBarStats|null|undefined)[]>();
const median20=(values:number[])=>{const sorted=values.sort((a,b)=>a-b);return (sorted[9]+sorted[10])/2;};

export function validVsaBar(b:Candle) {
  return [b.high,b.low,b.open,b.close,b.volume].every(Number.isFinite)&&b.volume>0&&b.low>0&&
    b.low<=b.open&&b.open<=b.high&&b.low<=b.close&&b.close<=b.high;
}

/** Reference windows contain only the 20 completed observations preceding the event. */
export function vsaBarStats(p:FramePack,i:number):VsaBarStats|null {
  let reads=cache.get(p);
  if(!reads){reads=[];cache.set(p,reads);}
  if(reads[i]!==undefined)return reads[i];
  const c=p.candles,b=c[i],prior=c.slice(i-20,i);
  if(!b||prior.length<20||!validVsaBar(b)||!prior.every(validVsaBar)||b.high<=b.low)return reads[i]=null;
  const spread=b.high-b.low,medianSpread=median20(prior.map(x=>x.high-x.low));
  if(medianSpread<=0)return reads[i]=null;
  return reads[i]={rvol:b.volume/median20(prior.map(x=>x.volume)),spreadRatio:spread/medianSpread,
    closeLocation:(b.close-b.low)/spread,medianSpread};
}
