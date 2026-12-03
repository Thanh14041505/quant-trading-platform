import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {flowAt} from '../src/money-flow/engine';
import {eventStudy,studyConfig} from '../src/money-flow/study';
import {buildFlowPack} from '../src/money-flow/pack';
import {defaults} from '../src/model';
import {fromVndirect} from '../server/market.mjs';
const capturedAt=new Date().toISOString(),reports=[];
let benchmark:any[]=[];try{benchmark=await fromVndirect('VNINDEX',2000);}catch(e){console.error('Benchmark unavailable',String(e));}
for(const symbol of ['TCB','MWG','REE']){
 try{const candles=await fromVndirect(symbol,2000),feed={candles,source:'VNDirect',fetchedAt:Date.now(),sessionDate:new Date(candles.at(-1).time*1000).toISOString().slice(0,10)};
 fs.writeFileSync(`docs/money-flow/live-${symbol}.json`,JSON.stringify(feed));
 const frozenNow=Date.now(),pack=buildFlowPack(candles,benchmark,undefined,frozenNow),closed=candles.filter(b=>b.time<=pack.reads.D60.asOf!),start=performance.now();
 const studies=['ABSORPTION','SUPPLY_TEST','BREAKOUT','SHAKEOUT','LEADING'].map(tag=>{const result=eventStudy(closed,benchmark,{...studyConfig(defaults),tag:tag as any});return {tag,summaries:result.summaries,signals:result.signals,skipped:result.skipped,warnings:result.warnings};});
 reports.push({symbol,bars:candles.length,source:'live provider capture; retrospective event study',snapshot:pack,studies,studySeconds:(performance.now()-start)/1000});
 console.log(symbol,pack.reads.D60.tags,'samples',studies.map(s=>({tag:s.tag,test20:s.summaries.find(r=>r.segment==='test'&&r.horizon===20)?.n})));}catch(e){reports.push({symbol,error:String(e)});}
}
fs.writeFileSync('docs/money-flow/live-experiment.json',JSON.stringify({capturedAt,benchmarkBars:benchmark.length,ruleVersion:'MF-1.0',note:'Descriptive experiment, not out-of-sample proof. Rules not optimized after seeing output.',reports},null,2));
