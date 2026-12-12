import type {Candle} from './quant/types';import {sma} from './quant/math';
export function chartValues(c:Candle[],at=c.length-1){const closes=c.map(b=>b.close),ma={9:sma(closes,9,at),20:sma(closes,20,at),50:sma(closes,50,at),200:sma(closes,200,at)},mid=ma[20];let sd:number|null=null;if(mid!=null&&at>=19){sd=Math.sqrt(closes.slice(at-19,at+1).reduce((a,v)=>a+(v-mid)**2,0)/20);}return {ma,bb:{mid,upper:mid!=null&&sd!=null?mid+2*sd:null,lower:mid!=null&&sd!=null?mid-2*sd:null}};}

/** Always report the chronological move, even when the later candle was pinned first. */
export function measureMove(series:Candle[],anchor:number,cursor:number) {
  const start=Math.min(anchor,cursor),end=Math.max(anchor,cursor);
  const from=series[start],to=series[end];
  if(!from||!to||!(from.close>0&&to.close>0))return null;
  return {start,end,from,to,bars:end-start,change:100*(to.close/from.close-1)};
}
