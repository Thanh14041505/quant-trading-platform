import {Worker} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {demoFeeds,defaults} from '../src/model.ts';
import {FULL_WATCHLIST} from '../src/quant/config.ts';
import {createAnalysisPipeline} from '../src/analysis-pipeline.ts';
const bars=Number(process.argv[2]||2000),symbols=FULL_WATCHLIST;
const feeds=demoFeeds(symbols,bars),settings={...defaults,bars},start=performance.now();
const worker=new Worker(new URL('./analysis-node-worker.mjs',import.meta.url),{execArgv:['--import','tsx'],resourceLimits:{maxOldGenerationSizeMb:128}});
let outstanding=0,maxOutstanding=0,sent=0,maxBatch=0,peakHeap=0,peakRss=0,lastProgress=0,selected=false,finished=false;
const sample=()=>{const m=process.memoryUsage();peakHeap=Math.max(peakHeap,m.heapUsed);peakRss=Math.max(peakRss,m.rss);};
const timer=setInterval(sample,100);
const pipeline=createAnalysisPipeline({postMessage:r=>{outstanding++;maxOutstanding=Math.max(maxOutstanding,outstanding);maxBatch=Math.max(maxBatch,Object.keys(r.patch).length);sent++;worker.postMessage(r);}},state=>{
 sample();if(state.failure)throw Error(state.failure);
 if(state.analyses.length-lastProgress>=50){lastProgress=state.analyses.length;console.log('Progress',lastProgress+'/'+symbols.length);}
 if(state.analyses.length===symbols.length&&state.pending===0&&!state.working&&!selected){selected=true;queueMicrotask(()=>pipeline.requestDetail(symbols[0]));}
 if(state.detail&&!finished){finished=true;clearInterval(timer);assert.equal(Object.keys(state.errors).length,0);assert.equal(maxOutstanding,1);assert.ok(maxBatch<=4);assert.equal(state.detail.feed,feeds[symbols[0]]);
  const report={mode:'synthetic DEMO stress; not live prices or strategy performance',symbols:symbols.length,bars,completed:state.analyses.length,errors:Object.keys(state.errors).length,detailLoaded:true,maxOutstanding,maxBatch,messages:sent,seconds:+((performance.now()-start)/1000).toFixed(2),mainPeakHeapMB:+(peakHeap/1024**2).toFixed(1),processPeakRssMB:+(peakRss/1024**2).toFixed(1),workerOldSpaceLimitMB:128};
  const output=new URL('../docs/stress-analysis-'+bars+'.json',import.meta.url);writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));pipeline.dispose();worker.terminate();
 }
});
worker.on('message',r=>{outstanding--;for(const a of Object.values(r.results)){assert.equal('feed' in a,false);if(!selected)assert.equal(a.research.touches.length,0);}pipeline.receive(r);});
worker.on('error',e=>{clearInterval(timer);console.error(e);process.exitCode=1;pipeline.dispose();});
// Simulate download faster than analysis: 352 arrivals before the first worker reply.
const arrived={VNINDEX:feeds.VNINDEX};
for(const symbol of symbols){arrived[symbol]=feeds[symbol];pipeline.update({feeds:{...arrived},settings,symbols,mode:'demo'});}
