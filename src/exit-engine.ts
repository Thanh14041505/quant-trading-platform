import type {Candle} from './quant/types';import type {Settings} from './model';import type {Frame} from './technical';import type {Family,FramePack} from './research';import {prepareFrame,ruleAt,FAMILIES} from './research';import {closedFrameSeries} from './hold/technical.mjs';import {rmaSeries} from './quant/math';import {resistanceAt} from './resistance';import {vnDateFromUnix as day} from './quant/dates';
export const EXIT_VERSION='EXIT-1';
export interface ExitPlan {mode:'THESIS'|'ATR'|'STRUCTURE'|'HYBRID';frame:'ENTRY'|Frame;atrPeriod:number;atrMultiple:number;swingBars:number;partialPct:number;partialR:number;timeExit:'NONE'|'CAP';strongResistance:boolean}
export interface ExitIdentity {family?:Family;smartId?:string;frame:Frame}
export const exitPlanDefaults=():ExitPlan=>({mode:'HYBRID',frame:'ENTRY',atrPeriod:22,atrMultiple:3,swingBars:10,partialPct:0,partialR:2,timeExit:'NONE',strongResistance:true});
export function validateExitPlan(p:ExitPlan|undefined){if(p===undefined)return;if(!p||!['THESIS','ATR','STRUCTURE','HYBRID'].includes(p.mode)||!['ENTRY','D','W','M'].includes(p.frame)||!['NONE','CAP'].includes(p.timeExit)||typeof p.strongResistance!=='boolean')throw Error('Cấu hình thoát EXIT-1 không hợp lệ.');for(const [k,lo,hi] of [['atrPeriod',5,100],['atrMultiple',.5,10],['swingBars',3,60],['partialPct',0,90],['partialR',.5,10]] as const)if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)throw Error('EXIT-1 '+k+': ngoài phạm vi.');for(const k of ['atrPeriod','swingBars','partialPct'] as const)if(!Number.isInteger(p[k]))throw Error('EXIT-1 '+k+': cần số nguyên.');}
export const EXIT_NAMES={THESIS:'Theo luận điểm / tín hiệu ngược',ATR:'Trailing Chandelier ATR',STRUCTURE:'Mất cấu trúc giá',HYBRID:'Luận điểm + ATR + cản mạnh'};
export function exitDescription(p?:ExitPlan){return p?`${EXIT_VERSION} · ${EXIT_NAMES[p.mode]} · khung ${p.frame==='ENTRY'?'cùng khung vào':p.frame}; ATR(${p.atrPeriod})×${p.atrMultiple}; đáy ${p.swingBars} nến; ${p.partialPct?`chốt ${p.partialPct}% tại ${p.partialR}R, phần còn lại theo exit`:'giữ toàn bộ'}; ${p.timeExit==='NONE'?'không ép chốt theo số phiên/tháng':'có giới hạn thời gian'}; ${p.strongResistance?'xét phản ứng tại DG W/M đủ bằng chứng mạnh':'không dùng cản DG để thoát'}. TP%/trailing% và adaptive cũ không áp dụng khi bật EXIT-1; SL gốc vẫn bảo vệ.`:'Cấu hình cũ: tín hiệu thoát, TP/trailing và thời gian theo module.';}
type Pack={p:FramePack;available:number[];index:number[];atr:Map<number,(number|null)[]>};
export interface ExitContext {daily:Candle[];dailyIndex:Map<number,number>;packs:Record<Frame,Pack>;settings:Settings}
const cache=new WeakMap<Candle[],Map<string,ExitContext>>(),recent:Candle[][]=[];
export function exitContext(daily:Candle[],settings:Settings,clock=Date.now()):ExitContext{
 const key=JSON.stringify([settings.tenkanPeriod,settings.kijunPeriod,settings.spanBPeriod,settings.displacement,settings.dgTolerance,settings.smcSwingPct,Math.floor(clock/60000)]);let m=cache.get(daily);if(!m){m=new Map();cache.set(daily,m);}const old=m.get(key);if(old){const n=recent.indexOf(daily);if(n>=0)recent.splice(n,1);recent.push(daily);return old;}
 const packs={} as ExitContext['packs'];for(const tf of ['D','W','M'] as const){const g=tf==='D'?{bars:daily,available:daily.map((_,i)=>i)}:closedFrameSeries(daily,tf,clock),p=prepareFrame(g.bars,tf,settings);let at=-1;const index=daily.map((_,i)=>{while(at+1<g.available.length&&g.available[at+1]<=i)at++;return at;});packs[tf]={p,available:g.available,index,atr:new Map()};}
 const ctx={daily,dailyIndex:new Map(daily.map((b,i)=>[b.time,i])),packs,settings};m.set(key,ctx);const seen=recent.indexOf(daily);if(seen>=0)recent.splice(seen,1);recent.push(daily);while(recent.length>32)cache.delete(recent.shift()!);if(m.size>3)m.delete(m.keys().next().value!);return ctx;
}
export function effectiveExitFrame(p:ExitPlan,id:ExitIdentity):Frame{return p.frame==='ENTRY'?(id.smartId?.startsWith('DG_')?id.smartId.slice(-1) as Frame:id.frame):p.frame;}
export function exitOscillators(ctx:ExitContext,i:number,id:ExitIdentity,plan:ExitPlan):string[]{
 const tf=id.frame,q=ctx.packs[tf],j=q.index[i],family=id.family??id.smartId?.replace(/^BASE_/,'');if(family&&['RSI','MACD','MFI','CMF'].includes(family))return [family];
 return [...new Set(q.p.divergences.filter(e=>e.kind.startsWith('bull')&&e.confirmedAt<=j&&j-e.confirmedAt<=3).map(e=>e.indicator))];
}
export interface ExitState {entry:number;entryIndex:number;signalIndex:number;originalStop:number;stop:number;oscillators:string[]}
export interface ExitDecision {reason:string|null;detail:string;stop:number;frame:Frame;knownAt:string;level?:number}
/** Uses only completed bars available at this daily close. Stop changes take effect NEXT session. */
export function exitAt(ctx:ExitContext,i:number,id:ExitIdentity,plan:ExitPlan,state:ExitState,nativeSell=false):ExitDecision{
 const tf=effectiveExitFrame(plan,id),q=ctx.packs[tf],p=q.p,j=q.index[i],b=p.candles[j],daily=ctx.daily[i],result:ExitDecision={reason:null,detail:'',stop:state.stop,frame:tf,knownAt:day(daily.time)};if(!b||i<state.entryIndex)return result;
 const fresh=q.available[j]===i,previous=p.candles[j-1],family=id.family??id.smartId?.replace(/^BASE_/,''),isDiv=family&&['RSI','MACD','MFI','CMF'].includes(family)||id.smartId?.startsWith('DIV_');
 const set=(reason:string,detail:string,level?:number)=>{if(!result.reason){result.reason=reason;result.detail=`${tf} chốt ${day(b.time)}, khả dụng ${day(daily.time)}: ${detail}`;result.level=level;}};
 if(['ATR','HYBRID'].includes(plan.mode)&&fresh&&j>=plan.atrPeriod-1){
  let atr=q.atr.get(plan.atrPeriod);if(!atr){const tr=p.candles.map((x,k)=>Math.max(x.high-x.low,k?Math.abs(x.high-p.candles[k-1].close):0,k?Math.abs(x.low-p.candles[k-1].close):0));atr=rmaSeries(tr,plan.atrPeriod);q.atr.set(plan.atrPeriod,atr);}
  const prior=p.candles[j-plan.atrPeriod],from=Math.max(state.entryIndex,prior?(ctx.dailyIndex.get(prior.time)??-1)+1:0),to=ctx.dailyIndex.get(b.time)??i,h=from<=to?Math.max(...ctx.daily.slice(from,to+1).map(x=>x.high)):null,a=atr[j];if(a!=null&&h!=null){const stop=Math.max(state.stop,state.originalStop,h-plan.atrMultiple*a);result.stop=stop;if(b.close<=stop)set('EXIT_ATR_CLOSE',`Close ${b.close.toFixed(0)} ≤ Chandelier ${stop.toFixed(0)}; HH${plan.atrPeriod}−${plan.atrMultiple}×ATR${plan.atrPeriod}, không hạ trailing.`,stop);}
 }
 if(['STRUCTURE','HYBRID'].includes(plan.mode)&&fresh&&j>=plan.swingBars){const low=Math.min(...p.candles.slice(j-plan.swingBars,j).map(x=>x.low));if(b.close<low)set('EXIT_STRUCTURE',`Close ${b.close.toFixed(0)} mất đáy ${plan.swingBars} nến TRƯỚC ${low.toFixed(0)}.`,low);}
 if(['THESIS','HYBRID'].includes(plan.mode)&&fresh){
  if(isDiv){const indicators=state.oscillators.length?state.oscillators:(family&&['RSI','MACD','MFI','CMF'].includes(family)?[family]:[]),e=p.divergences.find(e=>e.kind.startsWith('bear')&&e.confirmedAt===j&&q.available[e.confirmedAt]>state.signalIndex&&indicators.includes(e.indicator));if(e)set('EXIT_OPPOSITE_DIV',`${e.indicator} ${e.kind} DIV-STRICT-1 trên nến xác nhận ${day(e.confirmationTime)}, khả dụng ${day(daily.time)}; hai pivot ${day(e.aTime)} / ${day(e.bTime)}. Không bán lùi về ngày pivot.`);}
  else if(id.smartId?.startsWith('DG_')||family==='ICHIMOKU'){
   const k=p.kijun[j],pk=p.kijun[j-1],entryJ=q.index[state.signalIndex],heldKijun=p.candles.slice(Math.max(0,entryJ),j).some((bar,n)=>{const level=p.kijun[Math.max(0,entryJ)+n];return level!=null&&bar.close>=level;});if(heldKijun&&previous&&k!=null&&pk!=null&&b.close<k&&previous.close<pk)set('EXIT_THESIS_ICHI','Hai nến đóng dưới Kijun; luận điểm giữ hỗ trợ Ichimoku suy yếu.',k);
  }else if(plan.frame==='ENTRY'){const sameFamily=id.family&&FAMILIES.includes(id.family)?ruleAt(p,j,id.family,ctx.settings,ctx.settings.dgTolerance).sell:false;if(nativeSell||sameFamily)set('EXIT_THESIS_RULE',`Điều kiện thoát của ${id.smartId??family??'rule vào lệnh'} đã đạt trên khung gốc.`);}
  else if(family&&FAMILIES.includes(family as Family)){const r=ruleAt(p,j,family as Family,ctx.settings,ctx.settings.dgTolerance);if(r.ready&&r.sell)set('EXIT_THESIS_RULE',r.reason);}
  else {const m=p.ma[20][j],pm=p.ma[20][j-1];if(previous&&m!=null&&pm!=null&&b.close<m&&previous.close<pm)set('EXIT_THESIS_FALLBACK','Rule phối hợp không có đối xứng đơn giản trên khung thoát khác; dự phòng công khai: hai nến mất MA20.',m);}
 }
 // Fixed-price reaction evidence at the level known TODAY, never a future-selected zone.
 if(plan.strongResistance&&['THESIS','HYBRID'].includes(plan.mode)&&daily.close>state.entry&&i>=40){
  const atr=ctx.packs.D.p.features.atr14[i]??daily.close*.02,span=daily.high-daily.low,loc=span>0?(daily.close-daily.low)/span:.5;
  if(loc<=.45&&daily.close<daily.open)for(const ht of ['W','M'] as const){if(tf==='M'||tf==='W'&&ht==='W')continue;const z=ctx.packs[ht],k=z.index[i];if(k<0)continue;for(const [name,v] of [['DG65',z.p.dg65[k]],['DG129',z.p.dg129[k]]] as const){if(v==null||v<=state.entry||Math.abs(daily.high-v)>Math.max(atr*.5,v*.005)||daily.close>v)continue;const read=resistanceAt(ctx.daily.slice(0,i+1),{low:v,high:v,labels:[name+' '+ht],major:true},40,ctx.packs.D.p.features.atr14.slice(0,i+1));if(read.grade==='STRONG'&&read.activeQualified>=2){set('EXIT_STRONG_DG',`${name} ${ht} ${v.toFixed(0)} có ${read.activeQualified} phản ứng đã trưởng thành trong40 phiên; hôm nay nến đỏ, close≤45% biên và bị từ chối. Chỉ chạm đường chưa đủ.`,v);break;}}
   if(result.reason)break;
  }
 }
 return result;
}
export function partialQuantity(original:number,remaining:number,plan:ExitPlan){const qty=Math.floor(original*plan.partialPct/100/100)*100;return qty>=100&&remaining-qty>=100?qty:0;}
