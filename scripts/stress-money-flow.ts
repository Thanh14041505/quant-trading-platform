import {performance} from 'node:perf_hooks';
import fs from 'node:fs';
import {buildFlowPack} from '../src/money-flow/pack';
import {demoFeeds} from '../src/model';
const names=Array.from({length:400},(_,i)=>'T'+i),bars=3000,feeds=demoFeeds(names,bars),start=performance.now();let bytes=0,errors=0;
for(const s of names){try{const pack=buildFlowPack(feeds[s].candles,feeds.VNINDEX.candles);bytes+=JSON.stringify(pack).length;}catch{errors++;}}
const report={mode:'SYNTHETIC DEMO, CPU engine only, not live API or returns',symbols:400,bars,seconds:(performance.now()-start)/1000,errors,avgResultBytes:bytes/400,processMemory:process.memoryUsage(),note:'Full app worker stress is separate stress-analysis-3000.json; no API calls in this measurement.'};fs.writeFileSync('docs/money-flow/stress-400.json',JSON.stringify(report,null,2));console.log(report);
