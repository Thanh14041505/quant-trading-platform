import type {Candle} from './types';
export interface Pivot {i:number;time:number;price:number;kind:'H'|'L';confirmedI:number}
/** Existing Scanner 3/3 fractals: ties to the left allowed; right side strictly lower/higher. */
export function confirmedPivots(c:Candle[],left=3,right=3):Pivot[]{
 const p:Pivot[]=[];
 for(let i=left;i<c.length-right;i++){
  const range=c.slice(i-left,i+right+1);
  if(range.every((x,j)=>j===left||(j<left?x.high<=c[i].high:x.high<c[i].high)))p.push({i,time:c[i].time,price:c[i].high,kind:'H',confirmedI:i+right});
  if(range.every((x,j)=>j===left||(j<left?x.low>=c[i].low:x.low>c[i].low)))p.push({i,time:c[i].time,price:c[i].low,kind:'L',confirmedI:i+right});
 }
 return p;
}
