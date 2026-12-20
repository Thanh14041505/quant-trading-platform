import {analyze,type Feed,type Settings} from '../model';
import {trendMatrix,wantsTrend} from '../alpha/trend-matrix';
import {universe} from '../alpha/universe';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import {prepareSignals,recommendationTicket} from '../recommend/engine';
import {scanSnapshot} from './snapshot';
import {buildDecisionRun} from './record';
import {POLICY_EXPERIMENTS,type ResearchPolicy,type Experiment} from './research-policy';

export interface PolicyInput {
 feeds:Record<string,Feed>;scope:readonly string[];settings:Settings;clock:number;
 membership:Record<string,{id:string;name:string}|null|undefined>;
 participants:readonly ParticipantHistoryRow[];
 mode:'live'|'demo';
}
const issued=(s:string)=>s==='READY'||s==='PROBE';
export function studyPolicy(input:PolicyInput,onProgress?:(done:number,total:number)=>void){
 const {feeds,settings,clock,membership,participants,mode}=input;
 const scope=[...new Set(input.scope)].filter(s=>s!=='VNINDEX').sort();
 if(mode!=='live'||!feeds.VNINDEX||scope.some(s=>/demo/i.test(feeds[s]?.source??''))||
   /demo/i.test(feeds.VNINDEX.source))throw Error('Chỉ kiểm định trên dữ liệu giá thật; không chạy Demo.');
 const u=universe(feeds,scope,membership,participants,clock,settings.alphaExposure);
 const variants:[string,ResearchPolicy|undefined][]=[['CURRENT',undefined],...Object.entries(POLICY_EXPERIMENTS)];
 const snapshot=scanSnapshot(feeds,scope,settings,mode,clock,membership,participants);
 const runs=variants.map(([name,experiment],i)=>{
  const analyses=scope.flatMap(s=>{
   const f=feeds[s];if(!f?.candles.length)return [];
   const a=analyze(s,f,feeds.VNINDEX,settings,false,false,clock,false,experiment);
   if(wantsTrend(settings)||experiment?.exposureSizing)a.trendMatrix=trendMatrix(f.candles,Math.min(clock,f.fetchedAt));
   return [a];
  });
  const sig=prepareSignals(analyses,feeds,settings,mode,clock,u,experiment);
  const run=buildDecisionRun(snapshot,analyses,sig.tplusExecution,settings,sig.focusBySymbol);
  // Never store the reconstructed result as a new canonical run or Forward observation.
  const bySymbol=new Map(analyses.map(a=>[a.row.symbol,a]));
  const rows=run.records.map(r=>{
   const a=bySymbol.get(r.symbol),x=sig.tplusExecution.get(r.symbol);
   const t=a&&x?recommendationTicket(a,x):null;
   return {symbol:r.symbol,rawStatus:r.rawStatus,status:r.finalStatus,source:r.source,setup:r.candidates.find(c=>c.id===r.selectedId)?.setupId??null,
    shares:t?.shares??0,entry:t?.entry??null,sl:t?.sl??null,tp1:t?.tp1??null,
    gates:r.diagnosticGates.map(g=>({rule:g.ruleId??g.id,reason:g.detail})),
    issued:issued(r.finalStatus)&&!!t&&t.shares>=100};
  });
  onProgress?.(i+1,variants.length);
  return {name,rows,ready:rows.filter(r=>r.status==='READY'&&r.issued).length,probe:rows.filter(r=>r.status==='PROBE'&&r.issued).length,
   totalShares:rows.reduce((n,r)=>n+(r.issued?r.shares:0),0)};
 });
 const baseline=runs[0];
 const comparisons=runs.slice(1).map(r=>{
  const prior=r.name==='FREEZE_DIAGNOSTIC'?baseline:runs[1];
  const transitions:Record<string,number>={};
  const added:string[]=[],lost:string[]=[];
  r.rows.forEach((x,i)=>{const p=prior.rows[i],key=p.status+' → '+x.status;transitions[key]=(transitions[key]??0)+1;
   if(x.issued&&!p.issued)added.push(x.symbol);if(!x.issued&&p.issued)lost.push(x.symbol);});
  return {name:r.name as Experiment,comparedTo:prior.name,transitions,added,lost};
 });
 return {schema:1,kind:'POLICY_RESEARCH' as const,snapshot,regime:u.marketObservation,scope,variants:runs,comparisons,
  caveat:'So sánh quyền cấp vé trước phân bổ, không phải lệnh live hay kết quả lợi nhuận. Rổ hiện có không chứng minh membership lịch sử.'};
}
