import {sessionClose} from './session-clock.mjs';
import {boardFor,limitsFor,priceTicket} from './entry-pricing';
import {smcSwingFraction,smcSwingPercent} from './quant/smc-config';
import type {SmcSwingConfig} from './quant/smc-config';
import type {QuietEvidence} from './strategy-lab/quiet-base';
import {closedDaily} from './money-flow/pack';
import {closedFrameSeries} from './hold/technical.mjs';
import {divergenceQuality,activeDivergences,DIVERGENCE_VERSION} from './quant/divergence-policy';
export {activeDivergences} from './quant/divergence-policy';
import {detectEarlyDivergences,readEarlyDivergencesAt} from './quant/early-divergence';
import type {EarlyDivergenceRead} from './quant/early-divergence';
import {targetLevel,confirmedHighTargets,recentRejection,supplyRejections} from './trade-structure';
import {rangeAt,rangeEvent} from './money-flow/range';
import type {Scale} from './money-flow/range';
import type {Candle} from './quant/types';
import {computeFeatures,resample} from './quant/indicators';
import type {Features} from './quant/indicators';
import {sma,rollingMax,rollingMin} from './quant/math';
import {computeTf} from './quant/ichimoku';
import type {IchiConfig} from './quant/ichimoku';
import {bandRead} from './technical';
import type {Frame,Level} from './technical';
import {significantZigZag} from './quant/smc';
import {vnDateFromUnix} from './quant/dates';
import type {Settings,Ticket} from './model';
import {makeLongTicket} from './execution';

export const FAMILIES=['ICHIMOKU','MA','BB','RSI','MACD','MFI','CMF','WYCKOFF','SMC','CONFLUENCE'] as const;
export type Family=typeof FAMILIES[number];
export const FAMILY_NAMES:Record<Family,string>={ICHIMOKU:'Ichimoku / Dao Găm',MA:'MA9/20/50/200',BB:'Bollinger squeeze',RSI:'Phân kỳ RSI',MACD:'Phân kỳ MACD',MFI:'Phân kỳ MFI',CMF:'Phân kỳ CMF',WYCKOFF:'Wyckoff range',SMC:'SMC swing · cấu hình chung',CONFLUENCE:'MA + Ichimoku + flow'};
export type DivKind='bull_reg'|'bull_hid'|'bear_reg'|'bear_hid';
export interface DivEvent {indicator:'RSI'|'MACD'|'MFI'|'CMF';kind:DivKind;frame:Frame;a:number;b:number;confirmedAt:number;aTime:number;bTime:number;confirmationTime:number;aPrice:number;bPrice:number;oscA:number;oscB:number;qualityVersion?:string;qualityReason?:string}
export type WyckoffPhase='ACCUMULATION_CANDIDATE'|'DISTRIBUTION_CANDIDATE'|'RANGE'|'MARKUP'|'MARKDOWN'|'UNKNOWN';
export interface WyckoffRead {phase:WyckoffPhase;low:number|null;high:number|null;startTime:number|null;event:'SPRING_CANDIDATE'|'UPTHRUST_CANDIDATE'|'SOS'|'SOW'|'NONE';flow:number|null;reason:string}
export interface SignalRead {family:Family;state:'BUY_CANDIDATE'|'WATCH'|'HOLD'|'REDUCE'|'NO_DATA';entryCondition:string;exitCondition:string;reason:string;plan:Ticket|null}
export interface FramePack {smcSwingPct?:number;frame:Frame;candles:Candle[];features:Features;ma:Record<9|20|50|200,Array<number|null>>;tenkan:Array<number|null>;kijun:Array<number|null>;dg65:Array<number|null>;dg129:Array<number|null>;cloudTop:Array<number|null>;cloudBot:Array<number|null>;divergences:DivEvent[]}
export interface FrameResearch {frame:Frame;bars:number;provisional:boolean;signals:SignalRead[];divergences:DivEvent[];divergenceBars?:number;divergenceAsOf?:number|null;earlyDivergences?:EarlyDivergenceRead[];earlyDivergenceBars?:number;earlyDivergenceAsOf?:number|null;earlyDivergenceKnownAt?:number|null;wyckoff:WyckoffRead;maTrend:string;bbSqueeze:boolean;bbBreakout:boolean;levels:Level[]}
export interface SupportTouch {i:number;time:number;price:number;kind:'SUPPORT_TEST'|'RESISTANCE_REJECT';labels:string[];pivotConfirmed:boolean;confirmedAt:number|null}
export interface Research {frames:Record<Frame,FrameResearch>;touches:SupportTouch[];divergences:DivEvent[];earlyDivergences?:EarlyDivergenceRead[];conflicts:string[]}
const mid=(high:number[],low:number[],p:number,i:number)=>{const h=rollingMax(high,p,i),l=rollingMin(low,p,i);return h==null||l==null?null:(h+l)/2;};
export function detectOscillatorDivergences(c:Candle[],osc:Array<number|null>,indicator:DivEvent['indicator'],frame:Frame,left=3,right=3,features?:Features,strict=true):DivEvent[]{
 const f=features??computeFeatures(c);
 const out:DivEvent[]=[],highs:number[]=[],lows:number[]=[];
 for(let at=left+right;at<c.length;at++){
  const b=at-right;
  for(const side of ['L','H'] as const){const value=side==='L'?c[b].low:c[b].high;
   let pivot=true;for(let k=b-left;k<=b+right;k++){if(k===b)continue;const v=side==='L'?c[k].low:c[k].high;if(side==='L'?(k<b?v<value:v<=value):(k<b?v>value:v>=value)){pivot=false;break;}}
   if(!pivot||osc[b]==null)continue;
   const pool=side==='L'?lows:highs;
   for(let j=pool.length-1;j>=0;j--){const a=pool[j],gap=b-a;if(gap<5)continue;if(gap>60)break;if(osc[a]==null)continue;
    const pa=side==='L'?c[a].low:c[a].high,pb=value,oa=osc[a]!,ob=osc[b]!;
    let kind:DivKind|null=null;
    if(side==='L'){if(pb<pa&&ob>oa)kind='bull_reg';else if(pb>pa&&ob<oa)kind='bull_hid';}
    else {if(pb>pa&&ob<oa)kind='bear_reg';else if(pb<pa&&ob>oa)kind='bear_hid';}
    if(kind){const event:DivEvent={indicator,kind,frame,a,b,confirmedAt:at,aTime:c[a].time,bTime:c[b].time,confirmationTime:c[at].time,aPrice:pa,bPrice:pb,oscA:oa,oscB:ob};const q=divergenceQuality(event,f);if(!strict||q.ok)out.push({...event,...(strict?{qualityVersion:DIVERGENCE_VERSION,qualityReason:q.reason}:{})});}
    break;
   }
   pool.push(b);
  }
 }
 return out;
}
export function prepareFrame(c:Candle[],frame:Frame,config:IchiConfig&SmcSwingConfig):FramePack {
 const features=computeFeatures(c),n=c.length;
 const ma={9:features.ma9,20:features.ma20,50:features.ma50,200:features.ma200};
 const tenkan=Array.from({length:n},(_,i)=>mid(features.high,features.low,config.tenkanPeriod,i)),kijun=Array.from({length:n},(_,i)=>mid(features.high,features.low,config.kijunPeriod,i));
 const dg65=Array.from({length:n},(_,i)=>mid(features.high,features.low,65,i)),dg129=Array.from({length:n},(_,i)=>mid(features.high,features.low,129,i));
 const cloudTop:Array<number|null>=[],cloudBot:Array<number|null>=[];
 for(let i=0;i<n;i++){const at=i-config.displacement;if(at<0){cloudTop.push(null);cloudBot.push(null);continue;}const tk=mid(features.high,features.low,config.tenkanPeriod,at),kj=mid(features.high,features.low,config.kijunPeriod,at),sb=mid(features.high,features.low,config.spanBPeriod,at);const sa=tk!=null&&kj!=null?(tk+kj)/2:null;cloudTop.push(sa!=null&&sb!=null?Math.max(sa,sb):null);cloudBot.push(sa!=null&&sb!=null?Math.min(sa,sb):null);}
 const divergences=[...detectOscillatorDivergences(c,features.rsi14,'RSI',frame,3,3,features),...detectOscillatorDivergences(c,features.macd,'MACD',frame,3,3,features),...detectOscillatorDivergences(c,features.mfi14,'MFI',frame,3,3,features),...detectOscillatorDivergences(c,features.cmf20,'CMF',frame,3,3,features)].sort((a,b)=>a.confirmedAt-b.confirmedAt);
 return {frame,smcSwingPct:smcSwingPercent(config),candles:c,features,ma,tenkan,kijun,dg65,dg129,cloudTop,cloudBot,divergences};
}
export function wyckoffAt(c:Candle[],i=c.length-1,_legacyLookback=40,scale:Scale='MEDIUM'):WyckoffRead {
 const r=rangeAt(c,i,scale),ev=rangeEvent(c,i,r);
 if(!r)return {phase:'UNKNOWN',low:null,high:null,startTime:null,event:'NONE',flow:null,reason:'Chưa có trading range đủ swing xác nhận và ≥2 lần kiểm thử mỗi biên; không ép pha Wyckoff.'};
 const bars=c.slice(Math.max(0,i-19),i+1),total=bars.reduce((s,b)=>s+b.volume,0),flow=total>0?bars.reduce((s,b)=>s+(b.high>b.low?(2*b.close-b.high-b.low)/(b.high-b.low):0)*b.volume,0)/total:null;
 const event:WyckoffRead['event']=ev;
 const phase:WyckoffPhase=c[i].close>r.high?'MARKUP':c[i].close<r.low?'MARKDOWN':'RANGE';
 return {phase,low:r.low,high:r.high,startTime:r.startTime,event,flow,reason:`${scale}: ${r.bars} nến; kiểm thử đáy/đỉnh ${r.lowTouches}/${r.highTouches}; đóng trong biên ${(r.containment*100).toFixed(0)}%. Swing có nến phải xác nhận. Spring/UTAD chỉ là ứng viên xuyên biên; chưa xác nhận pha A–E hay danh tính. Biên biết trước nến sự kiện.`};
}
export interface RuleSignal {oscillator?:string;quiet?:QuietEvidence;ready:boolean;buy:boolean;sell:boolean;reason:string;anchor:number|null;stop:number|null;projectedTarget?:number}
/** Shared rule definitions for live independent lenses and historical close-of-bar signals. */
export function ruleAt(pack:FramePack,i:number,family:Family,config:IchiConfig&SmcSwingConfig,tolerance=2):RuleSignal {
 const c=pack.candles,f=pack.features,b=c[i];if(!b||i<20)return {ready:false,buy:false,sell:false,reason:'Thiếu warm-up',anchor:null,stop:null};
 const ma9=pack.ma[9][i],ma20=pack.ma[20][i],ma50=pack.ma[50][i],ma200=pack.ma[200][i];
 const prev=c[i-1],bull=b.close>=b.open,flow=f.cmf20[i],rv=f.volMa20[i]?b.volume/f.volMa20[i]!:0;
 const near=(v:number|null)=>v!=null&&b.low<=v*(1+tolerance/100)&&b.low>=v*(1-tolerance/100)&&b.close>=v&&Math.abs(b.close/v-1)<=tolerance/100;
 const maTrend=ma20!=null&&ma50!=null&&ma20>ma50&&b.close>ma50;
 const maExit=ma9!=null&&pack.ma[9][i-1]!=null&&b.close<ma9&&prev.close<pack.ma[9][i-1]!;
 const daggers=[pack.dg65[i],pack.dg129[i]].filter((v):v is number=>v!=null),dgNear=daggers.find(v=>near(v)) ?? null;
 const tenkan=pack.tenkan[i],kijun=pack.kijun[i];
 const lineNear=near(kijun)?kijun:near(tenkan)?tenkan:null;
 const ichiBuyRaw=(dgNear!=null||lineNear!=null)&&bull&&(flow ?? 0)>=0;
 const ichiSell=kijun!=null&&pack.kijun[i-1]!=null&&b.close<kijun&&prev.close<pack.kijun[i-1]!;
 const ichiBuy=ichiBuyRaw&&!ichiSell;
 let ready=true,buy=false,sell=false,reason='',anchor:number|null=null;
 if(family==='MA'){ready=ma50!=null;buy=maTrend&&(near(ma9)||near(ma20))&&bull;sell=maExit||(ma50!=null&&b.close<ma50);anchor=near(ma9)?ma9:ma20;reason='MA20 > MA50, test MA9/20; thoát khi 2 nến mất MA9 hoặc mất MA50. MA200 bổ sung bối cảnh.';}
 else if(family==='ICHIMOKU'){ready=kijun!=null;buy=ichiBuy&&!ichiSell;sell=ichiSell;anchor=dgNear ?? lineNear;reason='Test DG65/129, Tenkan hoặc Kijun, đóng trên đường + nến không đỏ + flow không âm; thoát khi2 nến liên tiếp mất Kijun. Tenkan không dịch26 phiên; không bắt MA xác nhận.';}
 else if(family==='BB'){const prevRead=bandRead(c.slice(Math.max(0,i-141),i));const recentSqueeze=prevRead.squeeze;const hi=rollingMax(f.high,5,i-1);ready=i>=40;buy=recentSqueeze&&hi!=null&&b.close>hi&&rv>=1.2&&bull;sell=maExit;anchor=hi;reason='BB nén ở nến trước rồi phá đỉnh 5 nến với RVOL ≥1.2; thoát theo 2 nến mất MA9.';}
 else if(['RSI','MACD','MFI','CMF'].includes(family)){const recent=activeDivergences(c,pack.divergences,i).filter(e=>e.indicator===family),last=recent.at(-1);ready=i>35;buy=!!last&&last.kind.startsWith('bull')&&last.confirmedAt===i&&bull&&b.close>prev.close;sell=!!last&&last.kind.startsWith('bear')&&last.confirmedAt===i;anchor=b.close;reason='DIV-STRICT-1: pivot3/3, chân giá≥max(0.5%,0.25ATR); RSI30/70, MFI25/75 & Δ≥5; MACD cùng phía0, sâu≥0.5ATR & Δ≥0.1ATR; CMF±0.10 & Δ≥0.05; PK ẩn cần trend. Mua sau ngày xác nhận có phục hồi; SL/exit riêng.';}
 else if(family==='WYCKOFF'){const w=wyckoffAt(c,i);ready=w.low!=null;buy=w.event==='SOS';sell=w.event==='SOW';anchor=w.event==='SOS'?w.high:w.low;reason='SOS vượt vùng swing có volume làm ứng viên; Spring/Upthrust chỉ là giả thuyết cần test. SOW cảnh báo suy yếu. OHLCV không xác nhận pha.';}
 else if(family==='SMC'){const zz=significantZigZag(c.slice(0,i+1),smcSwingFraction(config)),hs=zz.filter(z=>z.kind==='H'),ls=zz.filter(z=>z.kind==='L'),h=hs.at(-1),l=ls.at(-1);ready=hs.length>=2&&ls.length>=2;const up=ready&&h!.price>hs.at(-2)!.price&&l!.price>ls.at(-2)!.price;buy=up&&l!=null&&b.close>=l.price&&b.close/l.price-1<=tolerance/100&&bull;sell=l!=null&&b.close<l.price;anchor=l?.price ?? null;reason=`SMC độc lập: major ZigZag ${smcSwingPercent(config)}% có xác nhận, HH/HL rồi test đáy; khác bộ tổng hợp SMC đa khung đầy đủ của scanner.`;}
 else {ready=ma50!=null&&pack.cloudTop[i]!=null;buy=maTrend&&ichiBuy&&(flow ?? -1)>0;sell=maExit||ichiSell;anchor=dgNear ?? ma20;reason='MA trend + test Ichimoku + CMF dương; chỉ là một chiến thuật phối hợp riêng, không phủ quyết các góc nhìn độc lập.';}
 const stop=anchor!=null?Math.min(anchor*.98,b.close-1.5*(f.atr14[i] ?? b.close*.03)):null;
 void ma200;
 return {...(['RSI','MACD','MFI','CMF'].includes(family)?{oscillator:family}:{}),ready,buy:ready&&buy,sell:ready&&sell,reason,anchor,stop};
}
function readFrame(pack:FramePack,s:Settings,divIndex=pack.candles.length-1,symbol?:string):FrameResearch {
 const c=pack.candles,i=c.length-1,b=c[i],price=b?.close ?? 0,frame=pack.frame;
 const ichi=computeTf(c,s),band=bandRead(c,frame!=='D');
 const levels:Level[]=[];
 const add=(v:number|null,label:string,kind:Level['kind'])=>{if(v==null||!b)return;const distancePct=(price/v-1)*100,near=Math.abs(distancePct)<=s.dgTolerance;levels.push({id:`${frame}-${label}`,label:`${label} ${frame}`,frame,value:v,strength:frame==='M'?3:frame==='W'?2:1,kind,distancePct,near,role:price>=v?'SUPPORT':'RESISTANCE',broken:distancePct<-s.dgTolerance,tested:near&&b.low>=v*(1-s.dgTolerance/100)&&b.low<=v*(1+s.dgTolerance/100)&&price>=v});};
 for(const p of [9,20,50,200] as const)add(pack.ma[p][i] ?? null,`MA${p}`,'MA');add(ichi.tenkan,'Tenkan','TENKAN');add(ichi.kijun,'Kijun','KIJUN');add(ichi.dagger65,'DG65','DG65');add(ichi.dagger129,'DG129','DG129');add(ichi.cloudTop,'Kumo trên','KUMO');add(ichi.cloudBot,'Kumo dưới','KUMO');
 const divs=activeDivergences(c,pack.divergences,divIndex);
 const atr=pack.features.atr14[i]??price*.025,targetLevels=[...levels.filter(l=>l.role==='RESISTANCE').map(l=>({...targetLevel(l),barrier:recentRejection(c,l.value,atr)||supplyRejections(c,l.value,atr)>=2})),...confirmedHighTargets(c,atr,frame).filter(l=>l.value>price)];
 const signals=FAMILIES.map(family=>{const r=ruleAt(pack,['RSI','MACD','MFI','CMF'].includes(family)?divIndex:i,family,s,s.dgTolerance);const state:SignalRead['state']=!r.ready?'NO_DATA':r.sell?'REDUCE':r.buy?'BUY_CANDIDATE':family==='MA'&&pack.ma[20][i]!=null&&price>pack.ma[20][i]!? 'HOLD':'WATCH';
 const anchor=r.anchor,low=anchor!=null?anchor*(1-s.dgTolerance/100):0,high=anchor!=null?anchor*(1+s.dgTolerance/100):0;
 const targets=levels.filter(l=>l.role==='RESISTANCE').map(l=>l.value);
 const raw=state==='BUY_CANDIDATE'&&anchor!=null&&r.stop!=null?makeLongTicket({low,high,sl:Math.min(r.stop,low*.995),targets:[],structure:{levels:targetLevels,entryAnchor:anchor,atr,minProfitPct:s.minProfitPct,stopSource:`Dưới mốc vô hiệu của ${family} ${frame}; không thu hẹp stop để nâng R:R`},entrySource:`${family} ${frame}`,targetSource:'Mục tiêu có cấu trúc; mốc động sát entry là checkpoint, cản đã có phản ứng vẫn cần vượt'},price,s):null;
 const plan=raw&&s.planMode!=='CLASSIC'?priceTicket(raw,price,s,
  limitsFor(frame==='D'?'PULLBACK':'SWING',s,boardFor(s,symbol,vnDateFromUnix(b.time)))):raw;
 return {family,state,entryCondition:r.reason,exitCondition:family==='ICHIMOKU'?'2 nến liên tiếp mất Kijun trên khung đang xét; SL cứng ưu tiên. Mất Tenkan là cảnh báo động lượng, không tự mở short.':family==='MA'||family==='BB'?'2 nến mất MA9 trên khung đang xét; SL cứng ưu tiên.':'Tín hiệu thoát của chiến thuật trên khung đó; SL cứng/trailing quản trị riêng.',reason:!r.ready?'Thiếu lịch sử, không tự giảm chu kỳ.':state==='BUY_CANDIDATE'?'Đủ tín hiệu kỹ thuật của riêng góc nhìn này; chưa phải lệnh mua T+ và cần kiểm tra rủi ro/vốn.':r.reason,plan};});
 return {frame,bars:c.length,provisional:frame!=='D',signals,divergences:divs,divergenceBars:divIndex+1,divergenceAsOf:c[divIndex]?.time??null,wyckoff:wyckoffAt(c),maTrend:pack.ma[50][i]==null?'N/A':price>pack.ma[50][i]!?(pack.ma[200][i]!=null&&price>pack.ma[200][i]!? 'Trên MA50 & MA200':'Trên MA50'):'Dưới MA50',bbSqueeze:band.squeeze,bbBreakout:signals.find(s=>s.family==='BB')?.state==='BUY_CANDIDATE',levels};
}
export function supportTouches(c:Candle[],config:IchiConfig&SmcSwingConfig,tolerance=2,packs?:Record<Frame,FramePack>):SupportTouch[]{
 const d=packs?.D ?? prepareFrame(c,'D',config),w=packs?.W ?? prepareFrame(resample(c,'week'),'W',config),m=packs?.M ?? prepareFrame(resample(c,'month'),'M',config),out:SupportTouch[]=[];
 let wi=-1,mi=-1;
 for(let i=0;i<c.length;i++){
  // Only higher-frame bars strictly before today's session can contribute historical touch levels.
  while(wi+1<w.candles.length&&w.candles[wi+1].time<c[i].time)wi++;
  while(mi+1<m.candles.length&&m.candles[mi+1].time<c[i].time)mi++;
  if(i<c.length-500)continue;
  const levels:{v:number;label:string}[]=[];
  for(const [p,j] of [[d,i],[w,wi],[m,mi]] as [FramePack,number][]){if(j<0)continue;for(const period of [9,20,50,200] as const){const v=p.ma[period][j];if(v!=null)levels.push({v,label:`MA${period} ${p.frame}`});}for(const [label,series] of [['Tenkan',p.tenkan],['Kijun',p.kijun],['DG65',p.dg65],['DG129',p.dg129],['Kumo↑',p.cloudTop],['Kumo↓',p.cloudBot]] as [string,Array<number|null>][])if(series[j]!=null)levels.push({v:series[j]!,label:`${label} ${p.frame}`});}
  for(const kind of ['SUPPORT_TEST','RESISTANCE_REJECT'] as const){const b=c[i],hit=levels.filter(l=>kind==='SUPPORT_TEST'?b.low>=l.v*(1-tolerance/100)&&b.low<=l.v*(1+tolerance/100)&&b.close>=l.v:b.high>=l.v*(1-tolerance/100)&&b.high<=l.v*(1+tolerance/100)&&b.close<=l.v);
   if(!hit.length)continue;const pivotPrice=kind==='SUPPORT_TEST'?b.low:b.high;const confirmed=i>=3&&i+3<c.length&&c.slice(i-3,i+4).every((x,k)=>k===3||(kind==='SUPPORT_TEST'?x.low>=pivotPrice:x.high<=pivotPrice));
   out.push({i,time:b.time,price:pivotPrice,kind,labels:hit.map(l=>l.label),pivotConfirmed:confirmed,confirmedAt:confirmed?i+3:null});}
 }
 return out;
}
const EARLY_RECENT_BARS=12;

function closedEarlyPrefix(candles:Candle[],availableAt:number):Candle[] {
 const day=vnDateFromUnix(availableAt/1000),close=sessionClose(day);
 let length=candles.length;
 while(length>0){
  const session=vnDateFromUnix(candles[length-1].time);
  if(session&&(session<day||session===day&&availableAt>=close))break;
  length--;
 }
 return length===candles.length?candles:candles.slice(0,length);
}

function sameBar(a:Candle,b:Candle|undefined):boolean {
 return !!b&&a.time===b.time&&a.open===b.open&&a.high===b.high&&a.low===b.low&&a.close===b.close&&a.volume===b.volume;
}

function earlyFrame(pack:FramePack,candles:Candle[],availableTimes?:number[]) {
 // Reuse features where the closed bars equal the corresponding causal prefix.
 const features=pack.frame==='D'||candles.every((bar,i)=>sameBar(bar,pack.candles[i]))?pack.features:undefined;
 const episodes=detectEarlyDivergences(candles,pack.frame,{features,availableTimes,from:Math.max(0,candles.length-EARLY_RECENT_BARS)});
 const asOf=candles.at(-1)?.time??null;
 return {earlyDivergences:readEarlyDivergencesAt(episodes,candles.length-1),earlyDivergenceBars:candles.length,
  earlyDivergenceAsOf:asOf,earlyDivergenceKnownAt:availableTimes?.at(-1)??asOf};
}

export function buildResearch(c:Candle[],s:Settings,includeTouches=true,onPacks?:(p:Record<Frame,FramePack>)=>void,fetchedAt=Date.now(),symbol?:string):Research {
 const frames={} as Record<Frame,FrameResearch>,packs={} as Record<Frame,FramePack>,closed=closedDaily(c,fetchedAt);
 const earlyDaily=closedEarlyPrefix(c,fetchedAt);
 for(const frame of ['D','W','M'] as const){
  const series=frame==='D'?c:resample(c,frame==='W'?'week':'month');
  const pack=packs[frame]=prepareFrame(series,frame,s);
  if(frame==='D'){
   frames.D={...readFrame(pack,s,closed.length-1,symbol),...earlyFrame(pack,earlyDaily)};
   continue;
  }
  const available=closedFrameSeries(closed,frame,fetchedAt);
  const early=earlyDaily.length===closed.length?available:closedFrameSeries(earlyDaily,frame,fetchedAt);
  frames[frame]={...readFrame(pack,s,available.bars.length-1,symbol),
   ...earlyFrame(pack,early.bars,early.available.map((at:number)=>earlyDaily[at].time))};
 }
 const conflicts:string[]=[];for(const frame of ['D','W','M'] as Frame[]){const signals=frames[frame].signals;if(signals.some(s=>s.state==='BUY_CANDIDATE')&&signals.some(s=>s.state==='REDUCE'))conflicts.push(`${frame}: có góc nhìn mua và góc nhìn giảm/thoát đồng thời; xem riêng từng chiến thuật.`);}
 onPacks?.(packs);
 return {frames,touches:includeTouches?supportTouches(c,s,s.dgTolerance,packs):[],divergences:Object.values(frames).flatMap(f=>f.divergences),earlyDivergences:Object.values(frames).flatMap(f=>f.earlyDivergences??[]),conflicts};
}
