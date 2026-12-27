import type {Candle} from '../quant/types';
export type Scale='SHORT'|'MEDIUM'|'LARGE';
export const SCALE_NAMES:Record<Scale,string>={SHORT:'Nền ngắn',MEDIUM:'Cấu trúc trung hạn',LARGE:'Cấu trúc lớn'};
export interface TradingRange {low:number;high:number;startTime:number;startIndex:number;knownAt:number;bars:number;lowTouches:number;highTouches:number;containment:number;tolerance:number;scale:Scale;id:string}
const limits={SHORT:[15,90,3],MEDIUM:[40,220,5],LARGE:[80,500,8]} as const;
export const mean=(a:number[])=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
/** All right-hand pivot candles must exist strictly before the event candle. */
export function rangeAt(c:Candle[],at=c.length-1,scale:Scale='MEDIUM'):TradingRange|null {
 const [min,max,right]=limits[scale];if(at<min+right*2)return null;
 const end=at-1,start=Math.max(right,end-max+1),p:{i:number;price:number;kind:'H'|'L'}[]=[];
 const recent=c.slice(Math.max(1,at-20),at),atr=mean(recent.map((b,k)=>{const prev=c[Math.max(0,at-recent.length+k-1)];return Math.max(b.high-b.low,Math.abs(b.high-prev.close),Math.abs(b.low-prev.close));}));
 const tol=Math.max(atr*.6,c[end].close*.008);
 for(let i=start;i+right<=end;i++){
  // Dò đỉnh/đáy bằng vòng lặp, dừng sớm: cùng điều kiện cũ nhưng không tạo mảng phụ mỗi nến.
  const high=c[i].high,low=c[i].low;let top=true,bottom=true;
  for(let j=i-right;j<=i+right&&(top||bottom);j++){
   if(j===i)continue;const b=c[j];
   if(top&&!(j<i?b.high<=high:b.high<high))top=false;
   if(bottom&&!(j<i?b.low>=low:b.low>low))bottom=false;
  }
  if(top)p.push({i,price:high,kind:'H'});
  if(bottom)p.push({i,price:low,kind:'L'});
 }
 const candidates:TradingRange[]=[];
 for(const first of p.filter(x=>end-x.i+1>=min).slice(-24)){
  const swings=p.filter(x=>x.i>=first.i),hs=swings.filter(x=>x.kind==='H'),ls=swings.filter(x=>x.kind==='L');if(hs.length<2||ls.length<2)continue;
  const high=Math.max(...hs.map(x=>x.price)),low=Math.min(...ls.map(x=>x.price)),width=high-low;
  if(width<Math.max(atr*3,tol*4)||width/((high+low)/2)>.5)continue;
  const distinct=(a:typeof p)=>a.filter((x,i)=>i===0||x.i-a[i-1].i>=right*2);
  const ht=distinct(hs.filter(x=>high-x.price<=tol)),lt=distinct(ls.filter(x=>x.price-low<=tol));
  if(ht.length<2||lt.length<2||Math.min(ht.at(-1)!.i,lt.at(-1)!.i)<end-max*.6)continue;
  const bars=c.slice(first.i,at),containment=bars.filter(b=>b.close>=low-tol&&b.close<=high+tol).length/bars.length;
  if(containment<.85||c.slice(Math.max(first.i,at-3),at).every(b=>b.close<low-tol||b.close>high+tol))continue;
  const knownAt=Math.max(ht[1].i,lt[1].i)+right;
  candidates.push({low,high,startTime:c[first.i].time,startIndex:first.i,knownAt,bars:bars.length,lowTouches:lt.length,highTouches:ht.length,containment,tolerance:tol,scale,id:`${scale}:${c[first.i].time}:${low}:${high}`});
 }
 // Prefer durable structures within the chosen scale, then repeated boundary tests.
 return candidates.sort((a,b)=>b.bars-a.bars||b.lowTouches+b.highTouches-a.lowTouches-a.highTouches)[0]??null;
}
export type RangeEvent='SPRING_CANDIDATE'|'UPTHRUST_CANDIDATE'|'SOS'|'SOW'|'NONE';
export function rangeEvent(c:Candle[],i:number,r:TradingRange|null):RangeEvent {
 if(!r||i<20)return 'NONE';const b=c[i],vol=mean(c.slice(i-20,i).map(b=>b.volume)),rv=vol>0?b.volume/vol:0,loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5;
 if(b.low<r.low-r.tolerance*.2&&b.close>r.low&&loc>=.65)return 'SPRING_CANDIDATE';
 if(b.high>r.high+r.tolerance*.2&&b.close<r.high&&loc<=.35)return 'UPTHRUST_CANDIDATE';
 if(b.close>r.high+r.tolerance*.3&&c[i-1].close<=r.high+r.tolerance*.3&&loc>=.65&&rv>=1.3)return 'SOS';
 if(b.close<r.low-r.tolerance*.3&&c[i-1].close>=r.low-r.tolerance*.3&&loc<=.35&&rv>=1.3)return 'SOW';
 return 'NONE';
}
