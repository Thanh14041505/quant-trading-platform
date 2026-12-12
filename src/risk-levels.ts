import {rmaSeries} from './quant/math';
import type {Candle} from './quant/types';

export function dailyAtr(bars:Candle[]) {
  if(bars.length<15)return null;
  const ranges=bars.map((b,i)=>{
    const previous=bars[i-1]?.close??b.open;
    return Math.max(b.high-b.low,Math.abs(b.high-previous),Math.abs(b.low-previous));
  });
  const value=rmaSeries(ranges,14).at(-1);
  return value&&Number.isFinite(value)&&value>0?value:null;
}

// A stop is defined before any reward calculation. Never move it to manufacture a ratio.
export function supportStop(floor:number,atr:number|null) {
  return Math.floor(floor-(atr!=null&&atr>0?Math.max(floor*.005,atr*.5):floor*.03));
}

// A price that has reclaimed the level, tested it from above and closed firm
// has a more recent invalidation than the low of the original downswing.
export function heldRetest(bars:Candle[],anchor:number,atr:number) {
  const latest=bars.at(-1),previous=bars.at(-2);
  if(!latest||!previous||!(anchor>0&&atr>0)||previous.close<anchor||latest.close<=anchor||
     latest.close<=latest.open||latest.close<previous.close||
     latest.close<latest.low+(latest.high-latest.low)*.6||Math.abs(latest.low-anchor)>.5*atr)return null;
  return Math.min(anchor,latest.low);
}

export function retestStop(bars:Candle[],anchor:number,entryLow:number,atr:number,original:number) {
  const test=heldRetest(bars,anchor,atr);
  if(!test||original>=anchor-2*atr)return original;
  const next=supportStop(Math.min(test,entryLow),atr);
  return next>original&&next>0&&next<entryLow?next:original;
}
