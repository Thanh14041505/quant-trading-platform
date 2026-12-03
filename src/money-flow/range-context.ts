import type {Candle} from '../quant/types';import {rangeAt} from './range';import type {Scale} from './range';
export interface RangeContext {low:number;high:number;startTime:number;knownAt:number;confirmedRange:boolean;reason:string}
/** Display-only confirmed swing envelope. Never fed into Wyckoff events / strategy entry. */
export function rangeContextAt(c:Candle[],at=c.length-1,scale:Scale='MEDIUM'):RangeContext|null {
 const r=rangeAt(c,at,scale);if(r)return {low:r.low,high:r.high,startTime:r.startTime,knownAt:r.knownAt,confirmedRange:true,reason:`Trading range có ${r.lowTouches}/${r.highTouches} lần test biên dưới/trên, chứa ${(r.containment*100).toFixed(0)}% giá đóng.`};
 const [min,max,right]=scale==='SHORT'?[15,90,3]:scale==='MEDIUM'?[40,220,5]:[80,500,8],start=Math.max(right,at-max),p:{i:number;v:number;side:'H'|'L'}[]=[];
 for(let i=start;i+right<at;i++){const w=c.slice(i-right,i+right+1);if(w.every((b,j)=>j===right||(j<right?b.high<=c[i].high:b.high<c[i].high)))p.push({i,v:c[i].high,side:'H'});if(w.every((b,j)=>j===right||(j<right?b.low>=c[i].low:b.low>c[i].low)))p.push({i,v:c[i].low,side:'L'});}
 const anchor=p.find(p=>at-p.i>=min);if(!anchor)return null;const relevant=p.filter(p=>p.i>=anchor.i),hs=relevant.filter(p=>p.side==='H'),ls=relevant.filter(p=>p.side==='L');if(!hs.length||!ls.length)return null;const high=Math.max(...hs.map(p=>p.v)),low=Math.min(...ls.map(p=>p.v));if(high<=low)return null;
 return {low,high,startTime:c[anchor.i].time,knownAt:Math.max(...relevant.map(p=>p.i+right)),confirmedRange:false,reason:'Biên swing đã xác nhận để xem cấu trúc. Chưa đủ test lặp/giữ biên cho trading range; có thể vẫn là xu hướng. Không gắn Spring/SOS từ khung tham chiếu này.'};
}
