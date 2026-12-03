import {smcSwingFraction,smcSwingPercent} from '../quant/smc-config';
import type {FramePack,RuleSignal} from '../research';
import {rangeAt} from '../money-flow/range';
import {significantZigZag} from '../quant/smc';
export type QuietId='QUIET_RANGE'|'QUIET_FIB';
export interface QuietEvidence {lowRun:number;runCapped:boolean;baseBars:number;startTime:number;endTime:number;rvol:number;medianRvol:number;volumeTrend:number;declining:boolean;floor:number;ceiling:number;zoneHigh:number;location:number;closeWidthPct:number;structureKnownTime:number;basis:string}
interface QuietRead extends RuleSignal {quiet?:QuietEvidence;preparedAt?:number;invalidation?:number}
const memo=new WeakMap<FramePack,Map<string,QuietRead>>();
const median=(a:number[])=>{const v=[...a].sort((a,b)=>a-b);return v.length%2?v[(v.length-1)/2]:(v[v.length/2-1]+v[v.length/2])/2;};
const volumeMemo=new WeakMap<FramePack,Map<number,number|null>>();
export function priorRvol(p:FramePack,i:number){let cache=volumeMemo.get(p);if(!cache){cache=new Map();volumeMemo.set(p,cache);}if(cache.has(i))return cache.get(i)!;if(i<20)return null;const w=p.candles.slice(i-20,i),v=w.reduce((s,b)=>s+b.volume,0)/20;const r=v>0&&p.candles[i].volume>0?p.candles[i].volume/v:null;cache.set(i,r);return r;}
function compute(p:FramePack,i:number,id:QuietId):QuietRead{
 const c=p.candles,b=c[i],none:QuietRead={ready:false,buy:false,sell:false,anchor:null,stop:null,reason:'QB-1 chỉ D; cần120 phiên, chuỗi RVOL≤0.8 và nền giữ giá. Không định danh tổ chức.'};
 if(p.frame!=='D'||i<119||!b)return none;
 const sell=p.ma[20][i]!=null&&p.ma[20][i-1]!=null&&b.close<p.ma[20][i]!&&c[i-1].close<p.ma[20][i-1]!;
 let run=0;for(let j=i;j>=20&&run<60;j--){const r=priorRvol(p,j);if(r==null||r>.8+1e-12)break;run++;}
 const rv=priorRvol(p,i),out={...none,ready:true,sell,reason:`QB-1: RVOL ${rv?.toFixed(2)??'N/A'}×, ${run}${run===60?'+':''} phiên liên tiếp≤0.8. Cần≥5 phiên và nền giữ giá, chưa coi là tổ chức mua gom.`};
 if(run<5||rv==null)return out;
 const n=Math.max(6,run),start=i-n+1,w=c.slice(start,i+1),atr=p.features.atr14[i];
 const ratios=Array.from({length:run},(_,k)=>priorRvol(p,i-run+1+k)!);if(w.some(b=>b.volume<=0)||atr==null||atr<=0)return out;
 const trend=median(ratios.slice(-3))/median(ratios.slice(0,3)),fallSteps=ratios.slice(-5).slice(1).filter((v,k)=>v<=ratios.slice(-5)[k]).length,declining=trend<=.9&&fallSteps>=3;
 const low=Math.min(...w.map(b=>b.low)),high=Math.max(...w.map(b=>b.high)),closeWidth=(Math.max(...w.map(b=>b.close))/Math.min(...w.map(b=>b.close))-1)*100;
 const m9=p.ma[9][i],old9=p.ma[9][i-5],ret5=(b.close/c[i-5].close-1)*100;
 if(closeWidth>6||b.close/w[0].close<.97||high/low-1>.10||w.some(b=>(b.high/b.low-1)>.05)||m9==null||old9==null||Math.abs(m9/old9-1)>.025||ret5< -1||id==='QUIET_FIB'&&!declining){out.reason+=` Biên close ${closeWidth.toFixed(1)}%; RVOL median cuối/đầu ${trend.toFixed(2)}×. Nền/giá hoặc nhịp co chưa đạt.`;return out;}
 // All anchors predate the quiet segment. No current/future swing can redraw its floor.
 let floor:number|null=null,zoneHigh:number|null=null,known:number|null=null,basis='';
 if(id==='QUIET_RANGE'){
  for(const scale of ['MEDIUM','SHORT'] as const){const r=rangeAt(c,start,scale);if(r&&r.knownAt<start){floor=r.low;zoneHigh=r.low+(r.high-r.low)*.35;known=r.knownAt;basis=`Range ${scale}, test ${r.lowTouches}/${r.highTouches}`;break;}}
  const priorHigh=Math.max(...c.slice(Math.max(0,start-120),start).map(b=>b.high));if(b.close>priorHigh*.85)return {...out,reason:out.reason+' Chưa có bối cảnh giảm≥15% so đỉnh120 trước nền; không ép nhãn tích lũy đáy Wyckoff.'};
 }else{
  const zz=significantZigZag(c.slice(0,start),smcSwingFraction(p)).filter(x=>x.i<x.confirmedI),h=zz.filter(x=>x.kind==='H').at(-1),l=zz.filter(x=>x.kind==='L').at(-1);
  if(h&&l&&h.price>l.price){floor=l.price;zoneHigh=h.price-.618*(h.price-l.price);known=Math.max(7,h.confirmedI,l.confirmedI);basis=`SMC${smcSwingPercent(p)}% L ${l.price.toFixed(0)}, H ${h.price.toFixed(0)}, Fib0.618=H−0.618(H−L)`;}
 }
 if(floor==null||zoneHigh==null||known==null||zoneHigh<=floor)return {...out,reason:out.reason+' Chưa có cấu trúc xác nhận trước nền; không dùng hộp tham chiếu để giả trading range/Fib.'};
 const location=(b.close-floor)/(zoneHigh-floor),invalidation=floor-Math.max(atr*.25,floor*.005);
 if(b.close<floor||b.close>zoneHigh||w.some(x=>x.close<floor||x.close>zoneHigh||x.low<=invalidation))return {...out,reason:out.reason+` Giá/nền chưa giữ trong ${floor.toFixed(0)}–${zoneHigh.toFixed(0)} hoặc đã thủng biên.`};
 const stop=Math.min(floor,low)-Math.max(atr*.25,floor*.005),quiet:QuietEvidence={lowRun:run,runCapped:run===60,baseBars:n,startTime:c[start].time,endTime:b.time,rvol:rv,medianRvol:median(ratios),volumeTrend:trend,declining,floor,ceiling:high,zoneHigh,location,closeWidthPct:closeWidth,structureKnownTime:c[known].time,basis};
 return {...out,buy:true,anchor:floor,stop,quiet,preparedAt:i,invalidation,reason:`QB-1 ${basis}: ${run}${run===60?'+':''} phiên RVOL≤0.8; hiện ${rv.toFixed(2)}×, median ${quiet.medianRvol.toFixed(2)}×, cuối3/đầu3 ${trend.toFixed(2)}× (${declining?'co dần':'chưa co dần'}). Nền${n} phiên, biên close ${closeWidth.toFixed(1)}%, giá trong vùng ${floor.toFixed(0)}–${zoneHigh.toFixed(0)}; vị trí ${(location*100).toFixed(0)}% từ đáy lên biên vùng. CHUẨN BỊ: chờ vượt đỉnh nền ${high.toFixed(0)} với RVOL≥1.3 trong10 phiên, không mua vì volume thấp. Low≤${invalidation.toFixed(0)} thì hủy; không định danh nhà đầu tư.`};
}
export function quietMembership(p:FramePack,i:number,id:QuietId):QuietRead{let m=memo.get(p);if(!m){m=new Map();memo.set(p,m);}const key=id+':'+i;if(!m.has(key))m.set(key,compute(p,i,id));return m.get(key)!;}
export function quietExecution(p:FramePack,i:number,id:QuietId):QuietRead{
 const current=quietMembership(p,i,id),c=p.candles,b=c[i],prev=c[i-1],rv=b?priorRvol(p,i):null,none={...current,buy:false};
 if(p.frame!=='D'||!b||!prev||i<120||current.sell||rv==null||rv<1.3||b.close<=b.open||b.close<=prev.close||b.high<=b.low||(b.close-b.low)/(b.high-b.low)<.65)return none;
 for(let k=i-1;k>=Math.max(119,i-10);k--){const past=quietMembership(p,k,id),q=past.quiet;if(!past.buy||!q||past.stop==null||past.invalidation==null)continue;
  if(b.close<=q.ceiling||b.close>q.ceiling*1.03||prev.close>q.ceiling||c.slice(k+1,i).some(b=>b.close>q.ceiling)||c.slice(k+1,i+1).some(b=>b.low<=past.invalidation!))continue;
  return {...past,buy:true,sell:false,anchor:q.ceiling,reason:`QB-1: nền RVOL thấp ${q.lowRun} phiên từ ${i-k} phiên trước → vượt ${q.ceiling.toFixed(0)} với RVOL ${rv.toFixed(2)}×. Giữ biên/SL gốc ${past.stop.toFixed(0)}. Đây là kích hoạt mô phỏng sau chuẩn bị, không xác nhận tổ chức gom hàng; ticket Scanner là lớp riêng.`};
 }
 return none;
}
