import {VSA_BEAR_RISK_ID,vsaBearRisk} from '../strategy-lab/vsa-bear-risk';
import {smcSwingPercent} from '../quant/smc-config';
import type {Candle} from '../quant/types';
import type {Feed,Settings} from '../model';
import type {Frame} from '../technical';
import {bandRead} from '../technical';
import {prepareFrame} from '../research';
import type {FramePack,RuleSignal,DivEvent} from '../research';
import {EXACT_SMART_PRESETS,SMART_WATCH,supportsSmartFrame} from '../smart-filters';
import type {SmartId,SmartFrame} from '../smart-filters';
import {createRuleContext,ruleMembershipAt,smartExecutionAt,historicalEligible,environmentAt} from '../strategy-lab/rules';
import type {RuleContext} from '../strategy-lab/rules';
import {closedDaily} from '../money-flow/pack';
import {closedFrameSeries} from '../hold/technical.mjs';
import {vnDateFromUnix as day} from '../quant/dates';
import {analyzeSmc} from '../quant/smc';
import {detectDivergence} from '../quant/divergence';
import type {Features} from '../quant/indicators';
import {activeDivergences} from '../quant/divergence-policy';
import {SIGNAL_RECIPES,signalQuality} from './quality';
import type {Recipe} from './quality';
import {SIGNAL_EVENTS_VERSION} from './types';
import type {SignalEventPack,TechnicalEvent,EventStage} from './types';
const frames:Frame[]=['D','W','M'];
const EMPTY:RuleSignal={ready:false,buy:false,sell:false,anchor:null,stop:null,reason:'Chưa có điều kiện'};
const directDate=(c:Candle[],i:number)=>c[i]?day(c[i].time):'';
/** Features are trailing; slice existing arrays rather than recomputing indicators for each of12 prefixes. */
export function prefixFeatures(f:Features,i:number):Features {
 return Object.fromEntries(Object.entries(f).map(([k,v])=>[k,Array.isArray(v)?v.slice(0,i+1):k==='n'?i+1:v])) as unknown as Features;
}
export function confirmedFrameDivergences(ctx:RuleContext,i:number,tf:Frame):DivEvent[]{
 const p=tf==='D'?ctx.d:tf==='W'?ctx.w:ctx.m,j=tf==='D'?i:tf==='W'?ctx.wIndex[i]:ctx.mIndex[i],old=tf==='D'?i-1:tf==='W'?ctx.wIndex[i-1]:ctx.mIndex[i-1];
 if(j==null||j<0||tf!=='D'&&j===old)return [];
 return activeDivergences(p.candles,p.divergences,j).filter(e=>e.confirmedAt===j);
}
export const ADVANCED_NAMES:Record<string,string>={
 ICHI_D:'Test Tenkan/Kijun D',ICHI_W:'Test Tenkan/Kijun W',ICHI_M:'Test Tenkan/Kijun M',
 DG_D:'Test DG D · nâng cao',DG_W:'Test DG W · nâng cao',DG_M:'Test DG M · nâng cao',
 BB_D:'Mới vào BB nén D',BB_W:'Mới vào BB nén W',BB_M:'Mới vào BB nén M',MA_BASE:'Mới vào nền MA9',MA_LOSS:'Mới mất MA9 hai phiên',
 DG_BREAK_D:'DG D vừa gãy',DG_BREAK_W:'DG W vừa gãy',DG_BREAK_M:'DG M vừa gãy',NEAR_RESISTANCE:'Mới sát dưới cản kỹ thuật',SMC_LONG:'SMC Longs · Quorum',SMC_DIV:'SMC + PK Composite dương',DISCOUNT:'Mới vào Discount SMC',
};
interface AdvancedRead {ruleId:string;frame:Frame;levelFrame?:Frame;stage:EventStage;side:TechnicalEvent['side'];p:FramePack;j:number;rule:RuleSignal;recipe:Recipe}
const fixed=(profile:Recipe['profile'],weights:Recipe['weights'],note:string):Recipe=>({profile,weights,note});
export function createEventContext(feed:Feed,benchmark:Feed|undefined,s:Settings){
 const daily=closedDaily(feed.candles,feed.fetchedAt),bm=benchmark?closedDaily(benchmark.candles,benchmark.fetchedAt):[];
 if(!daily.length)throw Error('Chưa có nến D đã chốt.');
 const packs={D:prepareFrame(daily,'D',s),W:prepareFrame(closedFrameSeries(daily,'W',feed.fetchedAt).bars,'W',s),M:prepareFrame(closedFrameSeries(daily,'M',feed.fetchedAt).bars,'M',s)};
 return {ctx:createRuleContext(daily,bm,s,packs,feed.fetchedAt),provisional:daily.length<feed.candles.length};
}
export function buildSignalEvents(symbol:string,feed:Feed,benchmark:Feed|undefined,s:Settings):SignalEventPack {
 const start=performance.now(),{ctx,provisional}=createEventContext(feed,benchmark,s),c=ctx.daily,last=c.length-1,events:TechnicalEvent[]=[],session=day(c[last].time);
 const memo=new Map<string,RuleSignal>(),advanced=new Map<number,AdvancedRead[]>();
 const at=(i:number,id:SmartId,tf:SmartFrame,prepare=false)=>{
  const key=`${i}:${id}:${tf}:${prepare}`;let r=memo.get(key);if(!r){r=i<0?EMPTY:prepare?ruleMembershipAt(ctx,i,id,tf):smartExecutionAt(ctx,i,id,tf);memo.set(key,r);}return r;
 };
 const frameIndex=(i:number,tf:Frame)=>tf==='D'?i:tf==='W'?ctx.wIndex[i]:ctx.mIndex[i];
 const pack=(tf:Frame)=>tf==='D'?ctx.d:tf==='W'?ctx.w:ctx.m;
 const fromFrame=(j:number,tf:Frame)=>tf==='D'?j:(tf==='W'?ctx.wIndex:ctx.mIndex).indexOf(j);
 const advancedAt=(i:number):AdvancedRead[]=>{
  if(i<0||!c[i])return [];const cached=advanced.get(i);if(cached)return cached;
  const b=c[i],reads:AdvancedRead[]=[],resistance:{v:number;frame:Frame}[]=[];
  const push=(ruleId:string,tf:Frame,stage:EventStage,side:TechnicalEvent['side'],rule:RuleSignal,recipe:Recipe,levelFrame?:Frame)=>reads.push({ruleId,frame:tf,stage,side,p:pack(tf),j:frameIndex(i,tf),rule,recipe,levelFrame});
  for(const tf of frames){
   const p=pack(tf),j=frameIndex(i,tf);if(j<0)continue;
   const touches=(lines:(number|null)[])=>lines.filter((v):v is number=>v!=null&&b.low>=v*(1-s.dgTolerance/100)&&b.low<=v*(1+s.dgTolerance/100)&&b.close>=v&&Math.abs(b.close/v-1)<=s.dgTolerance/100).sort((a,z)=>Math.abs(a-b.close)-Math.abs(z-b.close));
   for(const [prefix,lines] of [['ICHI',[p.tenkan[j],p.kijun[j]]],['DG',[p.dg65[j],p.dg129[j]]]] as [string,(number|null)[]][]){
    const anchors=touches(lines),a=anchors[0]??null;
    // A D candle tests a higher-frame line. Score response on D, never pretend it is a W/M breakout bar.
    reads.push({ruleId:`${prefix}_${tf}`,frame:'D',levelFrame:tf,stage:'TRIGGER',side:'BULL',p:ctx.d,j:i,rule:{ready:lines.some(v=>v!=null),buy:a!=null,sell:false,anchor:a,stop:a!=null?a*(1-s.dgTolerance/100):null,reason:`Nến D test/giữ ${prefix==='ICHI'?'Tenkan/Kijun':'DG65/129'} ${tf} đã khả dụng, dung sai ${s.dgTolerance}%; đây là test nâng cao, không bắt buộc nến xanh như rule tự động.`},recipe:fixed('ICHI_TEST',[35,30,20,15],'Test nâng cao: phản ứng D quanh đường đã khả dụng; khác điều kiện xanh của Smart rule')});
   }
   const band=bandRead(p.candles.slice(Math.max(0,j-141),j+1));
   push(`BB_${tf}`,tf,'PREPARE','NEUTRAL',{ready:band.percentile!=null,buy:band.squeeze,sell:false,anchor:band.ma20,stop:null,reason:`BB ${tf} nén: percentile ${band.percentile?.toFixed(1)??'N/A'}%, width/median ${band.ratio?.toFixed(2)??'N/A'}. Kỳ đã chốt; chưa xác nhận hướng.`},fixed('COMPRESSION',[40,30,20,10],'BB nén là điều kiện chuẩn bị, không phải xác nhận tăng'));
   const broken=[p.dg65[j],p.dg129[j]].filter((v):v is number=>v!=null&&b.close<v*(1-s.dgTolerance/100)&&c.slice(Math.max(0,i-7),i).some(bar=>bar.close>=v*(1-s.dgTolerance/100)));
   reads.push({ruleId:`DG_BREAK_${tf}`,frame:'D',levelFrame:tf,stage:'RISK',side:'BEAR',p:ctx.d,j:i,rule:{ready:true,buy:broken.length>0,sell:false,anchor:broken[0]??null,stop:null,reason:`Close mất DG ${tf} quá dung sai; trong7 phiên trước đã có close giữ đường. Cảnh báo vị thế long, không phải short.`},recipe:fixed('RISK',[40,25,20,15],'Mức độ cảnh báo gãy mốc, điểm cao không có nghĩa tốt')});
   for(const v of [p.ma[9][j],p.ma[20][j],p.ma[50][j],p.ma[200][j],p.tenkan[j],p.kijun[j],p.dg65[j],p.dg129[j],p.cloudTop[j],p.cloudBot[j]])if(v!=null&&b.close<v&&Math.abs(b.close/v-1)<=s.dgTolerance/100)resistance.push({v,frame:tf});
  }
  const dBand=bandRead(c.slice(Math.max(0,i-141),i+1));
  push('MA_BASE','D','PREPARE','NEUTRAL',{ready:dBand.ma9!=null,buy:dBand.maBase,sell:false,anchor:dBand.ma9,stop:null,reason:'Ít nhất4/5 close nằm trong±2% MA9. Mới vào điều kiện nền, chưa có hướng breakout.'},fixed('MA_BASE',[20,20,45,15],'Nền MA9: chưa là quyền mua; BB chỉ bằng chứng bổ sung'));
  push('MA_LOSS','D','RISK','BEAR',{ready:dBand.ma9!=null,buy:dBand.maLoss,sell:false,anchor:dBand.ma9,stop:null,reason:'Hai close D liên tiếp dưới MA9; chỉ ghi lần điều kiện mới xuất hiện.'},fixed('RISK',[45,20,20,15],'Mất MA9: độ xuyên giá, volume và cung'));
  const near=resistance.sort((x,y)=>({D:1,W:2,M:3}[y.frame]-{D:1,W:2,M:3}[x.frame])||Math.abs(x.v-b.close)-Math.abs(y.v-b.close))[0];
  push('NEAR_RESISTANCE','D','CONTEXT','NEUTRAL',{ready:true,buy:!!near,sell:false,anchor:near?.v??null,stop:null,reason:`Mới sát dưới cản MA/Ichimoku đã khả dụng; cản tham chiếu ${near?.v.toFixed(0)??'N/A'}. Chưa tự là tín hiệu bán.`},fixed('CONTEXT',[40,20,20,20],'Bối cảnh sát cản, không so cùng điểm tín hiệu mua'));
  const prefix=c.slice(0,i+1),smc=analyzeSmc(prefix,s);
  const smcRule={ready:prefix.length>=60,buy:smc.fresh==='BUY',sell:false,anchor:smc.entryLow??smc.swingLow,stop:smc.sl,reason:smc.thesis,qualitySwingLows:smc.zigzag.filter(z=>z.kind==='L').slice(-2).map(z=>z.price)};
  push('SMC_LONG','D','TRIGGER','BULL',smcRule,fixed('SMC',[35,30,20,15],'Quorum fresh BUY trên prefix D, bối cảnh W/M có thể đang hình thành; khác BASE_SMC độc lập'));
  let composite=false;
  if(smc.fresh==='BUY'){const hit=detectDivergence(prefixFeatures(ctx.d.features,i));composite=hit.confirmed&&hit.kind==='bull_reg';}
  push('SMC_DIV','D','TRIGGER','BULL',{...smcRule,buy:composite,reason:'Quorum SMC fresh BUY + PK Composite dương thường đã xác nhận, dùng đúng detector Scanner. Chưa phải đủ ticket thực thi.'},fixed('SMC',[35,25,20,20],'Confluence SMC/Composite là gate; không cộng số oscillator thành xác suất'));
  push('DISCOUNT','D','CONTEXT','NEUTRAL',{ready:smc.swingLow!=null,buy:smc.pd==='DISCOUNT',sell:false,anchor:smc.swingLow,stop:null,reason:'Giá mới nằm trong Discount của cấu trúc Quorum; chỉ vị trí, chưa xác nhận tổ chức gom hoặc đảo chiều.'},fixed('CONTEXT',[45,15,25,15],'Discount là vị trí trong cấu trúc, không phải chiến thuật entry'));
  advanced.set(i,reads);return reads;
 };
 function record(input:{ruleId:string;name:string;origin:TechnicalEvent['origin'];frame:Frame;levelFrame?:Frame;stage:EventStage;side:TechnicalEvent['side'];i:number;j:number;p:FramePack;r:RuleSignal;recipe:Recipe;div?:DivEvent;smart?:SmartId}){
  const {i,j,p,r,frame,stage,side,smart}=input;if(i<0||j<0||!p.candles[j])return;
  const confirmedDate=directDate(c,i),b=c[i],quality=signalQuality(p,j,{...r,rs20:environmentAt(ctx,i,frame==='M'?'D':frame).rs20} as RuleSignal,input.recipe,stage,input.div,side);
  let state:TechnicalEvent['state']='ACTIVE',stateDate:string|null=null,stateReason='Chưa có điều kiện thoát/phủ định theo quy tắc tới phiên chốt cuối.';
  for(let k=i+1;k<=last;k++){
   const price=c[k].close;
   const ownJ=frameIndex(k,frame),ownClose=ownJ>=0?p.candles[ownJ].close:price;
   const broken=input.div?side==='BULL'?ownClose<input.div.bPrice:ownClose>input.div.bPrice:stage==='TRIGGER'||stage==='PREPARE'?r.stop!=null&&price<r.stop:false;
   if(broken){state='INVALIDATED';stateDate=directDate(c,k);stateReason='Close sau xác nhận đã vi phạm mốc gốc; không hồi sinh khi giá quay lại.';break;}
   if(smart){
    const next=at(k,smart,frame as SmartFrame);
    if(next.sell){state='ENDED';stateDate=directDate(c,k);stateReason='Đã xuất hiện điều kiện thoát kỹ thuật của cùng chiến thuật; chưa mô phỏng khớp lệnh.';break;}
    if(stage==='PREPARE'&&next.buy){state='TRIGGERED';stateDate=directDate(c,k);stateReason='Chuẩn bị đã chuyển sang trigger; xem dòng kích hoạt riêng.';break;}
   }else if(stage==='RISK'||stage==='CONTEXT'){
    const still=advancedAt(k).find(x=>x.ruleId===input.ruleId)?.rule.buy;
    if(!still){state='ENDED';stateDate=directDate(c,k);stateReason='Điều kiện cảnh báo/bối cảnh đã hết ở một phiên sau; không suy ra đã an toàn để mua.';break;}
   }
  }
  if(input.div&&state==='ACTIVE'){
   const end=frameIndex(last,frame),active=activeDivergences(p.candles,p.divergences,end).some(e=>e.indicator===input.div!.indicator&&e.kind===input.div!.kind&&e.confirmedAt===input.div!.confirmedAt);
   if(!active){state='ENDED';stateReason='Phân kỳ hết tuổi3 nến của khung hoặc bị sự kiện mới thay thế; không hồi sinh tín hiệu cũ.';}
  }
  if(stage==='PREPARE'&&state==='ACTIVE'){
   const still=smart?at(last,smart,frame as SmartFrame,true).buy:advancedAt(last).find(x=>x.ruleId===input.ruleId)?.rule.buy;
   if(!still){state='ENDED';stateReason='Điều kiện chuẩn bị hiện không còn; chưa tự kết luận phân phối.';}
  }
  const ruleId=input.ruleId,id=[symbol,input.origin,ruleId,frame,input.levelFrame??'',stage,confirmedDate].join(':');
  events.push({id,symbol,origin:input.origin,ruleId,name:input.name,frame,levelFrame:input.levelFrame,stage,side,confirmedDate,barDate:day(p.candles[j].time),age:last-i,frameAge:frameIndex(last,frame)-j,confirmationClose:b.close,currentClose:c[last].close,changePct:(c[last].close/b.close-1)*100,anchor:r.anchor,stop:input.div?input.div.bPrice:r.stop,state,stateDate,stateReason,reason:r.reason,eligibleAtConfirmation:historicalEligible(c,i,s),quality,...(smart?{backtest:{id:smart,frame:frame as SmartFrame}}:{})});
 }
 for(let i=Math.max(1,last-10);i<=last;i++){
  for(const frame of ['D','W'] as SmartFrame[]){
   const p=pack(frame),j=frameIndex(i,frame),previousJ=frameIndex(i-1,frame);if(j<1||frame==='W'&&j===previousJ)continue;
   for(const {id,name} of EXACT_SMART_PRESETS){
    if(!supportsSmartFrame(id,frame))continue;
    const r=at(i,id,frame),before=at(i-1,id,frame),div=activeDivergences(p.candles,p.divergences,j).filter(e=>e.kind.startsWith('bull')&&(id.startsWith('BASE_')?e.indicator===id.slice(5):true)).at(-1);
    const config=SIGNAL_RECIPES[id],triggerConfig=SMART_WATCH.has(id)?{...config,profile:'BASE_BREAK' as const,note:config.note+' · chấm breakout sau chuẩn bị'}:config;
    if(r.ready&&r.buy&&!before.buy)record({ruleId:id,name,origin:'SMART',frame,stage:'TRIGGER',side:'BULL',i,j,p,r,recipe:triggerConfig,div,smart:id});
    if(SMART_WATCH.has(id)){
     const prep=at(i,id,frame,true),old=at(i-1,id,frame,true);
     if(prep.ready&&prep.buy&&!old.buy&&!r.buy)record({ruleId:id,name,origin:'SMART',frame,stage:'PREPARE',side:id==='BB_WATCH'?'NEUTRAL':'BULL',i,j,p,r:prep,recipe:config,div,smart:id});
    }
   }
  }
  const risk=vsaBearRisk(ctx.d,i);
  if(risk.confirmed&&!vsaBearRisk(ctx.d,i-1).confirmed)record({ruleId:VSA_BEAR_RISK_ID,
   name:'Wyckoff · Upthrust → No Demand → SOW',origin:'SMART',frame:'D',stage:'RISK',side:'BEAR',i,j:i,p:ctx.d,
   r:{ready:true,buy:false,sell:false,anchor:risk.rangeLow,stop:null,reason:risk.reason},recipe:SIGNAL_RECIPES[VSA_BEAR_RISK_ID]});
  const reads=advancedAt(i),prior=advancedAt(i-1);
  for(const r of reads)if(r.rule.ready&&r.rule.buy&&!prior.find(x=>x.ruleId===r.ruleId)?.rule.buy)record({ruleId:r.ruleId,name:ADVANCED_NAMES[r.ruleId],origin:'ADVANCED',frame:r.frame,levelFrame:r.levelFrame,stage:r.stage,side:r.side,i,j:r.j,p:r.p,r:r.rule,recipe:r.recipe});
  for(const tf of frames){
   const p=pack(tf),j=frameIndex(i,tf);if(j<0||tf!=='D'&&j===frameIndex(i-1,tf))continue;
   for(const e of confirmedFrameDivergences(ctx,i,tf)){
    const bullish=e.kind.startsWith('bull'),id=`DIV_${e.indicator}_${e.kind}`,smart=`BASE_${e.indicator}` as SmartId;
    record({ruleId:id,name:`PK ${e.indicator} ${bullish?'dương':'âm'} ${e.kind.endsWith('hid')?'ẩn':'thường'}`,origin:'ADVANCED',frame:tf,stage:bullish?'TRIGGER':'RISK',side:bullish?'BULL':'BEAR',i,j,p,r:{ready:true,buy:true,sell:false,anchor:e.bPrice,stop:e.bPrice,reason:`DIV-STRICT-1: pivot A ${day(e.aTime)} (${e.aPrice.toFixed(0)}, osc ${e.oscA.toFixed(3)}) → B ${day(e.bTime)} (${e.bPrice.toFixed(0)}, osc ${e.oscB.toFixed(3)}); đủ3 nến phải ngày ${day(e.confirmationTime)}; khả dụng D ${directDate(c,i)}. ${e.qualityReason??''}`},recipe:SIGNAL_RECIPES[smart],div:e});
   }
  }
 }
 const unique=[...new Map(events.map(e=>[e.id,e])).values()].sort((a,b)=>a.age-b.age||a.ruleId.localeCompare(b.ruleId)||b.quality.score!-a.quality.score!);
 return {version:SIGNAL_EVENTS_VERSION,smcSwingPct:smcSwingPercent(s),symbol,session,provisional,source:feed.source,fetchedAt:feed.fetchedAt,events:unique,ms:performance.now()-start,notes:['Tái dựng quy tắc hiện tại trên prefix giá, không phải nhật ký tín hiệu đã quan sát thật.','Chỉ ghi lần false→true hoặc pivot vừa đủ xác nhận; điều kiện kéo dài không thành tín hiệu mới.','Tuổi là phiên D từ ngày khả dụng, không phải số tuần/tháng; kỳ W/M chỉ phát ở ngày khả dụng theo closedFrameSeries.','Bộ nâng cao dùng kỳ đã chốt; có thể khác nút BB/DG W/M còn chứa kỳ đang hình thành ở Bảng Scanner.','Các thẻ hành động BUY/PROBE/chờ giá/R:R/không mua đuổi/cần xem lại là trạng thái thực thi, không sinh tín hiệu kỹ thuật mới ở bảng này. Đỉnh/đáy có tab riêng.','Nhiều bộ có thể cùng mô tả một vận động; không cộng số dòng thành đồng thuận độc lập.']};
}
