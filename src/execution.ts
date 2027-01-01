import type {ResearchPolicy} from './decision/research-policy';
import {gapRisk} from './alpha/gap-risk';
import {managedPlan} from './alpha/manage';
import {sizeShares} from './risk-sizing';
import {boardFor,limitsFor,planKind,priceTicket,priceIssue} from './entry-pricing';
import {resistanceAt,RESISTANCE_LABELS} from './resistance';
import {retestStop} from './risk-levels';
import {DEFAULT_COSTS,netRewardRisk,maxEntryAtNetRR,rrFrom,tradingCosts,type TransactionCosts} from './trading-costs';
import {closedDaily} from './money-flow/pack';
import {rankByMethodFit} from './method-fit';
import {computeFeatures} from './quant/indicators';
import {continuationAnchor,continuationLevels,swingProjection} from './continuation';
import {allLeading,playbookIsLead,referenceOnly,familyIsLead,SMART_FAMILIES} from './strategy-profile';
import {rangeAt} from './money-flow/range';
import type {SmartReadResult} from './strategy-lab/rules';
import {EXACT_SMART_PRESETS,RESEARCH_ENTRY_IDS} from './smart-filters';
import {vnDateFromUnix} from './quant/dates';
import {computeTf} from './quant/ichimoku';
import {closedFrameSeries} from './hold/technical.mjs';
import {contextualTargets,confirmedHighTargets,classifyTargetLevels,supplyRejections,clusterTargets,daggerSupportPlan,targetLevel,swingIsActive,recentRejection} from './trade-structure';
import type {TargetStructure,TargetLevel} from './trade-structure';
import { buildTechnicalMap } from './technical';
import type { Frame, TechnicalMap } from './technical';
import type { StrategyContext } from './quant/context';
import type { Candle, SmcSummary, StrategyResult, TradeSetupType } from './quant/types';
import type { Pivot, Settings, Ticket } from './model';

export type DecisionCode = 'BUY_NOW'|'PROBE'|'WAIT_PRICE'|'WAIT_BREAKOUT'|'WAIT_CONFIRMATION'|'WAIT_SETUP'|'LOW_RR'|'LOW_REWARD'|'EXTENDED'|'BLOCKED'|'NO_PLAN'|'COUNTERTREND_OFF';
export type BuyGateId = 'data'|'liquidity'|'priceFloor'|'setup'|'policy'|'veto'|'plan'|'price'|'volume'|'confirmation'|'reward'|'rr'|'budget'|'focus';
export interface BuyGate { id:BuyGateId; detail:string; ruleId?:string; actual?:number; threshold?:number; unit?:string }
export const DECISIONS:Record<DecisionCode,string>={BUY_NOW:'CÓ THỂ MUA',PROBE:'THĂM DÒ',WAIT_PRICE:'CHỜ VÙNG MUA',WAIT_BREAKOUT:'CHỜ BREAKOUT',WAIT_CONFIRMATION:'CHỜ XÁC NHẬN',WAIT_SETUP:'CHỜ SETUP',LOW_RR:'R:R CHƯA ĐỦ',LOW_REWARD:'BIÊN LỢI NHUẬN MỎNG',EXTENDED:'KHÔNG MUA ĐUỔI',BLOCKED:'BỎ QUA',NO_PLAN:'THIẾU KẾ HOẠCH',COUNTERTREND_OFF:'THĂM DÒ ĐANG TẮT'};
export interface Evidence {label:string;ok:boolean;role:'lead'|'confirm'|'context';source:string;weight:number}
export interface WatchLevel {label:string;value:number;frame:Frame}
export interface Playbook {
 id:'TREND_CONTINUATION'|'BREAKOUT'|'PULLBACK'|'RELIEF'|'REVERSAL'|'DG_RETEST'|'MA_BB'|'MA_RETEST'|'ICHI_RETEST'|'RULE_TRIGGER'|`RULE_TRIGGER:${string}`; ruleId?:string; signalSession?:string;variant?:string; setup:TradeSetupType; name:string; sources:string[]; thesis:string; trigger:string; triggerOk:boolean; candidate:boolean; countertrend:boolean;
 watchLevels?:WatchLevel[];
 triggerChecks?: {id:'price'|'volume'|'confirmation';detail:string;ok:boolean}[];
 earlySupportEligible?:boolean;earlyTriggerOk?:boolean;probeKind?:'EARLY_SUPPORT'|'COUNTERTREND';entryReferenceHigh?:number;maxChasePct?:number;evidence:Evidence[]; score:number; ticket:Ticket|null; blockers:string[]; decision:DecisionCode; reason:string;
}
export interface PlanSeed {structure?:TargetStructure;low:number;high:number;sl:number;entrySource:string;targets:number[];projectedTarget?:number;projectedTargetSource?:string;targetSource:string;riskMultiplier?:number;triggerOk?:boolean;maxChasePct?:number}
export function validLongLevels(low:number,high:number,sl:number,tp1:number,tp2:number|null):boolean {
 return [low,high,sl,tp1].every(Number.isFinite)&&sl>0&&sl<low&&low<=high&&tp1>high&&(tp2===null||(Number.isFinite(tp2)&&tp2>tp1));
}
/** A technical interval may have no executable portion after costs. */
export function ticketEntry(ticket:Ticket|null) {
 if (!ticket || ticket.state==='INVALIDATED'||ticket.state==='TARGET_PASSED'||
    !validLongLevels(ticket.low,ticket.high,ticket.sl,ticket.tp1,ticket.tp2))return null;
 if(ticket.pricing)return ticket.pricing.zone;
 const high=Math.min(ticket.high,ticket.maxBuyPrice);
 return Number.isFinite(high)&&high>=ticket.low?{low:ticket.low,high}:null;
}

export {longTradeEconomics,netRewardRisk,maxEntryAtNetRR} from './trading-costs';
/** One long-only plan. Structured targets are anchored to the entry thesis; passed TP expires the plan in decide/create. */
export function makeLongTicket(seed:PlanSeed,current:number,s:Settings):Ticket|null {
 const {low,sl}=seed;let high=seed.high;
 if(seed.structure&&(!Number.isFinite(seed.structure.atr)||seed.structure.atr<0||!Number.isFinite(seed.structure.minProfitPct)||seed.structure.minProfitPct<=0))return null;
 if(![current,low,high,sl].every(Number.isFinite)||current<=0||sl<=0||sl>=low||high<low)return null;
 const separation=seed.structure?Math.max(high*.02,seed.structure.atr):Math.max(high*.003,(high-sl)*.05);
 const classified=seed.structure?classifyTargetLevels(seed.structure.levels.filter(l=>l.value>Math.max(low,seed.structure!.entryAnchor ?? low)*(1+1e-8)),Math.max(high,seed.structure.entryAnchor??high),seed.structure.atr,seed.structure.minProfitPct):[];
 const zones=seed.structure?clusterTargets(classified,high,seed.structure.atr):[];
 for(const z of zones)if(z.major){const labels=z.labels.filter(label=>classified.some(l=>l.major&&l.label===label));if(labels.length)z.labels=labels;}
 const majors=zones.filter(z=>z.major);
 const tp1Zone=majors[0],tp2Zone=tp1Zone?majors.find(z=>z.low-tp1Zone.high>=separation):undefined;
 const targets=seed.structure?majors.map(z=>z.low):[...new Set(seed.targets.filter(v=>Number.isFinite(v)&&v>Math.max(low,current)*(1+1e-8)))].sort((a,b)=>a-b);
 let tp1=targets[0],tp2:number|null=seed.structure?(tp2Zone?.low ?? null):(targets.find(v=>v>tp1+separation) ?? null), targetSource=tp1Zone?tp1Zone.labels.join(' + '):seed.targetSource;
 if(tp1===undefined&&seed.projectedTarget && seed.projectedTarget>Math.max(high,current)){tp1=seed.projectedTarget;targetSource=seed.projectedTargetSource ?? 'Measured move của nền trước breakout · DỰ PHÓNG';tp2=null;}
 let tp2Projected=false;
 if(tp1!==undefined&&tp2==null&&seed.projectedTarget!=null&&seed.projectedTarget>tp1+separation){tp2=seed.projectedTarget;tp2Projected=true;}
 if(tp1===undefined)return null;
 // A near resistance inside the technical entry band caps the executable band; it is never skipped to invent a better R:R.
 high=Math.min(high,tp1*(1-1e-6));
 if(!validLongLevels(low,high,sl,tp1,tp2))return null;
 const entry=(low+high)/2, state:Ticket['state']=current<=sl?'INVALIDATED':current>=tp1?'TARGET_PASSED':current>=low&&current<=high?'IN_ZONE':current>high?'WAIT_RETEST':'WAIT_BREAKOUT';
 const {sellFactor:factor,buyFactor}=tradingCosts(s),buy=high*buyFactor,unitLoss=buy-sl*factor;
 if(!(unitLoss>0))return null;
 const maxProfitBuyPrice=seed.structure?Math.min(tp1/(1+seed.structure.minProfitPct/100),tp1-seed.structure.atr):undefined;
 const shares=sizeShares({capital:s.capital,riskPct:s.risk,riskMultiplier:seed.riskMultiplier??1,maxPositionPct:s.maxPosition,unitLoss,unitBuyCost:buy});
 return {low,high,entry,sl,tp1,tp2,...(seed.projectedTargetSource?{projectionSource:seed.projectedTargetSource}:{}),rr:netRewardRisk(entry,sl,tp1,s),rrWorst:netRewardRisk(high,sl,tp1,s),rrNow:rrFrom(current,sl,tp1,s),netRR:netRewardRisk(high,sl,tp1,s),netRRNow:current>sl&&current<tp1?netRewardRisk(current,sl,tp1,s):null,maxBuyPrice:Math.min(maxEntryAtNetRR(sl,tp1,s.minRR,s),maxProfitBuyPrice ?? Infinity),targetSource,entrySource:seed.entrySource,invalidation:'Hủy khi giá xuyên SL; gap / thanh khoản có thể làm lỗ thực tế vượt kế hoạch.',shares,position:shares*high,loss:shares*unitLoss,state,riskMultiplier:seed.riskMultiplier ?? 1,requiredRR:s.minRR,...(seed.structure?{tp1Zone,tp2Zone,obstacles:[...zones.filter(z=>z!==tp1Zone&&z!==tp2Zone&&z.low<(tp2 ?? tp1)),...clusterTargets(classified.filter(l=>!l.major&&l.value>Math.max(low,seed.structure!.entryAnchor ?? low)&&l.value<(tp2 ?? tp1)),high,seed.structure.atr).filter(z=>!zones.some(old=>!old.major&&old.low===z.low))].sort((a,b)=>a.low-b.low),tp2Projected,blockingResistance:zones.find(z=>z.barrier&&z.high>current&&z.low<=Math.max(high,seed.structure!.entryAnchor??high)+Math.max(high*seed.structure!.minProfitPct/100,seed.structure!.atr)),stopDistancePct:(1-sl/high)*100,stopAtr:seed.structure.atr>0?(high-sl)/seed.structure.atr:null,tp2Conditional:tp2Projected||!!tp2Zone&&zones.some(z=>z.major&&z!==tp1Zone&&z!==tp2Zone&&z.low>tp1&&z.low<tp2Zone.low),minProfitPct:seed.structure.minProfitPct,minMove:seed.structure.atr,maxProfitBuyPrice,stopSource:seed.structure.stopSource}:{})};
}
/** Remove invalid reference levels from all inherited strategy outputs, not just the main table. */
export function sanitizeStrategyLong(strategy:StrategyResult,currentPrice?:number,costs=DEFAULT_COSTS):StrategyResult {
 const s={...strategy,extras:{...strategy.extras},warnings:[...strategy.warnings]};
 for(const k of Object.keys(s.extras))if(/^(entry|sl$|stop|tp\d|target)/i.test(k))delete s.extras[k];
 if([s.entry,s.sl,s.tp1,s.tp2].every(v=>v===null))return s;
 if(s.entry==null||s.sl==null||s.tp1==null||(currentPrice!=null&&s.tp1<=currentPrice)||!validLongLevels(s.entry,s.entry,s.sl,s.tp1,null)){
  s.entry=s.sl=s.tp1=s.tp2=s.rr=null;s.warnings.push('Ẩn mức tham chiếu không hợp lệ cho lệnh mua: cần SL < entry < TP1.');return s;
 }
 if(s.tp2!==null&&(!Number.isFinite(s.tp2)||s.tp2<=s.tp1)){s.tp2=null;s.warnings.push('Ẩn TP2 vì không cao hơn TP1.');}
 s.rr=rrFrom(s.entry,s.sl,s.tp1,costs);return s;
}
export function sanitizeSmcLong(smc:SmcSummary|null,costs=DEFAULT_COSTS):SmcSummary|null {
 if(!smc)return null;
 const s={...smc};
 if(s.entryLow===null||s.entryHigh===null||s.sl===null||s.tp1===null||!validLongLevels(s.entryLow,s.entryHigh,s.sl,s.tp1,null)){
  if(s.entryLow!==null||s.tp1!==null)s.thesis=`SMC ${s.bias} / ${s.pd}: vùng tham chiếu chưa tạo được ticket long hợp lệ. Chờ setup và xác nhận mới.`;
  s.entryLow=s.entryHigh=s.sl=s.tp1=s.tp2=s.rr=null;
  // Preserve Quorum's structure signal, but never present it as an executable ticket.
  return s;
 }
 if(s.tp2!==null&&(!Number.isFinite(s.tp2)||s.tp2<=s.tp1))s.tp2=null;
 s.rr=rrFrom(s.entryHigh,s.sl,s.tp1,costs);return s;
}
/** Recompute size and executable cap together; never alter entry/SL/targets to improve R:R. */
export function ticketPolicy(t:Ticket,s:Settings,requiredRR=s.minRR,riskMultiplier=t.riskMultiplier):Ticket {
 if(t.pricing)return priceTicket(t,t.pricing.quote,s,t.pricing.rules,riskMultiplier);
 const {sellFactor:factor,buyFactor}=tradingCosts(s),buy=t.high*buyFactor,unitLoss=buy-t.sl*factor;
 const shares=sizeShares({capital:s.capital,riskPct:s.risk,riskMultiplier:riskMultiplier,maxPositionPct:s.maxPosition,unitLoss,unitBuyCost:buy});
 return {...t,requiredRR,riskMultiplier,shares,position:shares*t.high,loss:shares*unitLoss,maxBuyPrice:Math.min(maxEntryAtNetRR(t.sl,t.tp1,requiredRR,s),t.maxProfitBuyPrice ?? Infinity)};
}
const outsideChase = (p:Playbook,price:number) => !!p.entryReferenceHigh && price > p.entryReferenceHigh * (1 + (p.maxChasePct ?? 2.5) / 100);
const stopBreached = (t:Ticket,price:number) => price <= t.sl || t.state === 'INVALIDATED';
const targetPassed = (t:Ticket,price:number) => price >= t.tp1 || t.state === 'TARGET_PASSED';
const resistanceBlocks = (t:Ticket,price:number) => t.blockingResistance && price < t.blockingResistance.high;
const rewardBelow = (t:Ticket,price:number) => t.maxProfitBuyPrice != null && t.maxProfitBuyPrice < price;
const tradeEvidence = (p:Playbook) => p.evidence.filter(e=>e.role!=='context');
export function evidenceChecklist(p:Playbook) {
 const checks=tradeEvidence(p),passed=checks.filter(x=>x.ok).length;
 const actionable=p.decision==='BUY_NOW'||p.decision==='PROBE';
 // A fully met setup can still fail the price or risk gate. Early probes have their own decision.
 const score=actionable?100:checks.length?Math.min(99,Math.round(100*passed/checks.length)):0;
 return {passed,total:checks.length,actionable,score};
}
const fullyConfirmed = (p:Playbook,evidence = tradeEvidence(p)) => p.triggerOk && evidence.every(e=>e.ok);

/** Read the selected playbook at this quote using the full-buy policy.
 * The execution engine still owns the actual decision, including probes. */
export function fullBuyGates(p:Playbook,price:number,s:Settings):{gates:BuyGate[];complete:boolean} {
 const gates:BuyGate[] = [];
 for(const detail of new Set(p.blockers)){
  const ruleId=['VNINDEX giảm mạnh: tạm dừng mở mua mới.','VNINDEX giảm mạnh: tạm dừng thăm dò hồi.','Thị trường giảm mạnh; chờ thị trường ổn định.','Thị trường giảm mạnh; chưa mua nền MA.'].includes(detail)?'MARKET_FREEZE':detail.startsWith('VNINDEX bearish:')?'WEAK_MARKET_LEADER_REQUIRED':undefined;
  gates.push({id:'veto',detail,...(ruleId?{ruleId}:{})});
 }
 if(p.countertrend)gates.push({id:'policy',ruleId:s.allowCountertrend?'COUNTERTREND_PROBE_ONLY':'COUNTERTREND_DISABLED',detail:s.allowCountertrend?'Setup ngược xu hướng chỉ xét thăm dò.':'Setup ngược xu hướng; cấu hình hiện tắt thăm dò.'});
 const t=p.ticket;
 if(p.decision==='EXTENDED'||outsideChase(p,price)||(t&&targetPassed(t,price))){
  return {gates:[...gates,{id:'plan',detail:'Kế hoạch đã quá vùng vào hoặc tới TP1. Chờ setup mới.'}],complete:false};
 }
 if(!t||!validLongLevels(t.low,t.high,t.sl,t.tp1,t.tp2)){
  return {gates:[...gates,{id:'plan',detail:'Chưa có bộ entry, SL và TP1 hợp lệ.'}],complete:false};
 }
 if(stopBreached(t,price))return {gates:[...gates,{id:'plan',detail:'Giá đã chạm hoặc xuyên SL. Chờ cấu trúc mới.'}],complete:false};

 const full=t.pricing && p.probeKind==='EARLY_SUPPORT'
   ? priceTicket(t,price,s,limitsFor(planKind(p.id,p.countertrend,s),s,t.pricing.rules.board),1)
   : ticketPolicy(t,s,s.minRR,p.countertrend?.5:1);
 const inZone=price>=t.low&&price<=t.high;
 if(!inZone)gates.push({id:'price',detail:`Giá ${price>t.high?'trên':'dưới'} vùng kỹ thuật ${t.low.toFixed(0)}–${t.high.toFixed(0)} VNĐ.`});
 const evidence=tradeEvidence(p);
 if(!fullyConfirmed(p,evidence)){
  const missing=p.triggerChecks?.filter(check=>!check.ok);
  if(missing?.length)gates.push(...missing.map(({id,detail})=>({id,detail})));
  else gates.push({id:'confirmation',detail:evidence.filter(e=>!e.ok).map(e=>e.label).join(' · ')||p.trigger});
 }
 if(resistanceBlocks(t,price))gates.push({id:'confirmation',detail:`Cần vượt cản cung ${t.blockingResistance!.high.toFixed(0)} VNĐ và xác nhận theo setup.`});

 if(full.pricing){
  const {zone,binding}=full.pricing;
  const issue=priceIssue(full);
  if(issue)gates.push({id:binding==='RR'?'rr':binding==='PROJECTION'?'plan':'reward',detail:issue});
  if(zone&&inZone&&(price<zone.low||price>zone.high))gates.push({id:'price',detail:`Chờ giá trong vùng sau phí ${zone.low}–${zone.high} đ.`});
  if(zone&&full.shares<100)gates.push({id:'budget',detail:'Ngân sách không đủ một lô tại trần mua.'});
  return {gates,complete:true};
 }
 // Out of the technical zone, test economics at its lowest price for feasibility.
 const quote=inZone?price:t.low;
 if(rewardBelow(t,quote))gates.push({id:'reward',detail:`Dư địa tới TP1 chưa đạt ${t.minProfitPct}% và 1 ATR14 ở ${quote.toFixed(0)} VNĐ.`});
 const rr=netRewardRisk(quote,t.sl,t.tp1,s);
 if(rr<s.minRR)gates.push({id:'rr',detail:`R:R ròng ${rr.toFixed(2)}x tại ${quote.toFixed(0)} VNĐ · cần ≥ ${s.minRR}x.`});
 if(full.shares<100)gates.push({id:'budget',detail:'Vốn và ngân sách rủi ro hiện chỉ cho phép dưới 100 cổ phiếu.'});
 return {gates,complete:true};
}
export function decide(p:Playbook,price:number,s:Settings):{decision:DecisionCode;reason:string;probeKind?:Playbook['probeKind']} {
 if(!p.candidate)return {decision:'WAIT_SETUP',reason:'Chưa có cấu trúc đủ rõ để tạo setup.'};
 if(p.blockers.length)return {decision:'BLOCKED',reason:p.blockers.join(' ')};
 const t=p.ticket;
 if(outsideChase(p,price))return {decision:'EXTENDED',reason:'Giá đã chạy quá vùng vào của setup. Hủy ticket cũ; chờ nền/retest mới, không vẽ TP cũ dưới giá hiện tại.'};
 if(p.countertrend&&!s.allowCountertrend)return {decision:'COUNTERTREND_OFF',reason:'Đã nhận diện cơ hội ngược xu hướng; bật thăm dò trong Settings để xét thực thi.'};
 if(!t)return {decision:'NO_PLAN',reason:'Chưa tìm được đồng thời vùng vào, điểm hủy và kháng cự hợp lệ cho lệnh mua.'};
 if(!validLongLevels(t.low,t.high,t.sl,t.tp1,t.tp2))return {decision:'NO_PLAN',reason:'Ticket long không hợp lệ.'};
 if(stopBreached(t,price))return {decision:'BLOCKED',reason:'Giá hiện tại đã dưới SL. Chờ hình thành cấu trúc mới.'};
 if(targetPassed(t,price))return {decision:'EXTENDED',reason:'Giá đã tới/vượt TP1 của kế hoạch. Không dùng mục tiêu cũ để mua mới.'};
 const lead=p.evidence.filter(x=>x.role==='lead'),confirm=p.evidence.filter(x=>x.role==='confirm');
 const confirmed=fullyConfirmed(p,[...lead,...confirm]);
 // Early entry is a separate support policy, never a generic downgrade of failed breakouts.
 const supportCap=t.high;
 const early=!!s.allowEarlyProbe&&(!p.countertrend||s.allowCountertrend&&['DG_RETEST','MA_BB','MA_RETEST','ICHI_RETEST'].includes(p.id))&&!!p.earlySupportEligible&&['MA_BB','DG_RETEST','PULLBACK','MA_RETEST','ICHI_RETEST'].includes(p.id)
  &&price<=supportCap&&lead.length>0&&lead.every(x=>x.ok)&&(p.triggerOk||p.earlyTriggerOk)&&confirm.filter(x=>!x.ok).length<=1;
 if(t.pricing){
  // Only substitute the half-risk ticket when this quote qualifies. A waiting plan
  // keeps its full-buy thresholds, so the displayed zone and reason stay aligned.
  const candidate=early&&!confirmed?priceTicket(t,price,s,limitsFor('PROBE',s,t.pricing.rules.board),.5):null;
  const band=candidate?.pricing?.zone;
  const probe=!!band&&price>=band.low&&price<=band.high;
  const test=probe?candidate!:t;
  const {zone,binding,rules}=test.pricing!;
  if(!zone)return {decision:binding==='PROJECTION'?'NO_PLAN':binding==='RR'?'LOW_RR':'LOW_REWARD',reason:priceIssue(test)!};
  if(!confirmed&&!probe)return {decision:p.id==='BREAKOUT'&&price<zone.low?'WAIT_BREAKOUT':'WAIT_CONFIRMATION',
   reason:[...lead,...confirm].filter(x=>!x.ok).map(x=>x.label).join(' · ')||p.trigger};
  if(price<zone.low||price>zone.high)return {decision:'WAIT_PRICE',reason:`Chờ giá trong vùng ${zone.low}–${zone.high} đ và xác nhận lại.`};
  if(resistanceBlocks(t,price))return {decision:'WAIT_CONFIRMATION',reason:`Chờ vượt cản cung ${t.blockingResistance!.high.toFixed(0)} đ và xác nhận lại.`};
  if(test.shares<100)return {decision:'NO_PLAN',reason:probe?'Ngân sách thăm dò không đủ một lô tại trần mua.':'Ngân sách không đủ một lô tại trần mua.'};
  const reason=`${p.name} · R:R ròng tại trần ${test.netRR.toFixed(2)}× ≥ ${rules.rr}×.`;
  if(probe||p.countertrend)return {decision:'PROBE',probeKind:probe?'EARLY_SUPPORT':'COUNTERTREND',reason:reason+' Thăm dò với 50% ngân sách rủi ro.'};
  return {decision:'BUY_NOW',reason};
 }
 const floor=Math.max(1,Math.min(s.minRR,s.probeMinRR ?? 1));
 const earlyTicket=early?ticketPolicy(t,s,floor,.5):null;
 const fullTicket=ticketPolicy(t,s,s.minRR,p.countertrend?.5:1);
 const allowed=earlyTicket ?? fullTicket;
 // Report the missing trigger before economic rejection; both are still required.
 if(!confirmed&&!early)return {decision:p.id==='BREAKOUT'&&price<t.low?'WAIT_BREAKOUT':'WAIT_CONFIRMATION',reason:([...lead,...confirm].filter(x=>!x.ok).map(x=>x.label).join('; ')||p.trigger)+' · Chưa xét mua: cần xác nhận trước; xem thêm R:R và biên giá trong ticket.'};
 if(rewardBelow(t,t.low))return {decision:'LOW_REWARD',reason:`Cản chính ${t.tp1.toFixed(0)} quá gần vùng entry: cần dư địa tối thiểu ${t.minProfitPct}% và 1 ATR14. Không bỏ qua cản để nâng TP; chờ điểm vào / cấu trúc mới.`};
 if(allowed.maxBuyPrice<t.low)return {decision:'LOW_RR',reason:`Không có giá trong entry đạt R:R ròng ${allowed.requiredRR} tới TP1 ${t.tp1.toFixed(0)} (SL ${t.sl.toFixed(0)}). Giá tối đa ${allowed.maxBuyPrice.toFixed(0)} thấp hơn đáy entry ${t.low.toFixed(0)}; cần cấu trúc vào mới, không chỉ chờ cùng vùng giá.`};
 if(price>t.high)return {decision:'WAIT_PRICE',reason:`Chờ giá về vùng ${t.low.toFixed(0)}–${t.high.toFixed(0)} VNĐ rồi đánh giá lại xác nhận.`};
 if(price<t.low)return {decision:p.id==='BREAKOUT'?'WAIT_BREAKOUT':'WAIT_CONFIRMATION',reason:`Giá chưa lấy lại mép dưới vùng ${t.low.toFixed(0)} VNĐ. ${p.trigger}`};
 if(t.blockingResistance&&resistanceBlocks(t,price))return {decision:'WAIT_CONFIRMATION',reason:`Cản gần ${t.blockingResistance.low.toFixed(0)}–${t.blockingResistance.high.toFixed(0)} có phản ứng cung: ${t.blockingResistance.labels.join(' + ')}. TP xa là mục tiêu có điều kiện; cần vượt và xác nhận theo setup trước khi mở mới.`};
 if(!confirmed&&!early)return {decision:p.id==='BREAKOUT'&&price<t.low?'WAIT_BREAKOUT':'WAIT_CONFIRMATION',reason:[...lead,...confirm].filter(x=>!x.ok).map(x=>x.label).join('; ')||p.trigger};
 if(t.maxProfitBuyPrice!=null&&rewardBelow(t,price))return {decision:'LOW_REWARD',reason:`Biên lợi nhuận đến cản chính chưa đủ ${t.minProfitPct}% và 1 ATR14. Chỉ xét giá ≤${t.maxProfitBuyPrice.toFixed(0)} trong vùng entry; không dịch TP xa hơn.`};
 const rr=netRewardRisk(price,t.sl,t.tp1,s);
 if(confirmed&&rr>=s.minRR){
  if(fullTicket.shares<100)return {decision:'NO_PLAN',reason:'Ngân sách rủi ro/tỷ trọng chưa đủ một lô 100 cổ phiếu.'};
  return {decision:p.countertrend?'PROBE':'BUY_NOW',...(p.countertrend?{probeKind:'COUNTERTREND' as const}:{}),reason:`${p.name}: các điều kiện dẫn dắt và xác nhận đã đạt; R:R ròng tại giá D1 ${rr.toFixed(2)} ≥ ${s.minRR}.`};
 }
 if(earlyTicket&&rr>=floor){
  if(earlyTicket.shares<100)return {decision:'NO_PLAN',reason:'Ngân sách thăm dò giảm còn 50% chưa đủ một lô 100 cổ phiếu.'};
  const missing=confirm.filter(x=>!x.ok).map(x=>x.label);
  return {decision:'PROBE',probeKind:'EARLY_SUPPORT',reason:`Thăm dò tại hỗ trợ: giá ở phần dưới entry, giữ hỗ trợ và có nến kích hoạt; R:R ròng ${rr.toFixed(2)} ≥ ${floor}. Dùng 50% ngân sách rủi ro.${missing.length?' Xác nhận còn thiếu: '+missing.join('; ')+'.':''}${rr<s.minRR?' Chưa đạt R:R mua đầy đủ '+s.minRR+'.':''} Không tự gia tăng; chỉ xét lại sau xác nhận mới.`};
 }
 if(!confirmed)return {decision:p.id==='BREAKOUT'&&price<t.low?'WAIT_BREAKOUT':'WAIT_CONFIRMATION',reason:[...lead,...confirm].filter(x=>!x.ok).map(x=>x.label).join('; ')||p.trigger};
 return {decision:'LOW_RR',reason:`R:R ròng ${rr.toFixed(2)} chưa đạt ${s.minRR}; chưa đủ điều kiện thăm dò tại hỗ trợ. Giữ nguyên TP/SL.`};
}

export type DailyTriggers=Partial<Record<import('./smart-filters').SmartId,
 Pick<SmartReadResult,'trigger'|'ready'|'anchor'|'stop'|'knownAt'|'reason'|'next'|'projectedTarget'>>>;
export function buildPlaybooks(ctx:StrategyContext,pivots:Pivot[],s:Settings,dataBlockers:string[],technical:TechnicalMap=buildTechnicalMap(ctx.candles,s,s.dgTolerance),smart?:{reads:{D:DailyTriggers}},clock=Date.now(),methodVariants?:Playbook[],experiment?:ResearchPolicy):Playbook[] {
 // Chỉ rút nhãn khỏi điều kiện cấp vé thử. Giữ nguyên bối cảnh, chỉ báo và RS thực.
 const regime=experiment?.ignoreMarketGates?undefined:ctx.regime;
 const {snap:c,ichi,divergence:d,smc}=ctx, candles=ctx.candles,n=candles.length,last=candles.at(-1)!,prev=candles.at(-2) ?? last,price=c.close,atr=c.atr14 ?? price*.025,buffer=Math.max(atr*.25,price*.003);
 const before=candles.slice(-21,-1), high20=Math.max(...before.map(x=>x.high)),low20=Math.min(...before.map(x=>x.low));
 const baseSpan=high20-low20,baseWidth=baseSpan/Math.max(low20,1),volBefore=before.reduce((sum,x)=>sum+x.volume,0)/before.length,rvol=volBefore>0?last.volume/volBefore:0;
 const loc=last.high>last.low?(price-last.low)/(last.high-last.low):.5;
 const trendUp=c.aboveMa50&&(c.ma50Slope ?? 0)>0,trendDown=!c.aboveMa50&&(c.ma50Slope ?? 0)<0;
 const bullBar=price>last.open&&loc>=.6,regularBull=d.confirmed&&d.kind==='bull_reg',hiddenBull=d.confirmed&&d.kind==='bull_hid';
 const demand=rvol>=1.25&&bullBar;
 const vsa=ctx.vsa;
 const support=pivots.filter(x=>x.kind==='L'&&x.i>=n-80&&x.price<price).at(-1);
 const priorLows=pivots.filter(x=>x.kind==='L'&&x.i>=n-100),lastLow=priorLows.at(-1);
 const highs=pivots.filter(x=>x.kind==='H'&&x.i>=n-250).map(x=>x.price);
 const structuralTargets=[...technical.levels.filter(l=>l.role==='RESISTANCE').map(l=>l.value),...highs,...[ichi.d.kijun,ichi.d.cloudTop,ichi.w.kijun,ichi.w.cloudTop].filter((v):v is number=>v!=null)];
 const contextual=s.targetPolicy==='CONTEXTUAL'&&trendUp&&c.aboveMa20&&(c.cmf20??-1)>=0&&regime!=='BEAR'&&regime!=='STRONG_BEAR';
 const reaction=(p:Pivot)=>atr>0?(p.price-Math.min(...candles.slice(p.i+1,Math.min(n,p.i+11)).map(b=>b.low)))/atr:undefined;
 const targetCatalog:TargetLevel[]=[
  ...technical.levels.filter(l=>l.kind!=='KUMO').map(l=>{const t=targetLevel(l),rejected=recentRejection(candles,t.value,atr)||supplyRejections(candles,t.value,atr)>=2;return {...t,major:t.major||rejected,barrier:rejected};}),
  ...(['D','W','M'] as const).flatMap(frame=>{const pair=technical.levels.filter(l=>l.frame===frame&&l.kind==='KUMO');if(!pair.length)return [];const bottom=Math.min(...pair.map(l=>l.value)),top=Math.max(...pair.map(l=>l.value));if(price>=top)return [];return [{value:price<bottom?bottom:top,upper:top,label:`Kumo ${frame} · ${price<bottom?'mép vào':'mép thoát'} vùng ${bottom.toFixed(0)}–${top.toFixed(0)}`,kind:'KUMO' as const,frame,major:true,barrier:recentRejection(candles,price<bottom?bottom:top,atr)||supplyRejections(candles,price<bottom?bottom:top,atr)>=2}];}),
  ...pivots.filter(p=>p.kind==='H'&&p.i>=n-250).map(p=>({value:p.price,label:`Swing high D · ${new Date(p.time*1000).toISOString().slice(0,10)}${swingIsActive(candles,p.price,p.confirmedI,atr)?'':' · đã vượt, mốc theo dõi'}`,kind:'SWING' as const,frame:'D' as const,
   reactionAtr:reaction(p),barrier:recentRejection(candles,p.price,atr)||supplyRejections(candles,p.price,atr)>=2,major:swingIsActive(candles,p.price,p.confirmedI,atr)&&p.price-Math.min(...candles.slice(p.i+1,Math.min(n,p.i+11)).map(x=>x.low))>=atr*1.5})),
  ...[smc.swingHigh].flatMap(v=>{if(v==null)return [];const h=pivots.filter(p=>p.kind==='H'&&Math.abs(p.price/v-1)<.001).at(-1);return [{value:v,label:'SMC major high',kind:'SWING' as const,frame:'D' as const,reactionAtr:h?reaction(h):undefined,barrier:recentRejection(candles,v,atr)||supplyRejections(candles,v,atr)>=2,major:h?swingIsActive(candles,v,h.confirmedI,atr):true}];})
 ];
 for(const scale of ['SHORT','MEDIUM'] as const){const r=rangeAt(candles,undefined,scale);if(r&&r.high>price&&swingIsActive(candles,r.high,r.knownAt,atr))targetCatalog.push({value:r.high,label:`Biên trên range ${scale} · ${r.highTouches} swing test`,kind:'RANGE',frame:'D',major:true});}
 const enhanced=s.planMode!=='CLASSIC',board=boardFor(s,ctx.symbol,vnDateFromUnix(last.time));
 // Only completed daily bars can promote a checkpoint to a supply barrier.
 const cc=closedDaily(candles,clock);
 if(enhanced){
  const series=ctx.features.atr14.slice(0,cc.length);
  for(const level of targetCatalog.filter(l=>l.value>price)){
   const read=resistanceAt(cc,{low:level.value,high:level.upper??level.value,labels:[level.label],major:level.major},40,series);
   const frames=new Set(targetCatalog.filter(other=>other.value>price&&
     Math.abs(other.value-level.value)<=read.tolerance).map(other=>other.frame));
   level.score=read.score==null?null:read.score?read.score+10*(frames.size-1):0;
   if(read.activeQualified>0&&(read.grade==='STRONG'||read.grade==='MODERATE')){
    level.major=level.barrier=true;
    level.note=level.score+'/100 · '+[...frames].join('/')+' · '+RESISTANCE_LABELS[read.grade]+' · '+read.activeQualified+' lần từ chối trong 40 phiên';
   }
  }
 }
 const structure=(id:Playbook['id'],stopSource:string,entryAnchor:number,excluded:string[]=[],hasProjection=false):TargetStructure=>({
  levels:contextualTargets(targetCatalog.filter(l=>l.value>price&&!excluded.includes(l.label)),contextual,hasProjection),
  entryAnchor,atr,minProfitPct:s.minProfitPct ?? 3,stopSource
 });
 const supply=vsa!=='DISTRIBUTION'&&rvol>=1.5&&loc<=.3&&price<last.open;
  const bearishDiv=bearishDivergenceVeto(d,c.cmf20,technical.bands.D.maLoss,s);
 const sources={trend:'Phá đỉnh và kiểm định MA',location:'Vị trí giá và RSI',scanner:'Ichimoku, VSA và phân kỳ',live:'Khối lượng, biên nến, giá đóng và CMF',structure:'SMC, BOS/CHoCH và vùng chiết khấu'};
 const ev=(label:string,ok:boolean,role:Evidence['role'],source:string,weight=1):Evidence=>({label,ok,role,source,weight:role==='context'?0:weight});
 const rs20=exactRelativeStrength(candles,ctx.benchmarkCandles??[],20),rs60=exactRelativeStrength(candles,ctx.benchmarkCandles??[],60);
 const selectiveLeader=trendUp&&c.aboveMa20&&n>20&&price>candles[n-21].close&&rs20!=null&&rs20>0&&rs60!=null&&rs60>0&&(c.cmf20??-1)>=0&&!bearishDiv&&!supply;
 const freeze=regime==='STRONG_BEAR'&&!experiment?.ignoreMarketFreeze;
 const weakLeader=(regime==='BEAR'||(experiment?.strongBearLeader??s.alphaExposure)&&regime==='STRONG_BEAR')&&s.allowCountertrend&&selectiveLeader;
 const earlyContext=regime!=='BEAR'||weakLeader;
 const baseBlock=[...dataBlockers,...(freeze&&!weakLeader?['VNINDEX giảm mạnh: tạm dừng mở mua mới.']:[]),...(supply?['Nến phân phối/cung áp đảo: chưa mở lệnh mua.']:[])];
 const trendBlock=[...baseBlock,...((regime==='BEAR'||regime==='STRONG_BEAR')&&!weakLeader?['VNINDEX bearish: chỉ xét leader RS20/60 dương, tăng20 phiên, giữ MA20/50, CMF không âm và bật thăm dò.']:[]),...(bearishDiv?['Phân kỳ âm xác nhận xung đột với mua thuận xu hướng.']:[])];
 const gapSample=enhanced&&s.alphaGap?gapRisk(cc,board,clock):null;
 const create=(p:Omit<Playbook,'score'|'decision'|'reason'>):Playbook=>{
  if(regime==='STRONG_BEAR'&&weakLeader)p={...p,countertrend:true};
  const result:Playbook={...p,score:0,decision:'WAIT_SETUP',reason:''};
  if(gapSample&&result.ticket)result.ticket={...result.ticket,gapSample};
  if(enhanced&&result.ticket&&contextual&&s.alphaRunner&&!p.countertrend&&cc.length){
   const kind=planKind(p.id,false,s);
   result.ticket={...result.ticket,managed:managedPlan(kind,vnDateFromUnix(cc.at(-1)!.time),s.pricingProfiles?.[kind]?.tp1Pct)};
  }
  // Vượt đỉnh khi phía trên chưa có kháng cự xác nhận: đánh dấu để định giá theo rủi ro tới SL.
  // Loại 10 nến gần nhất khỏi đỉnh so sánh để các phiên ngay sau breakout vẫn được tính.
  if(enhanced&&s.alphaBlueSky&&result.ticket&&!result.ticket.tp1Zone&&(result.id==='BREAKOUT'||result.id==='TREND_CONTINUATION')){
   const prior=candles.slice(-262,-10);
   if(prior.length>=200&&price>=Math.max(...prior.map(b=>b.high)))result.ticket={...result.ticket,blueSky:true};
  }
  if(enhanced&&result.ticket)result.ticket=priceTicket(result.ticket,price,s,limitsFor(planKind(p.id,p.countertrend,s),s,board),p.countertrend?.5:result.ticket.riskMultiplier,regime==='BEAR'||regime==='STRONG_BEAR');
  Object.assign(result,decide(result,price,s));
  if(enhanced&&result.ticket&&result.probeKind==='EARLY_SUPPORT')result.ticket=priceTicket(result.ticket,price,s,limitsFor('PROBE',s,board),.5);
  result.score=evidenceChecklist(result).score;
  if(!enhanced&&result.ticket){result.ticket=ticketPolicy(result.ticket,s,result.probeKind==='EARLY_SUPPORT'?Math.max(1,Math.min(s.minRR,s.probeMinRR ?? 1)):s.minRR,result.decision==='PROBE'?.5:result.ticket.riskMultiplier);}if(result.decision==='EXTENDED')result.ticket=null;if(weakLeader&&['BREAKOUT','PULLBACK'].includes(result.id)&&result.decision==='PROBE')result.reason='Leader trong thị trường yếu; chỉ 50% ngân sách rủi ro. '+result.reason;return result;};
 const breakoutCross=price>high20,breakoutVolume=rvol>=1.3,breakoutClose=loc>=.65;
 const breakoutDemand=(c.cmf20 ?? 0)>0||(c.relativeStrength60d ?? -1)>0;
 const breakoutTrigger=breakoutCross&&breakoutVolume&&breakoutClose;
 const breakoutChecks:Playbook['triggerChecks']=[
  {id:'confirmation',ok:trendUp,detail:'Chờ giá trên MA50 và MA50 đang tăng.'},
  {id:'price',ok:breakoutCross,detail:`Chờ đóng vượt đỉnh 20 phiên ${high20.toFixed(0)} VNĐ.`},
  {id:'volume',ok:breakoutVolume,detail:`RVOL ${rvol.toFixed(2)}x · breakout cần ≥ 1,30x.`},
  {id:'confirmation',ok:breakoutClose,detail:`Vị trí đóng cửa ${Math.round(loc*100)}% biên nến · cần ≥ 65%.`},
  {id:'confirmation',ok:breakoutDemand,detail:'Chờ CMF dương hoặc RS60 vượt VNINDEX.'},
 ];
 const nearBreakout=price>=high20-atr*1.5&&price<=high20+atr*2;
 const compressed=c.bbSqueeze||ctx.dryup.dryup||baseWidth<=.15;
 const breakoutCandidate=(trendUp||c.aboveMa200)&&((nearBreakout&&compressed)||price>high20);
 const breakoutLow=high20-buffer*.3,breakoutHigh=high20+Math.max(buffer,atr*.4);
 const breakoutSl=Math.min(breakoutLow-buffer,Math.min(...candles.slice(-6,-1).map(x=>x.low))-buffer);
 const breakout=create({...methodVariants&&Number.isFinite(high20)?{watchLevels:[{label:'Đỉnh 20 phiên trước',value:high20,frame:'D'}]}:{},entryReferenceHigh:breakoutHigh,id:'BREAKOUT',setup:'UPTREND_BREAKOUT_CONTINUATION',name:'Breakout / tiếp diễn',sources:[sources.trend,sources.location,sources.live],thesis:'Nền giá có bối cảnh tăng; chỉ theo cú phá đỉnh 20 phiên trước khi volume và vị trí đóng cửa xác nhận.',trigger:`Đóng cửa vượt ${high20.toFixed(0)} VNĐ, RVOL ≥1.3 và đóng ở ≥65% biên nến.`,triggerOk:breakoutTrigger,triggerChecks:breakoutChecks,candidate:breakoutCandidate,countertrend:regime==='BEAR',blockers:trendBlock,evidence:[ev('Giá trên MA50 và MA50 đang tăng',trendUp,'lead',sources.trend,3),ev('Nền hẹp / co biên hoặc cạn cung',compressed,'context',sources.live,1),ev('Đóng cửa vượt đỉnh 20 phiên trước',breakoutCross,'lead',sources.trend,3),ev('RVOL ≥1.3 và đóng gần đỉnh nến',breakoutVolume&&breakoutClose,'confirm',sources.live,2),ev('CMF >0 hoặc RS60 vượt VNINDEX',breakoutDemand,'confirm',sources.location,2)],ticket:breakoutCandidate?makeLongTicket({structure:structure('BREAKOUT','Dưới đáy nền 5 phiên trước, có đệm ATR',high20,[],true),low:breakoutLow,high:breakoutHigh,sl:breakoutSl,entrySource:'Đỉnh 20 phiên TRƯỚC phiên hiện tại',targets:structuralTargets,projectedTarget:breakoutHigh+baseSpan,targetSource:'Kháng cự swing high xác nhận phía trên'},price,s):null});
 const ca=continuationAnchor(cc,cc.length===candles.length?ctx.features:computeFeatures(cc),s),caActive=!!ca&&!ca.invalidated&&!ca.expired&&cc.length===candles.length;
 const ct=ca&&caActive?makeLongTicket({low:ca.low,high:ca.high,sl:ca.sl,entrySource:`CONT-1 · vượt đỉnh nền ${ca.period} phiên ${ca.ceiling.toFixed(0)} · neo ${ca.session}`,targets:[],projectedTarget:ca.projectedTarget,projectedTargetSource:ca.projectionSource,targetSource:'Cản tại ngày hình thành CONT-1',structure:{levels:continuationLevels(candles,ca,s).filter(l=>l.value>Math.max(candles[ca.index].close,ca.ceiling)),entryAnchor:ca.ceiling,atr:ca.atr,minProfitPct:s.minProfitPct??3,stopSource:`${ca.period===20?'Dưới đáy nến breakout và mốc vượt nền':'Dưới đáy nền5 phiên '+ca.floor.toFixed(0)} tại ${ca.session}; trừ đệm max(0.25 ATR, 0.3% đỉnh nền)`}},candles[ca.index].close,s):null;
 if(ct&&ca){ct.state=price<=ct.sl?'INVALIDATED':price>=ct.tp1?'TARGET_PASSED':price>=ct.low&&price<=ct.high?'IN_ZONE':price>ct.high?'WAIT_RETEST':'WAIT_BREAKOUT';ct.rrNow=ct.netRRNow=rrFrom(price,ct.sl,ct.tp1,s);ct.planId=`CONT-1:${ca.session}:${ca.period}`;ct.planSession=ca.session;ct.validUntilSession=candles[ca.expiresIndex]?vnDateFromUnix(candles[ca.expiresIndex].time):undefined;ct.validForBars=8;ct.ageBars=n-1-ca.index;}
 const continuation=create({...methodVariants&&ca?{watchLevels:[{label:'Mốc breakout CONT-1',value:ca.ceiling,frame:'D'}]}:{},id:'TREND_CONTINUATION',signalSession:ca?.session,setup:'UPTREND_BREAKOUT_CONTINUATION',name:'Tiếp diễn xu hướng · mốc cố định CONT-1',sources:['CONT-1 · breakout20 hoặc nền nghỉ5 trong xu hướng MA20/50'],candidate:caActive,countertrend:regime==='BEAR',entryReferenceHigh:ca?.high,maxChasePct:0,triggerOk:caActive&&price>=(ca?.ceiling??Infinity),blockers:trendBlock,thesis:'Mua tiếp diễn sau một sự kiện vượt nền đã chốt; giữ nguyên entry, SL, bản đồ cản và phép chiếu trong8 phiên. Không đòi volume breakout lặp lại mỗi ngày.',trigger:ca?`Giữ trên mốc cố định ${ca.ceiling.toFixed(0)} của ${ca.session}, không vi phạm SL ${ca.sl.toFixed(0)}; chỉ xét trong entry và cap sau phí. Hết8 phiên cần sự kiện mới.`:'Cần vượt nền20 có RVOL≥1.3 hoặc nền nghỉ5 (≥2 phiên không tăng, range≤4 ATR) có RVOL≥1; close xanh ở≥55% biên, trên MA20>MA50 tăng và CMF≥0.',evidence:[ev('Xu hướng MA50 còn tăng',trendUp,'lead','MA50',3),ev('Có breakout đã chốt, chưa hết8 phiên hoặc thủng SL',caActive,'lead','CONT-1',3),ev('Giữ trên mốc breakout cố định',caActive&&price>=(ca?.ceiling??Infinity),'confirm','CONT-1',2),ev('Giá giữ MA20, CMF không âm',c.aboveMa20&&(c.cmf20??-1)>=0,'confirm','MA20 / CMF',2)],ticket:caActive?ct:null});
 const wave=trendUp?swingProjection(cc,s):null;
 const waveSeed=wave?{projectedTarget:wave.target,projectedTargetSource:wave.source}:{};
 const supports: {v:number|null|undefined;label:string;frame:Frame}[]=[{v:c.ema20,label:'EMA20',frame:'D'},...technical.levels.filter(l=>l.kind==='TENKAN'||l.kind==='KIJUN').map(l=>({v:l.value,label:l.label,frame:l.frame})),{v:support?.price,label:'Swing low',frame:'D'}];
 const anchor=supports.filter((x):x is {v:number;label:string;frame:Frame}=>x.v!=null&&Number.isFinite(x.v)&&x.v>0&&x.v<=price+atr*.5&&x.v>=price-atr*3).sort((a,b)=>Math.abs(a.v-price)-Math.abs(b.v-price))[0];
 const pullbackCandidate=trendUp&&!!anchor&&((c.ret5d ?? 0)<=.03||(c.rsi14 ?? 100)<=65);
 const drySupply=rvol<1||ctx.dryup.dryup||vsa==='DRY_VOLUME',pullbackDemand=drySupply||demand||(c.cmf20 ?? 0)>0;
 const pullbackTrigger=bullBar&&(price>=prev.close||hiddenBull||ichi.tenkanCrossUp);
 const pLow=anchor?anchor.v-buffer:0,pHigh=anchor?anchor.v+Math.max(buffer,atr*.5):0;
 const pBaseline=anchor?Math.min(pLow-buffer,support&&support.price>=anchor.v-atr*2?support.price-buffer:anchor.v-atr):0;
 const pSl=enhanced&&anchor&&cc.length===n?retestStop(cc,anchor.v,pLow,atr,pBaseline):pBaseline;
 const pullback=create({...methodVariants&&anchor?{watchLevels:[{label:anchor.label,value:anchor.v,frame:anchor.frame}]}:{},earlySupportEligible:earlyContext&&!!anchor&&price>=anchor.v&&!technical.bands.D.maLoss&&!bearishDiv&&(c.cmf20 ?? -1)>=-.03,entryReferenceHigh:pHigh,id:'PULLBACK',setup:'PULLBACK_UPTREND',name:'Pullback / hồi phục từ hỗ trợ',sources:[sources.location,sources.trend,sources.scanner],thesis:'Giữ xu hướng MA50; mua nhịp điều chỉnh về EMA20/Tenkan/Kijun/swing low sau khi cung hạ nhiệt và có nến phục hồi. Không tự thay entry bằng OTE SMC.',trigger:'Nến xanh đóng ở nửa trên, phục hồi so với phiên trước hoặc có phân kỳ ẩn / Tenkan cross.',triggerOk:pullbackTrigger,candidate:pullbackCandidate,countertrend:regime==='BEAR',blockers:trendBlock,evidence:[ev('Xu hướng MA50 còn tăng',trendUp,'lead',sources.trend,3),ev('Có hỗ trợ EMA20/Tenkan/Kijun/swing low gần giá',!!anchor,'lead',sources.scanner),ev('Cung co lại hoặc có cầu / CMF dương',pullbackDemand,'confirm',sources.live,2),ev('Có nến phục hồi được xác nhận',pullbackTrigger,'confirm',sources.location,3),ev('D1 trên mây hoặc phân kỳ ẩn dương',ichi.d.aboveCloud||hiddenBull,'context',sources.scanner)],ticket:pullbackCandidate?makeLongTicket({...waveSeed,structure:structure('PULLBACK',pSl!==pBaseline?'Dưới đáy kiểm thử hỗ trợ đã đóng, có đệm ATR. SL gốc '+pBaseline.toFixed(0):'Dưới hỗ trợ pullback / swing low liên quan, có đệm ATR',anchor!.v,[],!!wave),low:pLow,high:pHigh,sl:pSl,entrySource:anchor!.label+' · hỗ trợ pullback',targets:structuralTargets,targetSource:'Swing high / Kijun-Kumo phía trên'},price,s):null});
 const spring=vsa==='SPRING';
 const reliefEvidence=[regularBull,spring,demand].filter(Boolean).length;
 const reliefCandidate=trendDown&&(regularBull||spring||demand);
 const reactionLevel=Math.max(prev.high,...candles.slice(-4,-1).map(x=>x.high));
 const recovery=price>reactionLevel&&bullBar;
 const rLow=reactionLevel-buffer*.3,rHigh=reactionLevel+atr*.4,rSl=Math.min(...candles.slice(-8).map(x=>x.low))-buffer;
 const relief=create({...methodVariants?{watchLevels:[{label:'Đỉnh phản ứng D',value:reactionLevel,frame:'D'}]}:{},entryReferenceHigh:rHigh,id:'RELIEF',setup:'DOWNTREND_RELIEF_RALLY',name:'Nhịp hồi kỹ thuật · long thăm dò',sources:[sources.scanner,sources.live,sources.location],thesis:'Xu hướng chính còn giảm; cần ít nhất hai dấu hiệu phân kỳ/VSA/cầu và vượt đỉnh phản ứng. Ichimoku bearish là bối cảnh, không tự động phủ quyết nhịp hồi.',trigger:`Phục hồi vượt đỉnh phản ứng ${reactionLevel.toFixed(0)} VNĐ; ít nhất hai dấu hiệu phục hồi.`,triggerOk:recovery,candidate:reliefCandidate,countertrend:true,blockers:[...baseBlock,...(bearishDiv?['Phân kỳ âm đang xung đột với lệnh hồi.']:[]),...(freeze?['VNINDEX giảm mạnh: tạm dừng thăm dò hồi.']:[])],evidence:[ev('Phân kỳ dương / VSA spring / cầu: ít nhất 2 dấu hiệu',reliefEvidence>=2,'lead',sources.scanner,4),ev('Đã vượt đỉnh phản ứng, nến đóng khỏe',recovery,'confirm',sources.location,3),ev('Dòng tiền chưa phân phối mạnh: CMF >−0.1',(c.cmf20 ?? -1)>-.1,'confirm',sources.live,2),ev('D1 lấy lại Kijun',ichi.d.kijun!=null&&price>ichi.d.kijun,'context',sources.scanner)],ticket:reliefCandidate?makeLongTicket({structure:structure('RELIEF','Dưới đáy nhịp hồi 8 phiên, có đệm ATR',reactionLevel),low:rLow,high:rHigh,sl:rSl,entrySource:'Đỉnh phản ứng 3 phiên · xác nhận nhịp hồi',targets:structuralTargets,targetSource:'Kháng cự gần nhất: swing / Kijun / Kumo',riskMultiplier:.5},price,s):null});
 const smcTurn=smc.event==='CHOCH_UP'||smc.event==='BOS_UP'||smc.retestOk;
 const atBase=smc.pd==='DISCOUNT'||smc.nearLow;
 const reversalCandidate=regularBull&&(atBase||smcTurn);
 const revAnchor=smc.entryHigh ?? lastLow?.price ?? low20;
 const revLow=revAnchor-buffer,revHigh=revAnchor+atr*.5,revSl=Math.min(revLow-buffer,smc.swingLow ?? lastLow?.price ?? low20)-buffer;
 const revTrigger=bullBar&&(smcTurn||recovery)&&price>=revLow;
 const reversal=create({...methodVariants?{watchLevels:[{label:'Mốc SMC / đáy lớn',value:revAnchor,frame:'D'}]}:{},entryReferenceHigh:revHigh,id:'REVERSAL',setup:'MAJOR_REVERSAL',name:'Đảo chiều lớn · SMC + phân kỳ',sources:[sources.structure,sources.scanner,sources.live],thesis:'Phân kỳ dương xác nhận kết hợp nền/discount SMC và chuyển cấu trúc hoặc retest giữ đáy. Discount đơn thuần chưa tạo lệnh mua.',trigger:'Phân kỳ dương xác nhận + chuyển cấu trúc/retest + nến cầu tại vùng vào.',triggerOk:revTrigger,candidate:reversalCandidate,countertrend:true,blockers:[...baseBlock,...(bearishDiv?['Phân kỳ âm chặn setup đảo chiều.']:[])],evidence:[ev('Phân kỳ RSI Composite dương đã xác nhận',regularBull,'lead',sources.scanner,3),ev('SMC chuyển cấu trúc lên hoặc retest giữ đáy',smcTurn,'lead',sources.structure),ev('Có nến phục hồi và cầu / spring / CMF dương',revTrigger&&(demand||spring||(c.cmf20 ?? 0)>0),'confirm',sources.live,3),ev('Giá tại nền / discount',atBase,'context',sources.structure)],ticket:reversalCandidate?makeLongTicket({structure:structure('REVERSAL','Dưới swing low SMC / đáy đảo chiều, có đệm ATR',revAnchor),low:revLow,high:revHigh,sl:revSl,entrySource:'SMC / đáy lớn + xác nhận phân kỳ dương',targets:[...structuralTargets,...[smc.swingHigh].filter((v):v is number=>v!=null)],targetSource:'Swing high / kháng cự Ichimoku xác nhận',riskMultiplier:.5},price,s):null});
 // Evaluate all nearby support variants; executable/feasible plans precede timeframe strength. Targets remain nearest-first.
 const dgPool=technical.levels.filter(l=>(l.kind==='DG65'||l.kind==='DG129')&&l.distancePct>=-s.dgTolerance&&l.distancePct<=8).sort((a,b)=>b.strength-a.strength||Math.abs(a.distancePct)-Math.abs(b.distancePct));
 const activeDg=dgPool.filter(l=>Math.abs(l.distancePct)<=s.dgTolerance);
 const dgVariant=(dg:TechnicalMap['levels'][number]|undefined)=>{
 const dgCandidate=!!dg&&price>=(dg.value*(1-s.dgTolerance/100))&&(trendUp||smc.bias==='BULL'||smc.retestOk||regularBull);
 const dgSupport=dg?daggerSupportPlan(dg,technical.levels,atr,s.dgTolerance):null;
 const dgLow=dgSupport?.low ?? 0,dgHigh=dgSupport?.high ?? 0,dgSl=dgSupport?.sl ?? 0;
 const retest=!!dgSupport&&last.low<=dgSupport.top*(1+s.dgTolerance/100)&&last.low>=dgSupport.bottom*(1-s.dgTolerance/100)&&price>=dgSupport.top&&loc>=.5;
 const dgFlow=loc>=.5&&((c.cmf20 ?? 0)>=0||demand||ctx.dryup.dryup||vsa==='DRY_VOLUME');
 const dgCounter=!trendUp||regime==='BEAR';
 return create({...methodVariants&&dgSupport?{watchLevels:technical.levels.filter(l=>dgSupport.ids.includes(l.id))}:{},earlySupportEligible:earlyContext&&retest&&!technical.bands.D.maLoss&&!bearishDiv&&(c.cmf20 ?? -1)>=-.03,id:'DG_RETEST',setup:trendUp?'PULLBACK_UPTREND':'DOWNTREND_RELIEF_RALLY',name:`Test ${dg?.label ?? 'Dao Găm'} · D/W/M`,entryReferenceHigh:dgHigh,maxChasePct:2,sources:['Theo yêu cầu: Tenkan/Kijun/SpanB tùy chỉnh, DG midpoint65/129',sources.scanner,sources.structure],thesis:'So từng đường đang đỡ giá; ưu tiên kế hoạch khả thi, khung lớn phân xử khi cùng trạng thái. Giá phải giữ/lấy lại đường và có cầu; xuyên xuống quá dung sai thì hủy. Kumo/DG phía trên là cản phải xét trước khi mua.',trigger:`Test cụm ${dgSupport?.labels.join(' + ') ?? 'DG'} ${dgSupport?.bottom.toFixed(0) ?? '—'}–${dgSupport?.top.toFixed(0) ?? '—'} VNĐ, đóng lại trên toàn bộ cụm, close ở nửa trên và có xác nhận dòng tiền.`,triggerOk:retest&&dgFlow,candidate:dgCandidate,countertrend:dgCounter,blockers:[...baseBlock,...(bearishDiv?['Phân kỳ âm xung đột với test DG.']:[]),...(freeze?['Thị trường giảm mạnh; chờ thị trường ổn định.']:[])],evidence:[ev('Giữ / lấy lại DG trong dung sai, không bắt dao rơi',retest,'lead','Dao Găm đa khung',3),ev('Dòng tiền / cạn cung xác nhận',dgFlow,'confirm',sources.live,2),ev('SMC tăng / giữ đáy hoặc phân kỳ dương',smc.bias==='BULL'||smc.retestOk||regularBull,'context',sources.structure),ev('Không ở ngay dưới Kumo khung lớn',!technical.kumoOverhead,'context','Kumo D/W/M')],ticket:dgCandidate?makeLongTicket({...waveSeed,structure:structure('DG_RETEST',dgSupport!.stopSource,dgSupport!.top,dgSupport!.labels,!!wave),low:dgLow,high:dgHigh,sl:dgSl,entrySource:`Reclaim / retest cụm ${dgSupport!.labels.join(' + ')} (${dgSupport!.bottom.toFixed(0)}–${dgSupport!.top.toFixed(0)})`,targets:structuralTargets,targetSource:'Cản gần nhất: DG / Kumo / swing (ưu tiên lưu ý M > W > D)',riskMultiplier:dgCounter?.5:1},price,s):null});
 };
 const dgVariants=(activeDg.length?activeDg:dgPool).map(dgVariant);
 const dgPlan=selectPlaybook(dgVariants)??dgVariants[0]??dgVariant(undefined);
 if(methodVariants){const dgFit=rankByMethodFit(dgVariants)[0]?.plan;if(dgFit&&dgFit!==dgPlan)methodVariants.push(dgFit);}
 const b=technical.bands.D,fast=[b.ma9].filter((v):v is number=>v!=null),fastLow=fast.length?Math.min(...fast):0,fastHigh=fast.length?Math.max(...fast):0;
 const baseCandidate=b.maBase&&b.squeeze&&(trendUp||smc.bias==='BULL'||smc.nearLow);
 const baseCeiling=Math.max(...candles.slice(-6,-1).map(x=>x.high)),baseBreak=price>baseCeiling&&rvol>=1.2&&loc>=.6;
 const baseHeld=price>=fastHigh*.995&&price>=last.open&&loc>=.5&&(c.cmf20 ?? -1)>=0;
 const baseCounter=!trendUp||regime==='BEAR';
 const earlyBaseHeld=fastHigh>0&&price>=fastHigh*.985&&price>=last.open&&loc>=.55&&(c.cmf20 ?? -1)>=-.03&&!b.maLoss&&!bearishDiv;
 const maLow=fastLow*.985,maHigh=fastHigh*1.015,maSl=Math.min(maLow-buffer,Math.min(...candles.slice(-6).map(x=>x.low))-buffer);
 const maPlan=create({...methodVariants&&fastHigh>0?{watchLevels:[{label:'MA9 D',value:fastHigh,frame:'D'},{label:'Đỉnh nền D',value:baseCeiling,frame:'D'}]}:{},earlySupportEligible:earlyContext&&earlyBaseHeld,earlyTriggerOk:earlyBaseHeld,id:'MA_BB',setup:'PULLBACK_UPTREND',name:'Tích lũy MA9 + BB nén',entryReferenceHigh:maHigh,maxChasePct:1.5,sources:['QuantLens: MA ngắn + BB percentile/median D/W/M',sources.live,sources.structure],thesis:'Giá bám MA9 ít nhất 4/5 phiên, BB thực sự co hẹp so với lịch sử chính nó. Mua nền giữ MA khi dòng tiền ổn; breakout nền có volume là xác nhận gia tăng.',trigger:`Giữ cụm MA ${fastLow.toFixed(0)}–${fastHigh.toFixed(0)} VNĐ; hoặc breakout ${baseCeiling.toFixed(0)} VNĐ với RVOL ≥1.2. Thăm dò sớm: nến giữ dải dưới MA9 (−1.5%), đóng nửa trên, CMF ≥−0.03.`,triggerOk:baseHeld||baseBreak,candidate:baseCandidate,countertrend:baseCounter,blockers:[...baseBlock,...(bearishDiv?['Phân kỳ âm: chưa mua nền MA.']:[]),...(freeze?['Thị trường giảm mạnh; chưa mua nền MA.']:[])],evidence:[ev('Giá bám MA9 ≥4 trong 5 phiên',b.maBase,'lead','MA ngắn',3),ev('BB D1 nén tương đối hoặc width ≤4% / không nở thêm',b.squeeze,'lead','BB20 ×2σ',3),ev('Giữ MA có CMF dương hoặc breakout có volume',baseHeld||baseBreak,'confirm','MA + dòng tiền',2),ev('SMC tăng hoặc gần đáy lớn',smc.bias==='BULL'||smc.nearLow,'context',sources.structure),ev('BB W/M cũng co hẹp',technical.bands.W.squeeze||technical.bands.M.squeeze,'context','BB đa khung')],ticket:baseCandidate?makeLongTicket({structure:structure('MA_BB','Dưới đáy nền MA9 6 phiên và vùng vào, có đệm ATR',fastHigh),low:maLow,high:maHigh,sl:maSl,entrySource:'Cụm SMA9 ±1.5%',targets:structuralTargets,projectedTarget:baseBreak?maHigh+baseSpan:undefined,targetSource:'Cản DG / Kumo / swing phía trên',riskMultiplier:baseCounter?.5:1},price,s):null});
 // Independent MA trend/retest: BB compression is context, never a mandatory veto here.
 const old20=n>=23?candles.slice(-23,-3).reduce((v,b)=>v+b.close,0)/20:null;
 const maTrend=b.ma9!=null&&b.ma20!=null&&old20!=null&&b.ma9>=b.ma20&&b.ma20>=old20&&price>=b.ma20*.995;
 const maAnchor=[b.ma9,b.ma20].filter((v):v is number=>v!=null&&Math.abs(price/v-1)<=.02&&last.low<=v*1.015&&last.low>=v*.98).sort((a,b)=>Math.abs(price-a)-Math.abs(price-b))[0];
 const maRetestCandidate=maTrend&&maAnchor!=null;
 const maRetestTrigger=maAnchor!=null&&price>=maAnchor&&price>=last.open&&loc>=.55&&((c.cmf20 ?? -1)>=0||drySupply);
 const maRetestCounter=!trendUp||regime==='BEAR'||b.maLoss;
 const maRetestLow=(maAnchor ?? 0)*.995,maRetestHigh=(maAnchor ?? 0)*1.015;
 const maBaseline=maAnchor!=null?Math.min(maAnchor*.985,Math.min(...candles.slice(-5).map(b=>b.low)))-buffer:0;
 const maRetestSl=maAnchor!=null&&cc.length===n?retestStop(cc,maAnchor,maRetestLow,atr,maBaseline):maBaseline;
 const maRetest=create({...methodVariants&&maAnchor!=null?{watchLevels:[{label:maAnchor===b.ma9?'MA9 D':'MA20 D',value:maAnchor,frame:'D'}]}:{},id:'MA_RETEST',setup:'PULLBACK_UPTREND',name:'Retest MA9 / MA20 · độc lập BB',entryReferenceHigh:maRetestHigh,maxChasePct:1.5,candidate:maRetestCandidate,countertrend:maRetestCounter,earlySupportEligible:earlyContext&&maRetestTrigger&&!b.maLoss&&!bearishDiv,triggerOk:maRetestTrigger,sources:['QuantLens · MA20 không giảm, MA9 ≥MA20, test và giữ MA; BB là bối cảnh'],thesis:'Mua retest đường MA đang đỡ xu hướng; không yêu cầu BB nén hay Ichimoku cùng báo mua. Nếu MA50 chưa xác nhận thì chỉ xét thăm dò khi đã bật cho phép.',trigger:'MA20 không giảm, MA9 ≥MA20; test MA9/20 trong ±2%, đóng xanh ở ≥55% biên nến, giữ lại MA và có CMF không âm hoặc cạn cung.',blockers:[...baseBlock,...(bearishDiv?['Phân kỳ âm kèm suy yếu dòng tiền / mất MA9.']:[]),...(regime==='BEAR'&&!s.allowCountertrend?['Thị trường yếu: chưa cho phép thăm dò ngược xu hướng.']:[])],evidence:[ev('MA20 không giảm và MA9 ≥MA20',maTrend,'lead','MA9 / MA20',3),ev('Test MA9 hoặc MA20 gần giá',maAnchor!=null,'lead','Retest MA',2),ev('Nến giữ lại MA và dòng tiền / cạn cung xác nhận',maRetestTrigger,'confirm','Nến + CMF / volume',3),ev('Xu hướng MA50 xác nhận',trendUp,'context','MA50',1),ev('BB nén bổ sung, không bắt buộc',b.squeeze,'context','BB',1)],ticket:maRetestCandidate?makeLongTicket({...waveSeed,low:maRetestLow,high:maRetestHigh,sl:maRetestSl,structure:structure('MA_RETEST',maRetestSl>maBaseline?'Dưới đáy retest MA đã giữ và vùng vào, đệm 0,5 ATR tối thiểu 0,5%':'Dưới đáy test 5 phiên và MA hỗ trợ, có đệm ATR',maAnchor,[],!!wave),targets:[],entrySource:'Retest MA9/20 · hỗ trợ gần nhất',targetSource:'Cản cấu trúc còn hiệu lực',riskMultiplier:maRetestCounter?.5:1},price,s):null});
 // Independent Tenkan/Kijun retest; W/M levels use closed bars from technical map.
 const tkPool=technical.levels.filter(l=>(l.kind==='TENKAN'||l.kind==='KIJUN')&&Math.abs(l.distancePct)<=s.dgTolerance&&price>=l.value).sort((a,b)=>b.strength-a.strength||Math.abs(a.distancePct)-Math.abs(b.distancePct));
 const tkVariant=(tk:TechnicalMap['levels'][number]|undefined)=>{const tkBars=tk?.frame==='D'?candles:tk?closedFrameSeries(candles,tk.frame,clock).bars:[],tkPrev=computeTf(tkBars.slice(0,-1),s),oldLine=tk?.kind==='TENKAN'?tkPrev.tenkan:tkPrev.kijun;
 const tkMembers=tk?technical.levels.filter(l=>l.frame===tk.frame&&(l.kind==='TENKAN'||l.kind==='KIJUN')&&Math.abs(l.value/tk.value-1)<=.015):[];
 const tkBottom=tkMembers.length?Math.min(...tkMembers.map(l=>l.value)):0,tkTop=tkMembers.length?Math.max(...tkMembers.map(l=>l.value)):0;
 const tkLow=tkTop*.995,tkHigh=tkTop*(1+Math.min(.01,s.dgTolerance/200)),tkBaseline=Math.min(tkLow-buffer,tkBottom-buffer,...candles.slice(-5).map(b=>b.low-buffer));
 const tkSl=cc.length===n?retestStop(cc,tkBottom,tkLow,atr,tkBaseline):tkBaseline;
 const tkStable=!!tk&&oldLine!=null&&tk.value>=oldLine*.995;
 const tkTest=!!tk&&last.low>=tkBottom*(1-s.dgTolerance/100)&&last.low<=tkTop*(1+s.dgTolerance/100)&&price>=tkTop&&price<=tkTop*(1+s.dgTolerance/100);
 const tkDemand=(c.cmf20 ?? -1)>=0||drySupply||demand,tkTrigger=tkTest&&tkStable&&price>last.open&&price>=prev.close&&loc>=.55&&tkDemand;
 const tkCounter=!trendUp||regime==='BEAR',tkCandidate=!!tk&&tkTest;
 return create({...methodVariants&&tkMembers.length?{watchLevels:tkMembers}:{},id:'ICHI_RETEST',setup:trendUp?'PULLBACK_UPTREND':'DOWNTREND_RELIEF_RALLY',name:`Retest ${tkMembers.map(l=>l.label).join(' + ')||'Tenkan / Kijun'} · D/W/M`,candidate:tkCandidate,countertrend:tkCounter,entryReferenceHigh:tkHigh,maxChasePct:1.5,triggerOk:tkTrigger,earlySupportEligible:tkTrigger&&earlyContext&&!bearishDiv,sources:['QuantLens · Tenkan9 / Kijun17 midpoint high-low; W/M đã đóng',sources.scanner],thesis:'Test và giữ/lấy lại Tenkan/Kijun không giảm rõ; MA/BB là bối cảnh, không bắt buộc đồng thuận. Hai đường sát nhau là một cụm cần lấy lại, không lấy đường kia làm TP quá gần. Nếu MA50 chưa xác nhận chỉ xét thăm dò khi đã bật. Mất hỗ trợ/SL thì vô hiệu; khi đang giữ,2 nến mất Kijun trên khung vào là tín hiệu xem xét giảm, SL gốc ưu tiên.',trigger:`Test ${tkBottom.toFixed(0)}–${tkTop.toFixed(0)}; đóng xanh trên toàn cụm, không thấp hơn phiên trước, ≥55% biên nến; đường không giảm quá0.5% so kỳ trước và CMF không âm hoặc cạn cung/cầu xác nhận.`,blockers:[...baseBlock,...(bearishDiv?['Phân kỳ âm kèm suy yếu: chưa mua retest Ichimoku.']:[])],evidence:[ev('Test và lấy lại toàn cụm Tenkan/Kijun trong dung sai',tkTest,'lead','Ichimoku D/W/M',3),ev('Đường hỗ trợ không giảm rõ so kỳ trước',tkStable,'lead','Độ dốc đường',2),ev('Nến phục hồi và cầu/cạn cung xác nhận',tkTrigger,'confirm','Nến + CMF / volume',3),ev('Xu hướng MA50 xác nhận',trendUp,'context','MA50',1),ev('Trên Kumo D bổ sung',ichi.d.aboveCloud,'context','Kumo',1)],ticket:tkCandidate?makeLongTicket({...waveSeed,low:tkLow,high:tkHigh,sl:tkSl,structure:structure('ICHI_RETEST',tkSl>tkBaseline?'Dưới đáy retest cụm Ichimoku đã giữ, đệm 0,5 ATR tối thiểu 0,5%':`Dưới cụm ${tkMembers.map(l=>l.label).join(' + ')} và đáy test5 phiên, có đệm ATR`,tkTop,tkMembers.map(l=>l.label)),targets:[],entrySource:`Retest ${tkMembers.map(l=>l.label).join(' + ')}`,targetSource:'Cản cấu trúc phía trên; Tenkan là checkpoint trừ khi có từ chối cung gần đây',riskMultiplier:tkCounter?.5:1},price,s):null});
 };
 const tkVariants=tkPool.map(tkVariant);
 const ichiRetest=selectPlaybook(tkVariants)??tkVariants[0]??tkVariant(undefined);
 if(methodVariants){const ichiFit=rankByMethodFit(tkVariants)[0]?.plan;if(ichiFit&&ichiFit!==ichiRetest)methodVariants.push(ichiFit);}
 const rulePlans:Playbook[]=[];
 for(const preset of EXACT_SMART_PRESETS){
  // BOTTOM_REVERSAL là ứng viên quét/khuyến nghị (đáy đảo chiều chưa xác nhận), không tạo entry playbook để tránh lấn át các kịch bản đảo chiều đã xác nhận.
  if(preset.id==='BOTTOM_REVERSAL')continue;
  if(RESEARCH_ENTRY_IDS.has(preset.id)&&(allLeading(s)||!familyIsLead(SMART_FAMILIES[preset.id],s)))continue;
  // Default mode preserves legacy tickets. Custom leading families may use an existing closed trigger with its own anchor/stop.
  if((preset.id.startsWith('BASE_')||preset.id==='QUIET_RANGE'||preset.id==='QUIET_FIB')&&(allLeading(s)||!familyIsLead(SMART_FAMILIES[preset.id],s)))continue;
  const r=smart?.reads.D[preset.id];
  if(!r||!r.trigger||!r.ready||r.anchor==null||r.stop==null||r.stop>=r.anchor||(preset.id.startsWith('DG_')||preset.id.startsWith('ICHI_'))&&(allLeading(s)||!familyIsLead(SMART_FAMILIES[preset.id],s)))continue;
  const low=r.anchor*.995,high=r.anchor+Math.max(buffer,Math.min(atr*.6,r.anchor*.025));
  // Phân kỳ BASE ở chế độ thử nghiệm cũng phải qua cổng thăm dò và nửa ngân sách.
  const counter=regime==='BEAR'||!trendUp||preset.id.startsWith('DIV')||planKind(preset.id,false,s)==='PROBE';
  const baseline=Math.min(low-buffer,r.stop);
  const stop=enhanced&&preset.id==='BREAK_RETEST'&&cc.length===n
   ?retestStop(cc,r.anchor,low,atr,baseline):baseline;
  const source=stop===baseline?'SL của '+preset.name+' dưới anchor và đệm ATR'
   :'Dưới đáy kiểm thử breakout đã đóng, có đệm ATR. SL gốc '+baseline.toFixed(0);
  rulePlans.push(create({...methodVariants?{watchLevels:[{label:preset.id==='MA_FLOW'?'MA retest D':`Mốc ${preset.id}`,value:r.anchor,frame:preset.id==='DG_W'?'W':preset.id==='DG_M'?'M':'D'}]}:{},id:`RULE_TRIGGER:${preset.id}`,ruleId:preset.id,signalSession:r.knownAt,setup:counter?'DOWNTREND_RELIEF_RALLY':preset.id==='WYCKOFF_DRYUP'?'PULLBACK_UPTREND':'UPTREND_BREAKOUT_CONTINUATION',name:preset.name+' · trigger đã chốt',candidate:true,countertrend:counter,entryReferenceHigh:high,maxChasePct:1.5,triggerOk:r.trigger,blockers:[...baseBlock,...(r.knownAt<vnDateFromUnix(last.time)&&last.low<=r.stop?['SL của tín hiệu phiên trước đã bị vi phạm; cần trigger mới.']:[]),...(bearishDiv?['Phân kỳ âm kèm suy yếu: chưa mở long theo trigger.']:[])],sources:['Cùng smartExecutionAt với Strategy Lab; '+r.knownAt],thesis:r.reason,trigger:r.next,evidence:[ev('Quy tắc kích hoạt đã đạt trên nến đã chốt',r.trigger,'lead',preset.id,3),ev('Đã có anchor và SL của chính quy tắc',r.stop>0&&r.stop<r.anchor,'confirm',preset.id,2),ev('MA50 xác nhận bối cảnh',trendUp,'context','MA50',1)],ticket:makeLongTicket({low,high,sl:stop,structure:structure('RULE_TRIGGER',source,r.anchor),projectedTarget:r.projectedTarget,targets:[],entrySource:preset.name+' · anchor tín hiệu '+r.knownAt,targetSource:'Cản cấu trúc gần nhất; không nâng TP để đủ R:R',riskMultiplier:counter?.5:1},price,s)}));
 }
 return [continuation,breakout,pullback,relief,reversal,dgPlan,maPlan,maRetest,ichiRetest,...rulePlans];
}
export function selectPlaybook(playbooks:Playbook[],settings?:Settings):Playbook|null {
 const priority:Record<DecisionCode,number>={BUY_NOW:10,PROBE:9,WAIT_PRICE:8,WAIT_BREAKOUT:7,WAIT_CONFIRMATION:6,LOW_RR:5,LOW_REWARD:5,COUNTERTREND_OFF:4,EXTENDED:3,NO_PLAN:2,WAIT_SETUP:1,BLOCKED:0};
 const value=(p:Playbook)=>{
  // Setup đã kích hoạt nhưng thiếu kế hoạch (vd. chưa có kháng cự) là lý do đáng đọc hơn
  // "không mua đuổi" của một setup phụ, nên xếp trên EXTENDED (3) và dưới COUNTERTREND_OFF (4).
  if(p.decision==='NO_PLAN'&&p.triggerOk)return 3.5;if(p.decision==='COUNTERTREND_OFF')return p.ticket?.state==='IN_ZONE'&&ticketEntry(p.ticket)?14:.5;const immediate=['BUY_NOW','PROBE'].includes(p.decision);const viable=p.ticket?.pricing?!!p.ticket.pricing.zone:!!p.ticket&&p.ticket.maxBuyPrice>=p.ticket.low&&p.ticket.state!=='INVALIDATED'&&p.ticket.state!=='TARGET_PASSED';return immediate?priority[p.decision]+20:priority[p.decision]+(viable?10:0);};
 // Retain the existing relative importance of leading and confirming rules for variant ties.
 const tieBreak=(p:Playbook)=>{
  const checks=tradeEvidence(p),total=checks.reduce((n,e)=>n+e.weight,0);
  return total?checks.reduce((n,e)=>n+(e.ok?e.weight:0),0)/total:0;
 };
 return [...playbooks].filter(p=>p.candidate&&playbookIsLead(p,settings)).sort((a,b)=>value(b)-value(a)||b.score-a.score||tieBreak(b)-tieBreak(a)||a.id.localeCompare(b.id))[0] ?? null;
}

/** Require every session in the stock window; never forward-fill a missing benchmark date. */
export function exactRelativeStrength(c:Candle[],benchmark:Candle[],n:number):number|null {
 if(c.length<=n)return null;const w=c.slice(-n-1),map=new Map(benchmark.map(b=>[vnDateFromUnix(b.time),b.close]));if(w.some(b=>!map.has(vnDateFromUnix(b.time))))return null;const a=map.get(vnDateFromUnix(w[0].time))!,b=map.get(vnDateFromUnix(w.at(-1)!.time))!;return (w.at(-1)!.close/w[0].close/(b/a)-1)*100;
}

/**
 * Định nghĩa DUY NHẤT của "phân kỳ âm chặn mua", dùng chung cho Engine, Focus và mô phỏng danh mục.
 * Phân kỳ Composite đã xác nhận (thường hoặc ẩn), tuổi ≤10, VÀ có suy yếu (CMF âm hoặc mất MA9).
 */
export function bearishDivergenceVeto(d:{confirmed:boolean;kind:string;age:number|null},cmf20:number|null|undefined,maLoss:boolean,s:Parameters<typeof referenceOnly>[1]):boolean{
 return !referenceOnly('DIVERGENCE',s)&&d.confirmed&&(d.kind==='bear_reg'||d.kind==='bear_hid')&&(d.age??0)<=10&&((cmf20??0)<0||maLoss);
}
