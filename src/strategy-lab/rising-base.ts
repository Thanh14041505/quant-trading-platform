import type {FramePack,RuleSignal} from '../research';
export const RISING_BASE_VERSION='RB-1';
export interface RisingBaseRead extends RuleSignal {baseBars:number|null;ceiling:number|null;baseLow:number|null;ma9SlopePct:number|null;volumeRatio:number|null;preparedAt:number|null;projectedTarget?:number}
const cache=new WeakMap<FramePack,Map<number,RisingBaseRead>>();
const empty=(ready=false):RisingBaseRead=>({ready,buy:false,sell:false,anchor:null,stop:null,baseBars:null,ceiling:null,baseLow:null,ma9SlopePct:null,volumeRatio:null,preparedAt:null,reason:'Chưa có nền nhích lên đủ điều kiện RB-1; không dự báo chắc chắn sắp nổ.'});
function compute(p:FramePack,i:number):RisingBaseRead {
 const c=p.candles,b=c[i];if(i<60||!b)return empty();
 const ma=p.ma[9],m20=p.ma[20],atr=p.features.atr14[i],slope=ma[i]!=null&&ma[i-5]!=null?(ma[i]!/ma[i-5]!-1)*100:null;
 const out={...empty(true),sell:m20[i]!=null&&m20[i-1]!=null&&b.close<m20[i]!&&c[i-1].close<m20[i-1]!,ma9SlopePct:slope};
 const avg=(from:number,to:number)=>c.slice(from,to).reduce((a,b)=>a+b.volume,0)/(to-from),v5=avg(i-4,i+1),prior=avg(i-24,i-4),ratio=prior>0?v5/prior:null;
 out.volumeRatio=ratio;const rise=(b.close/c[i-5].close-1)*100,up=Array.from({length:5},(_,k)=>i-k).filter(j=>ma[j]!=null&&ma[j-1]!=null&&ma[j]!>=ma[j-1]!).length;
 out.reason=`MA9 đổi5 nến ${slope?.toFixed(2)??'N/A'}%, dốc không giảm ${up}/5; giá5 nến ${rise.toFixed(2)}%; Vol5/20 trước ${ratio?.toFixed(2)??'N/A'}×. Chưa đủ nền nhích lên; không coi là bị bán ra.`;
 if(out.sell||slope==null||slope<.1||slope>2.5||up<4||rise<.3||rise>3.5||ratio==null||ratio>.9||c.slice(i-24,i+1).some(b=>b.volume<=0)||ma[i]==null||b.close<ma[i]!||b.close>ma[i]!*1.025||m20[i]==null||m20[i-5]==null||m20[i]!<m20[i-5]!*.995||atr==null)return out;
 const low3=Math.min(...c.slice(i-2,i+1).map(b=>b.low)),oldLow3=Math.min(...c.slice(i-5,i-2).map(b=>b.low));if(low3<=oldLow3)return out;
 // Longest qualifying window, never the window with the best future outcome.
 for(const n of [30,20,12]){
  const w=c.slice(i-n+1,i+1),high=Math.max(...w.map(b=>b.high)),low=Math.min(...w.map(b=>b.low)),closes=w.map(b=>b.close),width=Math.max(...closes)/Math.min(...closes)-1;
  if(width>.08||high/low-1>.12||b.close<high*.97||b.close>=high)continue;
  const localLow=Math.min(...c.slice(i-4,i+1).map(b=>b.low)),stop=localLow-Math.max(atr*.25,b.close*.003);
  return {...out,buy:true,anchor:high,stop,baseBars:n,ceiling:high,baseLow:low,preparedAt:i,reason:`Nền ${n} nến: ${low.toFixed(0)}–${high.toFixed(0)}, biên close ${(width*100).toFixed(1)}%; MA9 dốc5 nến ${slope.toFixed(2)}%, ${up}/5 không giảm; đáy3 nến nâng, Vol5/20 trước ${ratio.toFixed(2)}×. CHUẨN BỊ, không phải chắc chắn sắp tăng. Chờ đóng vượt ${high.toFixed(0)} với RVOL≥1.3 trong10 nến; low≤${stop.toFixed(0)} thì hủy.`};
 }
 return out;
}
export function risingBaseMembership(p:FramePack,i:number):RisingBaseRead {let m=cache.get(p);if(!m){m=new Map();cache.set(p,m);}let r=m.get(i);if(!r){r=compute(p,i);m.set(i,r);}return r;}
export function risingBaseExecution(p:FramePack,i:number):RisingBaseRead {
 const current=risingBaseMembership(p,i),c=p.candles,b=c[i],prev=c[i-1],none={...current,buy:false};if(!b||!prev||i<61||current.sell)return none;
 const v=c.slice(i-20,i).reduce((a,b)=>a+b.volume,0)/20,rv=v>0?b.volume/v:0,loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5;
 if(rv<1.3||loc<.65||b.close<=b.open||b.close<=prev.close)return none;
 for(let k=i-1;k>=Math.max(60,i-10);k--){const past=risingBaseMembership(p,k);if(!past.buy||past.ceiling==null||past.baseLow==null||past.stop==null)continue;const top=past.ceiling;
  if(b.close<=top||b.close>top*1.03||prev.close>top||c.slice(k+1,i).some(b=>b.close>top)||c.slice(k+1,i+1).some(b=>b.low<=past.stop!))continue;
  return {...past,buy:true,sell:false,anchor:top,projectedTarget:top+(top-past.baseLow),reason:`RB-1: nền nhích lên từ ${i-k} nến trước → vượt ${top.toFixed(0)}, RVOL ${rv.toFixed(2)}×, close ${(loc*100).toFixed(0)}% biên. SL dưới đáy giữ5 nến gốc ${past.stop.toFixed(0)}; measured move ${(top+top-past.baseLow).toFixed(0)} là DỰ PHÓNG sau breakout, không phải giá sẽ đạt. Cần kiểm tra các cản thực tế và R:R.`};
 }
 return none;
}
