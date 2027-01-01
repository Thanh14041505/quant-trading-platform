import {analyze,type Analysis,type Feed,type Settings} from '../model';
import {trendMatrix,wantsTrend} from '../alpha/trend-matrix';
import {universe} from '../alpha/universe';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import {prepareSignals,recommendationTicket} from '../recommend/engine';
import {scanSnapshot} from './snapshot';
import {buildDecisionRun,type DecisionRun} from './record';
import {OPPORTUNITY_POLICIES,POLICY_EXPERIMENTS,type ResearchPolicy,type Experiment} from './research-policy';
import {detectRegime} from '../quant/regime';

export interface PolicyInput {
 comparison?:'OPPORTUNITIES';
 feeds:Record<string,Feed>;scope:readonly string[];settings:Settings;clock:number;
 membership:Record<string,{id:string;name:string}|null|undefined>;
 participants:readonly ParticipantHistoryRow[];
 mode:'live'|'demo';
}
const issued=(s:string)=>s==='READY'||s==='PROBE';
export function studyPolicy(input:PolicyInput,onProgress?:(done:number,total:number)=>void,
 onVariant?:(name:string,run:DecisionRun,regime:string)=>void,
 onAnalyze?:(name:string,done:number,total:number)=>void){
 const {feeds,settings,clock,membership,participants,mode}=input;
 const scope=[...new Set(input.scope)].filter(s=>s!=='VNINDEX').sort();
 if(mode!=='live'||!feeds.VNINDEX||scope.some(s=>/demo/i.test(feeds[s]?.source??''))||
   /demo/i.test(feeds.VNINDEX.source))throw Error('Chỉ kiểm định trên dữ liệu giá thật; không chạy Demo.');
 const u=universe(feeds,scope,membership,participants,clock,settings.alphaExposure);
 const opportunity=input.comparison==='OPPORTUNITIES';
 const variants:[string,ResearchPolicy|undefined][]=[['CURRENT',undefined],...Object.entries(opportunity?OPPORTUNITY_POLICIES:POLICY_EXPERIMENTS)];
 const snapshot=scanSnapshot(feeds,scope,settings,mode,clock,membership,participants);
 const regime=detectRegime(feeds.VNINDEX.candles).regime;
 const strongBear=regime==='STRONG_BEAR';
 const analysesByPolicy=new Map<string,Analysis[]>();
 const trends=new Map<string,ReturnType<typeof trendMatrix>>();
 const runs=variants.map(([name,experiment],i)=>{
  // Dùng chung phân tích khi chỉ đổi ngưỡng Focus. Tính lại kế hoạch ở cả hai pha giảm.
  const leader=strongBear&&settings.allowCountertrend&&(experiment?.strongBearLeader??settings.alphaExposure);
  const freeze=strongBear&&!experiment?.ignoreMarketFreeze;
  const key=experiment?.ignoreMarketGates&&(strongBear||regime==='BEAR')?'independent':String(leader)+'/'+String(freeze);
  let base=analysesByPolicy.get(key);
  if(!base){
   base=scope.flatMap((s,j)=>{
    if(j%10===0)onAnalyze?.(name,j,scope.length);
    return feeds[s]?.candles.length?[analyze(s,feeds[s],feeds.VNINDEX,settings,false,false,clock,false,experiment)]:[];
   });
   analysesByPolicy.set(key,base);
  }
  const analyses=wantsTrend(settings)||experiment?.exposureSizing?base.map(a=>{
   const symbol=a.row.symbol;
   let trend=trends.get(symbol);
   if(!trend){trend=trendMatrix(a.feed.candles,Math.min(clock,a.feed.fetchedAt));trends.set(symbol,trend);}
   return {...a,trendMatrix:trend};
  }):base;
  const sig=prepareSignals(analyses,feeds,settings,mode,clock,u,experiment);
  const run=buildDecisionRun(snapshot,analyses,sig.tplusExecution,settings,sig.focusBySymbol);
  onVariant?.(name,run,sig.regime);
  // Never store the reconstructed result as a new canonical run or Forward observation.
  const bySymbol=new Map(analyses.map(a=>[a.row.symbol,a]));
  const rows=run.records.map(r=>{
   const a=bySymbol.get(r.symbol),x=sig.tplusExecution.get(r.symbol);
   const t=a&&x?recommendationTicket(a,x):null;
   return {...(opportunity?{
     focus:sig.focusBySymbol.get(r.symbol)?.score??null,reason:r.reason,next:r.nextCondition,
     trigger:r.candidates.find(c=>c.id===r.selectedId)?.trigger??null,
     plans:r.candidates.map(c=>({id:c.setupId,name:c.name,confirmed:c.triggerOk,condition:c.trigger})),
    }:{}),symbol:r.symbol,rawStatus:r.rawStatus,status:r.finalStatus,source:r.source,setup:r.candidates.find(c=>c.id===r.selectedId)?.setupId??null,
    shares:t?.shares??0,entry:t?.entry??null,sl:t?.sl??null,tp1:t?.tp1??null,
    gates:r.diagnosticGates.map(g=>({id:g.id,rule:g.ruleId??g.id,reason:g.detail,...(opportunity?{actual:g.actual,threshold:g.threshold,unit:g.unit}:{})})),
    issued:issued(r.finalStatus)&&!!t&&t.shares>=100};
  });
  onProgress?.(i+1,variants.length);
  return {name,rows,ready:rows.filter(r=>r.status==='READY'&&r.issued).length,probe:rows.filter(r=>r.status==='PROBE'&&r.issued).length,
   totalShares:rows.reduce((n,r)=>n+(r.issued?r.shares:0),0)};
 });
 const baseline=runs[0];
 const comparisons=runs.slice(1).map(r=>{
  const prior=opportunity||r.name==='FREEZE_DIAGNOSTIC'?baseline:runs[1];
  const transitions:Record<string,number>={};
  const added:string[]=[],lost:string[]=[];
  r.rows.forEach((x,i)=>{const p=prior.rows[i],key=p.status+' → '+x.status;transitions[key]=(transitions[key]??0)+1;
   if(x.issued&&!p.issued)added.push(x.symbol);if(!x.issued&&p.issued)lost.push(x.symbol);});
  return {name:r.name as Experiment|keyof typeof OPPORTUNITY_POLICIES,comparedTo:prior.name,transitions,added,lost};
 });
 return {schema:1,kind:'POLICY_RESEARCH' as const,snapshot,regime:u.marketObservation,scope,variants:runs,comparisons,
  caveat:'So sánh quyền cấp vé trước phân bổ, không phải lệnh live hay kết quả lợi nhuận. Rổ hiện có không chứng minh membership lịch sử.'};
}
