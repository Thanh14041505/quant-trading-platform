import type {Candle} from './quant/types';
import {analyzeSmc} from './quant/smc';
import type {SmcSwingConfig} from './quant/smc-config';
export type AccumulationState='BASE'|'RECENT_BREAKOUT'|'BROKEN'|'NO_BASE'|'NO_DATA';
export interface AccumulationRead {state:AccumulationState;matched:boolean;days:number;tier:'SHORT'|'ESTABLISHED'|null;basis:'MA9'|'MA9_MA20'|null;ma20Flat:boolean;fibContext:'DISCOUNT'|'OUTSIDE_ZONE'|'UNKNOWN';startTime:number|null;endTime:number|null;breakoutAge:number|null;floor:number|null;ceiling:number|null;swingLow:number|null;swingHigh:number|null;fib618:number|null;ma9DriftPct:number|null;ma20DriftPct:number|null;flatRatio:number|null;bodyBandPct:number|null;closeBandPct:number|null;maxBodyPct:number|null;maxRangePct:number|null;zoneRatio:number|null;extended:boolean;reason:string}
export const ACCUMULATION_NAMES:Record<AccumulationState,string>={BASE:'Đang giữ nền',RECENT_BREAKOUT:'Vừa rời nền',BROKEN:'Đã mất nền',NO_BASE:'Chưa có nền đạt tiêu chí',NO_DATA:'Thiếu lịch sử'};
/** Quiet contiguous candles around MA9 inside the confirmed SMC discount zone. MA20 is optional. */
export function accumulationRead(c:Candle[],currentSmc?:ReturnType<typeof analyzeSmc>,config?:SmcSwingConfig):AccumulationRead {
 const empty:AccumulationRead={state:'NO_DATA',matched:false,days:0,tier:null,basis:null,ma20Flat:false,fibContext:'UNKNOWN',startTime:null,endTime:null,breakoutAge:null,floor:null,ceiling:null,swingLow:null,swingHigh:null,fib618:null,ma9DriftPct:null,ma20DriftPct:null,flatRatio:null,bodyBandPct:null,closeBandPct:null,maxBodyPct:null,maxRangePct:null,zoneRatio:null,extended:false,reason:'Cần ít nhất 60 nến lịch sử cho góc nhìn nền.'};
 if(c.length<60)return empty;
 const sums=[0];for(const b of c)sums.push(sums.at(-1)!+b.close);
 const ma=(i:number,p:number)=>i>=p-1?(sums[i+1]-sums[i+1-p])/p:null;
 const flat=c.map((b,i)=>{const m9=ma(i,9);return m9!=null&&Math.abs(b.close/m9-1)<=.035;});
 let best:AccumulationRead|null=null;
 for(let age=0;age<=5;age++){
  const end=c.length-1-age;if(end<59)continue;
  if(flat.slice(end-5,end+1).filter(Boolean).length<5||Math.abs(c[end].close/ma(end,9)!-1)>.035||Math.abs(ma(end,9)!/ma(end-5,9)!-1)>.025)continue;
  // Fib belongs to the pre-breakout prefix; absent structure remains N/A.
  const smc=age===0&&currentSmc?currentSmc:analyzeSmc(c.slice(0,end+1),config);
  const rawFib=smc.fib618,mid=smc.fib500,span=mid!=null&&rawFib!=null?(mid-rawFib)/.118:0;
  const validFib=mid!=null&&rawFib!=null&&span>0&&mid-span*.5>0;
  const low=validFib?mid!-span*.5:null,high=validFib?mid!+span*.5:null,fib=validFib?rawFib:null;
  if(!validFib)continue;
  for(let days=Math.min(120,end-13);days>=6;days--){
   const start=end-days+1,window=c.slice(start,end+1),closes=window.map(b=>b.close),floor=Math.min(...window.map(b=>b.low)),ceiling=Math.max(...window.map(b=>b.high));
   const flatCount=flat.slice(start,end+1).filter(Boolean).length,flatRatio=flatCount/days;
   const fast=Array.from({length:days},(_,j)=>ma(start+j,9)!);
   const zoneRatio=window.filter(b=>Math.min(b.open,b.close)>=low!*.98&&Math.max(b.open,b.close)<=fib!*1.02).length/days;
   const bodies=window.map(b=>Math.abs(b.close/b.open-1)*100),ranges=window.map(b=>(b.high/b.low-1)*100),sortedBodies=[...bodies].sort((a,b)=>a-b),sortedRanges=[...ranges].sort((a,b)=>a-b);
   const bodyBandPct=(Math.max(...window.map(b=>Math.max(b.open,b.close)))/Math.min(...window.map(b=>Math.min(b.open,b.close)))-1)*100,closeBandPct=(Math.max(...closes)/Math.min(...closes)-1)*100,maxBodyPct=Math.max(...bodies),maxRangePct=Math.max(...ranges);
   // No volatile bar can be hidden inside an 80% hit ratio. Count only a contiguous quiet segment.
   const jumps=window.slice(1).some((b,j)=>Math.abs(b.close/window[j].close-1)>.03||Math.abs(b.open/window[j].close-1)>.02);
   if(Math.min(window[0].open,window[0].close)<low!*.98||Math.max(window[0].open,window[0].close)>fib!*1.02||bodyBandPct>4||closeBandPct>3||maxBodyPct>2.5||maxRangePct>5||sortedBodies[Math.floor(days/2)]>1.2||sortedRanges[Math.floor(days/2)]>3.5||jumps||zoneRatio<.8||c[end].close<low!*.98||c[end].close>fib!*1.02)continue;
   if(Math.max(...fast)/Math.min(...fast)-1>.035||Math.abs(ma(end,9)!/ma(start,9)!-1)>.035||flatCount<Math.max(6,Math.ceil(days*.8))||Math.max(...closes)/Math.min(...closes)-1>(days<15?.10:.12))continue;
   const last=c.at(-1)!,broken=last.close<floor*.985;
   const left=c.slice(end+1),breakout=age>0&&left.some(b=>b.close>ceiling*1.005)&&last.close>ceiling*1.005&&left.every(b=>b.close>=floor*.985);
   if(age>0&&!broken&&!breakout)continue;
   const m9=ma(end,9)!,m20=ma(end,20)!,d9=(m9/ma(end-5,9)!-1)*100,d20=(m20/ma(end-10,20)!-1)*100;
   const ma20Flat=Math.abs(d20)<=2&&Math.abs(m9/m20-1)<=.025&&Math.abs(c[end].close/m20-1)<=.035;
   const fibContext='DISCOUNT' as const;
   const state:AccumulationState=broken?'BROKEN':age===0?'BASE':'RECENT_BREAKOUT';
   const read:AccumulationRead={state,matched:state==='BASE'||state==='RECENT_BREAKOUT',days,tier:days<15?'SHORT':'ESTABLISHED',basis:ma20Flat?'MA9_MA20':'MA9',ma20Flat,fibContext,startTime:c[start].time,endTime:c[end].time,breakoutAge:breakout?c.length-(end+1+left.findIndex(b=>b.close>ceiling*1.005)):null,floor,ceiling,swingLow:low,swingHigh:high,fib618:fib,ma9DriftPct:d9,ma20DriftPct:d20,flatRatio,bodyBandPct,closeBandPct,maxBodyPct,maxRangePct,zoneRatio,extended:breakout&&last.close/ceiling-1>.05,
    reason:`${days<15?'Nền ngắn':'Nền dài'} ${days} phiên liền mạch · thân giá trong biên ${bodyBandPct.toFixed(1)}%, đóng cửa ${closeBandPct.toFixed(1)}% · MA9 phẳng / bám MA9 ${Math.round(flatRatio*100)}%. Vùng đáy–Fibo 0.618 phủ ${Math.round(zoneRatio*100)}% thân nến (dung sai 2%). MA20 ${ma20Flat?'đồng thuận':'chưa phẳng, không bắt buộc'}. ${state==='BASE'?'Chờ vượt đỉnh nền với cầu/volume; chưa tự là lệnh mua.':state==='BROKEN'?'Đã mất đáy nền: không còn thuộc bộ lọc.':'Nền đã kết thúc trước cú bật; không coi giá hiện tại vẫn đang tích lũy.'}`};
   if(!best||read.days>best.days||read.days===best.days&&(read.endTime ?? 0)>(best.endTime ?? 0))best=read;
   break;
  }
 }
 return best??{...empty,state:'NO_BASE',reason:'Chưa có ít nhất 6 phiên liền mạch đủ yên, MA9 đi ngang và thân nến trong vùng đáy–Fibo 0.618. Thiếu cấu trúc Fib cũng chưa xác nhận nền; MA20 không bắt buộc.'};
}
