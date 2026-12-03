import {vnDateFromUnix} from './quant/dates';
import {sma} from './quant/math';
import type {Candle} from './quant/types';

export const SHORT_BASE_MIN_RVOL=1.3;
export const SHORT_BASE_MIN_CLOSE_LOCATION=.65;
export const SHORT_BASE_MAX_AGE=5;
const MAX_DAYS=8,MIN_DAYS=4,REFERENCE=20;

export type ShortBaseState='NO_DATA'|'NO_BASE'|'PREPARE'|'UNCONFIRMED'|'BREAKOUT'|'FAILED';
export type ShortBaseForm='AROUND_MA9'|'BELOW_MA9';
export const SHORT_BASE_NAMES:Record<ShortBaseState,string>={
 NO_DATA:'Thiếu dữ liệu',NO_BASE:'Chưa có nền ngắn',PREPARE:'Đang giữ nền ngắn',
 UNCONFIRMED:'Vượt đỉnh, chờ xác nhận',BREAKOUT:'Đã xác nhận vượt nền',FAILED:'Nền đã mất hiệu lực',
};
export const SHORT_BASE_FORMS:Record<ShortBaseForm,string>={AROUND_MA9:'Co quanh MA9',BELOW_MA9:'Co cung dưới MA9'};

export interface ShortBaseRead {
 state:ShortBaseState;
 matched:boolean;
 context:'TREND'|'RECOVERY'|null;
 form:ShortBaseForm|null;
 days:number;
 asOfTime:number|null;
 startTime:number|null;
 endTime:number|null;
 knownAt:number|null;
 triggerAt:number|null;
 resolutionAt:number|null;
 evidenceAt:number|null;
 floor:number|null;
 ceiling:number|null;
 invalidationPrice:number|null;
 ma9:number|null;
 ma9SlopePct:number|null;
 ma9GapChangePct:number|null;
 nearMa9Ratio:number|null;
 closeBandPct:number|null;
 bandPct:number|null;
 rangeRatio:number|null;
 volumeRatio:number|null;
 rvol:number|null;
 closeLocation:number|null;
 extensionPct:number|null;
 extended:boolean;
 reason:string;
}

interface WindowRead {
 context:'TREND'|'RECOVERY';
 form:ShortBaseForm;
 days:number;
 startTime:number;
 endTime:number;
 floor:number;
 ceiling:number;
 ma9:number;
 ma9SlopePct:number;
 ma9GapChangePct:number;
 nearMa9Ratio:number;
 closeBandPct:number;
 bandPct:number;
 rangeRatio:number;
 volumeRatio:number;
}

const mean=(xs:number[])=>xs.reduce((sum,x)=>sum+x,0)/xs.length;
const median=(xs:number[])=>{
 const sorted=[...xs].sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);
 return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
};
const pct=(a:number,b:number)=>100*(a/b-1);
const price=(value:number)=>Math.round(value).toLocaleString('vi-VN');
const tr=(bar:Candle,prevClose:number)=>Math.max(bar.high-bar.low,Math.abs(bar.high-prevClose),Math.abs(bar.low-prevClose))/prevClose;
const valid=(bar:Candle)=>Number.isFinite(bar.time)&&bar.time>0&&bar.time<=8640000000000&&
 [bar.open,bar.high,bar.low,bar.close,bar.volume].every(Number.isFinite)&&bar.low>0&&
 bar.low<=Math.min(bar.open,bar.close)&&bar.high>=Math.max(bar.open,bar.close)&&bar.volume>=0;

function empty(state:'NO_DATA'|'NO_BASE',asOfTime:number|null,reason:string):ShortBaseRead{
 return {state,matched:false,context:null,form:null,days:0,asOfTime,startTime:null,endTime:null,knownAt:null,triggerAt:null,
  resolutionAt:null,evidenceAt:null,floor:null,ceiling:null,invalidationPrice:null,ma9:null,ma9SlopePct:null,
  ma9GapChangePct:null,nearMa9Ratio:null,closeBandPct:null,bandPct:null,rangeRatio:null,volumeRatio:null,rvol:null,
  closeLocation:null,extensionPct:null,extended:false,reason};
}

function compression(c:readonly Candle[],start:number,end:number){
 const base=c.slice(start,end+1),reference=c.slice(start-REFERENCE,start);
 const beforeRange=median(reference.map((b,j)=>tr(b,c[start-REFERENCE-1+j].close)));
 const beforeVolume=mean(reference.map(b=>b.volume));
 return {rangeRatio:beforeRange>0?median(base.map((b,j)=>tr(b,c[start-1+j].close)))/beforeRange:null,
  volumeRatio:beforeVolume>0?mean(base.map(b=>b.volume))/beforeVolume:null};
}

function windowAt(c:readonly Candle[],closes:number[],end:number):WindowRead|null{
 const last=c[end];
 if(end<REFERENCE+MIN_DAYS||last.volume<=0)return null;
 const ma9=sma(closes,9,end)!,ma9SlopePct=pct(ma9,sma(closes,9,end-5)!);
 const lastGap=pct(last.close,ma9);
 if(ma9SlopePct< -6||ma9SlopePct>3.5||Math.abs(lastGap)>2.5)return null;
 const ma20=sma(closes,20,end)!;
 const trend=last.close>=ma20&&ma20>=sma(closes,20,end-5)!;
 for(let days=MAX_DAYS;days>=MIN_DAYS;days--){
  const start=end-days+1;
  if(start<=REFERENCE)continue;
  const base=c.slice(start,end+1),drift=pct(last.close,base[0].close);
  const closeBandPct=pct(Math.max(...base.map(b=>b.close)),Math.min(...base.map(b=>b.close)));
  const floor=Math.min(...base.map(b=>b.low)),ceiling=Math.max(...base.map(b=>b.high)),bandPct=pct(ceiling,floor);
  if(closeBandPct>4.5||bandPct>7||drift< -2||base.some(b=>b.volume<=0||Math.abs(pct(b.close,b.open))>3||pct(b.high,b.low)>6))continue;
  const gaps=base.map((b,j)=>pct(b.close,sma(closes,9,start+j)!));
  const nearMa9Ratio=gaps.filter(gap=>Math.abs(gap)<=2.5).length/days,ma9GapChangePct=lastGap-gaps[0];
  const {rangeRatio,volumeRatio}=compression(c,start,end);
  if(rangeRatio==null||volumeRatio==null||rangeRatio>.85)continue;
  const around=ma9SlopePct>= -4.5&&nearMa9Ratio>=.75;
  const below=ma9SlopePct<0&&gaps.every(gap=>gap<0)&&gaps[0]>= -6&&ma9GapChangePct>=1.5&&
   closeBandPct<=2.5&&rangeRatio<=.65&&volumeRatio<=.75&&drift>= -1;
  if(!around&&!below)continue;
  return {context:around&&trend?'TREND':'RECOVERY',form:around?'AROUND_MA9':'BELOW_MA9',days,
   startTime:base[0].time,endTime:last.time,floor,ceiling,ma9,ma9SlopePct,ma9GapChangePct,
   nearMa9Ratio,closeBandPct,bandPct,rangeRatio,volumeRatio};
 }
 return null;
}

function follow(c:readonly Candle[],end:number,base:WindowRead):ShortBaseRead{
 const last=c.at(-1)!;
 let state:ShortBaseState='PREPARE',triggerAt:number|null=null,resolutionAt:number|null=null;
 let evidenceIndex=c.length-1,invalidationPrice=base.floor;
 for(let i=end+1;i<c.length;i++){
  const bar=c[i];
  if(bar.volume===0)continue;
  if(bar.close<invalidationPrice){state='FAILED';resolutionAt=bar.time;evidenceIndex=i;break;}
  if(triggerAt!==null)continue;
  if(bar.close<=base.ceiling){state='PREPARE';continue;}
  state='UNCONFIRMED';
  const rvol=mean(c.slice(i-REFERENCE,i).map(b=>b.volume));
  const location=bar.high>bar.low?(bar.close-bar.low)/(bar.high-bar.low):null;
  if(rvol<=0||bar.volume/rvol<SHORT_BASE_MIN_RVOL||location===null||location<SHORT_BASE_MIN_CLOSE_LOCATION)continue;
  state='BREAKOUT';triggerAt=bar.time;resolutionAt=bar.time;evidenceIndex=i;invalidationPrice=base.ceiling;
 }
 const evidence=c[evidenceIndex],avgVolume=mean(c.slice(evidenceIndex-REFERENCE,evidenceIndex).map(b=>b.volume));
 const rvol=avgVolume>0?evidence.volume/avgVolume:null;
 const closeLocation=evidence.high>evidence.low?(evidence.close-evidence.low)/(evidence.high-evidence.low):null;
 const extensionPct=Math.max(0,pct(last.close,base.ceiling));
 const reason=state==='FAILED'?`Đóng dưới ${price(invalidationPrice)} VNĐ${triggerAt?' sau khi đã vượt nền':' tại đáy nền'}. Chờ hình thành nền mới.`:
  state==='BREAKOUT'?`Đã đóng trên ${price(base.ceiling)} VNĐ với khối lượng đạt và đóng khỏe. Đóng lại dưới đỉnh nền thì mất xác nhận.`:
  state==='UNCONFIRMED'?`Giá đã đóng trên ${price(base.ceiling)} VNĐ. Chờ RVOL ≥${SHORT_BASE_MIN_RVOL} và giá đóng trong 35% phía trên nến.`:
  `${SHORT_BASE_FORMS[base.form]} trong ${base.days} phiên. Theo dõi đóng trên ${price(base.ceiling)} VNĐ với RVOL ≥${SHORT_BASE_MIN_RVOL}. Đóng dưới ${price(base.floor)} VNĐ thì hủy.`;
 return {...base,state,matched:state!=='FAILED',asOfTime:last.time,knownAt:base.endTime,triggerAt,resolutionAt,evidenceAt:evidence.time,
  invalidationPrice,rvol,closeLocation,extensionPct,extended:state!=='FAILED'&&extensionPct>3,reason};
}

/** Pass only closed D candles. The selected index and every decision use no bars after it. */
export function shortBaseRead(candles:readonly Candle[],i=candles.length-1):ShortBaseRead{
 const candleAt=candles[i],asOfTime=candleAt&&Number.isFinite(candleAt.time)?candleAt.time:null;
 if(!Number.isInteger(i)||i<REFERENCE+MIN_DAYS||i>=candles.length){
  return empty('NO_DATA',asOfTime,'Cần ít nhất 25 nến D đã chốt để so độ co với 20 phiên trước nền.');
 }
 const c=candles.slice(Math.max(0,i-(REFERENCE+MAX_DAYS+SHORT_BASE_MAX_AGE+1)),i+1);
 if(c.some((bar,j)=>!valid(bar)||(j>0&&vnDateFromUnix(bar.time)<=vnDateFromUnix(c[j-1].time)))){
  return empty('NO_DATA',asOfTime,'Cần chuỗi OHLCV hợp lệ theo thứ tự và mỗi phiên một nến.');
 }
 if(c.at(-1)!.volume<=0)return empty('NO_DATA',asOfTime,'Chưa giao dịch trong phiên chốt gần nhất.');
 const closes=c.map(b=>b.close),start=Math.max(REFERENCE+MIN_DAYS,c.length-1-SHORT_BASE_MAX_AGE);
 let before=windowAt(c,closes,start-1),out:ShortBaseRead|null=null;
 for(let end=start;end<c.length;end++){
  const next=windowAt(c,closes,end);
  if(next&&!before&&(!out||out.state==='FAILED'&&(out.resolutionAt??Infinity)<next.endTime))out=follow(c,end,next);
  before=next;
 }
 if(out)return out;
 const close4=closes.slice(-MIN_DAYS),lastClose=closes.at(-1)!,end=c.length-1;
 const width=pct(Math.max(...close4),Math.min(...close4));
 const {rangeRatio,volumeRatio}=compression(c,end-MIN_DAYS+1,end);
 const gap=pct(lastClose,sma(closes,9,end)!);
 return empty('NO_BASE',asOfTime,`Chưa có nền 4–8 phiên đang theo dõi. Bốn phiên gần nhất có biên đóng ${width.toFixed(2)}%, giá chênh MA9 ${gap.toFixed(2)}%, độ co biên ${rangeRatio?.toFixed(2)??'—'}× và khối lượng ${volumeRatio?.toFixed(2)??'—'}× so với 20 phiên trước đoạn đó.`);
}
