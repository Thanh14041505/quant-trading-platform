// Run unchanged against the pinned baseline and the enhancement. Uses saved
// provider prices; prefixes are retrospective research, never live observations.
import {readFileSync} from 'node:fs';
import {analyze,defaults,type Feed} from '../src/model';
import {prepareSignals,recommendationTicket,buildRecommendations} from '../src/recommend/engine';
import {universe} from '../src/alpha/universe';
import {vnDateFromUnix} from '../src/quant/dates';
import {buildDecisionRun} from '../src/decision/record';
import {scanSnapshot} from '../src/decision/snapshot';

const fixture=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8')).feeds as Record<string,Feed>;
const dates=['2026-01-13','2026-06-15','2026-10-23'];
import {ticketEntry} from '../src/execution';
import {deepStrictEqual} from 'node:assert';
const results:unknown[]=[];
const baseline:unknown[]=[];
for(const date of dates){
 const clock=Date.parse(date+'T17:00:00+07:00');
 const feeds=Object.fromEntries(Object.entries(fixture).flatMap(([symbol,f])=>{
  const candles=f.candles.filter(b=>vnDateFromUnix(b.time)<=date).slice(-800);
  // Original candles, no extrapolation or invented observations.
  if(candles.length<250||vnDateFromUnix(candles.at(-1)!.time)!==date)return [];
  return [[symbol,{...f,candles,sessionDate:date,fetchedAt:clock,activity:undefined}]];
 }));
 if(!feeds.VNINDEX)continue;
 const scope=Object.keys(feeds).filter(s=>s!=='VNINDEX').sort();
 for(const alphaExposure of [false,true]){
  const settings={...defaults,bars:800 as const,alphaExposure,planMode:'CLASSIC' as const,capital:1e9};
  const analyses=scope.map(s=>analyze(s,feeds[s],feeds.VNINDEX,settings,false,false,clock));
  const u=universe(feeds,scope,{},[],clock,alphaExposure);
  const signals=prepareSignals(analyses,feeds,settings,'live',clock,u);
  const report=buildRecommendations(analyses,feeds,settings,{},'live',{},clock,undefined,signals,scope);
  const run=buildDecisionRun(scanSnapshot(feeds,scope,settings,'live',clock),analyses,signals.tplusExecution,settings,signals.focusBySymbol);
  const records=new Map(run.records.map(r=>[r.symbol,r]));
  results.push({date,alphaExposure,regime:signals.regime,rows:analyses.map(a=>{
   const x=signals.tplusExecution.get(a.row.symbol)!;const t=recommendationTicket(a,x);
   const r=records.get(a.row.symbol)!;
   const z=ticketEntry(r.finalTicket);
   baseline.push([date,alphaExposure,r.symbol,r.finalStatus,r.source,r.selectedId,z?.low??null,z?.high??null,
    r.finalTicket?.sl??null,r.finalTicket?.tp1??null,r.finalTicket?.tp2??null,r.finalTicket?.shares??null]);
   return {symbol:a.row.symbol,raw:a.decision,status:x.status,source:x.source,reason:x.reason,primary:a.primaryId,
    selected:r.candidates.find(c=>c.id===r.selectedId)?.setupId??null,rawTicket:r.rawTicket,finalTicket:r.finalTicket,
    gates:r.gates,
    ticket:t?{low:t.low,high:t.high,cap:t.maxBuyPrice,sl:t.sl,tp1:t.tp1,tp2:t.tp2,shares:t.shares,netRR:t.netRR}:null,
    issued:report.issued?.some(p=>p.symbol===a.row.symbol)};
  })});
 }
}
if(process.argv.includes('--verify')){
 deepStrictEqual(baseline,JSON.parse(readFileSync('docs/entry-audit/decision-4dcd537.json','utf8')));
 console.log('Khớp '+baseline.length+' quyết định');
}else console.log(JSON.stringify(process.argv.includes('--compact')?baseline:results,null,2));
