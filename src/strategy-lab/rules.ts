import {liquidity20} from '../liquidity';
import {VSA_BEAR_RISK_ID,vsaBearRisk} from './vsa-sequence';
import {isTechnicalState,technicalPriceState} from './technical-states';
import {isIchimokuAlpha,ichimokuAlpha} from './ichimoku-alpha';
import {isCandleState,isMonthlyCandleState,candleState} from './candle-state';
import {confirmSupplyTest} from './vsa-test';
import {quietExecution} from './quiet-base';
import {risingBaseExecution} from './rising-base';
import {dryupExecution} from './wyckoff-dryup';
import type {Candle} from '../quant/types';
import type {Settings} from '../model';
import {prepareFrame} from '../research';
import type {FramePack,RuleSignal} from '../research';
import {SMART_PRESETS,SMART_CONTEXT,SMART_WATCH,D_ONLY_SMART,isVsaSequence,vsaReadAt,smartRule,smartClock,smartInputStamp} from '../smart-filters';
import type {SmartId,SmartFrame,SmartEnvironment} from '../smart-filters';
import {closedDaily} from '../money-flow/pack';
import {closedFrameSeries} from '../hold/technical.mjs';
import {resample} from '../quant/indicators';
import {vnDateFromUnix} from '../quant/dates';
export const STRATEGY_VERSION='SMART-2.9';
export const STRATEGY_GROUPS=['Xu hướng / hồi','Breakout / co biến động','Phân kỳ / đảo chiều','Đa khung / Ichimoku','Nền đáy / Wyckoff','VSA / giá và khối lượng'] as const;
export function strategyGroup(id:SmartId){return id.startsWith('VSA_')?STRATEGY_GROUPS[5]:id==='RISING_BASE'?STRATEGY_GROUPS[1]:id.startsWith('WYCKOFF_')||id==='QUIET_RANGE'||id==='QUIET_FIB'?STRATEGY_GROUPS[4]:/^(DIV|BASE_(RSI|MACD|MFI|CMF))/.test(id)?STRATEGY_GROUPS[2]:id==='BASE_WYCKOFF'?STRATEGY_GROUPS[4]:id==='BASE_ICHIMOKU'||id.startsWith('DG')||id.startsWith('ICHI')||id==='W_TREND_D_TEST'?STRATEGY_GROUPS[3]:/BB|BREAK|NR7|DONCHIAN|SQUEEZE/.test(id)?STRATEGY_GROUPS[1]:STRATEGY_GROUPS[0];}
const key=(t:number)=>Math.floor((t+7*3600)/86400);
export interface RuleContext {settings:Settings;daily:Candle[];d:FramePack;w:FramePack;m:FramePack;wIndex:number[];mIndex:number[];dayBench:Map<number,number>;weekBench:Map<number,number>}
function availableIndices(n:number,available:number[]){let j=-1;return Array.from({length:n},(_,i)=>{while(j+1<available.length&&available[j+1]<=i)j++;return j;});}
export function createRuleContext(daily:Candle[],benchmark:Candle[],s:Settings,packs?:Record<'D'|'W'|'M',FramePack>,clock=Date.now()):RuleContext{
 const wg=closedFrameSeries(daily,'W',clock),mg=closedFrameSeries(daily,'M',clock);
 // Reused packs can include the final incomplete aggregate; selecting by time prevents early release.
 const w=packs?.W??prepareFrame(wg.bars,'W',s),m=packs?.M??prepareFrame(mg.bars,'M',s);
 const index=(p:FramePack,g:{bars:Candle[];available:number[]})=>{const byTime=new Map(p.candles.map((b,i)=>[b.time,i]));return availableIndices(daily.length,g.available).map(i=>i<0?-1:byTime.get(g.bars[i].time)??-1);};
 return {settings:s,daily,d:packs?.D??prepareFrame(daily,'D',s),w,m,wIndex:index(w,wg),mIndex:index(m,mg),dayBench:new Map(benchmark.map(b=>[key(b.time),b.close])),weekBench:new Map(resample(benchmark,'week').map(b=>[key(b.time),b.close]))};
}
export function rsAt(p:FramePack,i:number,bm:Map<number,number>,n=20){if(i<n)return null;for(let j=i-n;j<=i;j++)if(!bm.has(key(p.candles[j].time)))return null;const a=bm.get(key(p.candles[i-n].time))!,b=bm.get(key(p.candles[i].time))!;return (p.candles[i].close/p.candles[i-n].close/(b/a)-1)*100;}
export function environmentAt(ctx:RuleContext,i:number,frame:SmartFrame):SmartEnvironment{
 const p=frame==='D'?ctx.d:ctx.w,j=frame==='D'?i:ctx.wIndex[i],wi=ctx.wIndex[i],w=ctx.w;
 const known=wi>=50&&w.ma[20][wi]!=null&&w.ma[50][wi]!=null&&w.ma[20][wi-3]!=null;
 return {config:ctx.settings,tolerance:ctx.settings.dgTolerance,rs20:rsAt(p,j,frame==='D'?ctx.dayBench:ctx.weekBench),weeklyBull:known?w.candles[wi].close>w.ma[20][wi]!&&w.ma[20][wi]!>w.ma[50][wi]!&&w.ma[20][wi]!>=w.ma[20][wi-3]!:undefined};
}
export function ruleMembershipAt(ctx:RuleContext,i:number,id:SmartId,frame:SmartFrame):RuleSignal{
 if(frame==='W'&&D_ONLY_SMART.has(id))return {ready:false,buy:false,sell:false,anchor:null,stop:null,reason:'Bộ lọc này dùng ngữ cảnh ngày D.'};
 if(isTechnicalState(id))return technicalPriceState(ctx,i,id,frame);
 if(isIchimokuAlpha(id))return ichimokuAlpha(ctx,i,id);
 if(isCandleState(id)){
  const monthly=isMonthlyCandleState(id),p=monthly?ctx.m:frame==='W'?ctx.w:ctx.d;
  const index=monthly?ctx.mIndex[i]:frame==='W'?ctx.wIndex[i]:i;
  return candleState(p.candles,index??-1,id);
 }
 if(!id.startsWith('DG_')){const p=frame==='D'?ctx.d:ctx.w,j=frame==='D'?i:ctx.wIndex[i];return smartRule(p,j,id,environmentAt(ctx,i,frame));}
 const tf=id.slice(-1),p=tf==='D'?ctx.d:tf==='W'?ctx.w:ctx.m,j=tf==='D'?i:tf==='W'?ctx.wIndex[i]:ctx.mIndex[i],b=ctx.daily[i],prev=ctx.daily[i-1];
 const lines=[p.dg65,p.dg129].filter(arr=>j>=1&&arr[j]!=null&&arr[j-1]!=null),ready=!!b&&!!prev&&lines.length>0;
 const hit=ready?lines.find(arr=>arr[j]!>=arr[j-1]!*.995&&b.low>=arr[j]!*.975&&b.low<=arr[j]!*1.025&&b.close>=arr[j]!&&b.close<=arr[j]!*1.025&&b.close>b.open&&b.close>=prev.close&&(b.high===b.low||(b.close-b.low)/(b.high-b.low)>=.55)):undefined;
 const anchor=hit?.[j]??null,sell=ready&&lines.every(arr=>b.close<arr[j]!*.975&&prev.close<arr[j]!*.975);
 return {ready,buy:!!hit&&!sell,sell,anchor,stop:anchor!=null?anchor*.975:null,reason:`DG ${tf}: nến D test đường ${anchor?.toFixed(0)??'N/A'} từ kỳ đã khả dụng; dung sai2.5%; thoát2 nến D dưới tất cả đường hợp lệ−2.5%.`};
}
/** Preparation membership and an executable entry are intentionally distinct. */
export function smartExecutionAt(ctx:RuleContext,i:number,id:SmartId,frame:SmartFrame,current=ruleMembershipAt(ctx,i,id,frame)):RuleSignal{
 if(SMART_CONTEXT.has(id))return {...current,buy:false,sell:false};
 if(isVsaSequence(id)){
  if(frame!=='D')return current;
  const read=vsaReadAt(ctx.d,i,id);
  return {...read,buy:read.trigger};
 }
 if(id==='VSA_TEST')return frame==='D'?confirmSupplyTest(ctx.d,i,current):current;
 if(id==='QUIET_RANGE'||id==='QUIET_FIB'){const p=frame==='D'?ctx.d:ctx.w,j=frame==='D'?i:ctx.wIndex[i];return quietExecution(p,j,id);}
 if(id==='RISING_BASE'){const p=frame==='D'?ctx.d:ctx.w,j=frame==='D'?i:ctx.wIndex[i];return risingBaseExecution(p,j);}
 if(id==='WYCKOFF_DRYUP'){const p=frame==='D'?ctx.d:ctx.w,j=frame==='D'?i:ctx.wIndex[i];return dryupExecution(p.candles,j);}
 if(!SMART_WATCH.has(id))return current;
 const p=frame==='D'?ctx.d:ctx.w,j=frame==='D'?i:ctx.wIndex[i],b=p.candles[j];if(!b||j<20)return {...current,buy:false};
 const v=p.candles.slice(j-20,j).reduce((s,x)=>s+x.volume,0)/20,rv=v>0?b.volume/v:0,green=b.close>b.open&&b.close>p.candles[j-1].close;
 // Reuse the same membership rule for each historical preparation, without calling the whole live engine.
 let chosen:RuleSignal|null=null,top:number|null=null;
 for(let k=j-1;green&&rv>=1.2&&k>=Math.max(20,j-10);k--){
  // For W use the daily availability index, rather than the end timestamp of a holiday-short week.
  const available=frame==='D'?k:ctx.wIndex.findIndex(v=>v===k);if(available<0)continue;
  const past=ruleMembershipAt(ctx,available,id,frame);if(!past.buy)continue;
  const high=Math.max(...p.candles.slice(Math.max(0,k-5),k+1).map(x=>x.high));
  if(b.close>high&&p.candles[j-1].close<=high&&past.stop!=null&&p.candles.slice(k+1,j+1).every(x=>x.close>past.stop!)){chosen=past;top=high;break;}
 }
 return {...current,...(chosen?.oscillator?{oscillator:chosen.oscillator}:{}),ready:current.ready||!!chosen,buy:!!chosen&&!current.sell,anchor:top,stop:chosen?.stop??current.stop,reason:`Chuẩn bị ${id} trong10 nến trước → đóng vượt đỉnh6 của nền đó với RVOL≥1.2 và nến phục hồi; không mua khi chỉ mới khớp bộ chuẩn bị.`};
}
export function eligibilityIssue(c:Candle[],i:number,s:Settings){
 if(i<249||!c[i])return 'Chưa đủ 250 nến D'
 if(c[i].volume<=0)return 'Không có giao dịch'
 if(c[i].close<s.minPrice)return 'Giá dưới ngưỡng Scanner'
 const w=c.slice(i-19,i+1)
 if(!(w.reduce((v,b)=>v+b.volume,0)/20>=s.minVol))return 'Khối lượng TB20 dưới ngưỡng'
 if(!((liquidity20(undefined,w,0).avgValue20??-1)>=s.minValue*1e6))return 'GTGD20 thiếu hoặc dưới ngưỡng'
 return null
}
export function historicalEligible(c:Candle[],i:number,s:Settings){return eligibilityIssue(c,i,s)===null}
export interface SignalTiming {signalDate:string|null;signalClose:number|null;signalAge:number|null;episodeDate:string|null;episodeClose:number|null;episodeAge:number|null;episodeTruncated:boolean;newSignal:boolean;changePct:number|null;episodeChangePct:number|null}
/** A raw technical rule hit can repeat while a simulated account is already invested.
 * Date fields describe technical evidence, never a filled order. Scan at most60 prior bars. */
export function signalTiming(ctx:RuleContext,i:number,id:SmartId,frame:SmartFrame,currentPrice=ctx.daily[i]?.close):SignalTiming {
 const weekly=!id.startsWith('DG_')&&frame==='W',j=weekly?ctx.wIndex[i]:i;
 const at=(k:number)=>weekly?ctx.wIndex.indexOf(k):k;
 const hit=(k:number)=>{const d=at(k);return d>=0&&ctx.daily[d].volume>0&&smartExecutionAt(ctx,d,id,frame).buy;};
 const none:SignalTiming={signalDate:null,signalClose:null,signalAge:null,episodeDate:null,episodeClose:null,episodeAge:null,episodeTruncated:false,newSignal:false,changePct:null,episodeChangePct:null};
 if(j<0||currentPrice==null)return none;
 let latest=j;while(latest>=Math.max(0,j-20)&&!hit(latest))latest--;
 if(latest<Math.max(0,j-20))return none;
 let first=latest;const limit=Math.max(0,latest-60);while(first>limit&&hit(first-1))first--;
 const signalDay=at(latest),episodeDay=at(first),p=weekly?ctx.w:ctx.d,close=p.candles[latest].close,episodeClose=p.candles[first].close;
 return {signalDate:vnDateFromUnix(ctx.daily[signalDay].time),signalClose:close,signalAge:i-signalDay,episodeDate:vnDateFromUnix(ctx.daily[episodeDay].time),episodeClose,episodeAge:i-episodeDay,episodeTruncated:first===limit&&first>0&&hit(first-1),newSignal:latest===j&&first===j&&signalDay===i,changePct:(currentPrice/close-1)*100,episodeChangePct:(currentPrice/episodeClose-1)*100};
}
export interface SmartReadResult extends RuleSignal {
 asOf:string;knownAt:string;stage:string;next:string;trigger:boolean;provisional:boolean;timing:SignalTiming;
 sequence?:Pick<ReturnType<typeof vsaReadAt>,'phase'|'setupDate'|'testDate'|'triggerDate'|'remaining'|'support'|'floor'|'rangeHigh'>;
}
export interface SmartSnapshot {clock:string;basis:string;reads:Record<SmartFrame,Record<SmartId,SmartReadResult>>}
const noTiming:SignalTiming={signalDate:null,signalClose:null,signalAge:null,episodeDate:null,episodeClose:null,episodeAge:null,episodeTruncated:false,newSignal:false,changePct:null,episodeChangePct:null};

function nextForRule(id:SmartId,trigger:boolean):string {
 if(SMART_CONTEXT.has(id))return 'Điều kiện quan sát. Chờ một rule kích hoạt riêng và kiểm tra R:R.';
 if(id==='VSA_TEST')return trigger?'Kiểm tra ticket và khoảng cách đến đáy test.':'Chờ đóng vượt đỉnh test với RVOL ≥1.2× trong 3 phiên. Chạm đáy test thì hủy.';
 if(id==='QUIET_RANGE'||id==='QUIET_FIB')return trigger?'Đã vượt nền có volume; kiểm tra ticket hiện hành.':'Nền/RVOL thấp là chuẩn bị: đợi vượt đỉnh nền/RVOL≥1.3 trong10 phiên, mất biên thì hủy.';
 if(id==='RISING_BASE')return trigger?'Breakout nền đã xác nhận; kiểm tra ticket, cản thực tế và cap.':'Chờ vượt đỉnh nền với RVOL≥1.3, close≥65% biên trong10 nến; mất đáy giữ/SL gốc thì hủy.';
 if(id==='WYCKOFF_DRYUP')return trigger?'Đã có phản ứng xác nhận; chỉ xét mua khi ticket hiện hành cho phép.':'Chờ vượt đỉnh phản ứng3 nến, RVOL≥1.2 trong10 nến, còn dưới giữa nền; low thủng biên phủ định thì hủy.';
 if(SMART_WATCH.has(id))return trigger?'Đã vượt đỉnh nền6 có volume xác nhận; vẫn kiểm tra ticket hiện hành.':'Đang chuẩn bị; backtest chỉ mua sau vượt đỉnh nền6 nến, volume≥1.2× trong10 nến sau.';
 return 'Kiểm tra điều kiện rule, ticket long, phí và dư địa trước khi mua.';
}

export function buildSmartSnapshot(c:Candle[],benchmark:Candle[],s:Settings,packs?:Record<'D'|'W'|'M',FramePack>,fetchedAt=Date.now(),benchmarkFetchedAt=Date.now()):SmartSnapshot{
 const daily=closedDaily(c,fetchedAt),ctx=createRuleContext(daily,closedDaily(benchmark,benchmarkFetchedAt),s,packs,fetchedAt),i=daily.length-1;
 const reads={} as SmartSnapshot['reads'];
 const eligible=historicalEligible(daily,i,s),provisional=daily.length<c.length;
 const knownAt=daily[i]?vnDateFromUnix(daily[i].time):'N/A';
 for(const frame of ['D','W'] as const){
  reads[frame]={} as Record<SmartId,SmartReadResult>;
  for(const {id} of SMART_PRESETS){
   const rule=ruleMembershipAt(ctx,i,id,frame),execution=smartExecutionAt(ctx,i,id,frame,rule);
   const monthly=isCandleState(id)&&isMonthlyCandleState(id);
   const tf=monthly?'M':id.startsWith('DG_')?'D':frame;
   const p=tf==='M'?ctx.m:tf==='D'?ctx.d:ctx.w, j=tf==='M'?ctx.mIndex[i]:tf==='D'?i:ctx.wIndex[i];
   const asOf=p.candles[j]?vnDateFromUnix(p.candles[j].time):'N/A',shown=execution.buy?execution:rule;
   const vsa=frame==='D'&&isVsaSequence(id)?vsaReadAt(ctx.d,i,id):undefined;
   const risk=frame==='D'&&id===VSA_BEAR_RISK_ID?vsaBearRisk(ctx.d,i):undefined;
   const sequence=vsa?{phase:vsa.phase,setupDate:vsa.setupDate,testDate:vsa.testDate,triggerDate:vsa.triggerDate,remaining:vsa.remaining,support:vsa.support,floor:vsa.floor,rangeHigh:vsa.rangeHigh}:undefined;
   reads[frame][id]={...shown,buy:rule.buy&&eligible,asOf,knownAt,
    stage:risk?'RISK':SMART_CONTEXT.has(id)?'CONTEXT':execution.buy?'TRIGGER':SMART_WATCH.has(id)?'PREPARE':'TRIGGER',
    next:risk?.next??vsa?.next??nextForRule(id,execution.buy),trigger:execution.buy&&eligible,provisional,sequence,
    timing:execution.buy?signalTiming(ctx,i,id,frame,c.at(-1)?.close):noTiming,
    reason:`${tf} · ${asOf}${tf==='W'?' · tuần đã đóng':tf==='M'?' · tháng đã đóng':''}: ${shown.reason}${provisional?' · bỏ nến D hôm nay chưa chốt':''}`};
  }
 }
 return {clock:smartClock(),basis:smartInputStamp(c),reads};
}
