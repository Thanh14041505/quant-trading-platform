import type {Candle} from './types';

export type Exchange='HOSE'|'HNX'|'UPCOM';
export type Side='BUY'|'SELL';
export function tickSize(price:number,exchange:Exchange='HOSE') {
  return exchange!=='HOSE'?100:price<10_000?10:price<50_000?50:100;
}
export function fillPrice(raw:number,side:Side,slip:number,exchange?:Exchange) {
  const price=raw*(side==='BUY'?1+slip:1-slip);
  const tick=tickSize(price,exchange);
  const units=price/tick;
  return (side==='BUY'?Math.ceil(units-1e-10):Math.floor(units+1e-10))*tick;
}
export function priceLimit(b:Pick<Candle,"close">,previous:number,exchange?:Exchange):'CEILING'|'FLOOR'|null {
  if (!(previous>0&&b.close>0)) return null;
  const band=exchange==='UPCOM'?.15:exchange==='HNX'?.10:.07;
  // Statutory limits round toward the reference. Unknown boards use the narrowest band.
  const ceiling=fillPrice(previous*(1+band),'SELL',0,exchange);
  const floor=fillPrice(previous*(1-band),'BUY',0,exchange);
  if (b.close>previous && b.close>=Math.max(ceiling,previous*(1+band-.01))) return 'CEILING';
  if (b.close<previous && b.close<=Math.min(floor,previous*(1-band+.01))) return 'FLOOR';
  return null;
}
export function lockedSide(b:Candle,previous:number,exchange:Exchange|undefined,side:Side) {
  if (!(b.volume>0)) return true;
  const limit=priceLimit(b,previous,exchange);
  return limit===(side==='BUY'?'CEILING':'FLOOR') && b.high-b.low<=Math.min(tickSize(b.close,exchange),b.close*.005);
}

/** OHLC cannot establish intraday ordering. A traded bar crossing both barriers takes the stop. */
export function firstTouch(b:Candle,stop:number,target:number|null){
  // Preserve the protective exit request even on a suspended bar. lockedSide forbids
  // executing it until trading resumes. A zero-volume high cannot trigger a profit order.
  if (b.low<=stop) return {barrier:'SL' as const,price:Math.min(b.open,stop)};
  if (b.volume>0&&target!=null&&b.high>=target) return {barrier:'TP1' as const,price:target};
  return null;
}
