// Dữ liệu tổng hợp, không gọi API. Tách lần đầu khỏi các lượt lặp cùng tiến trình.
import {analyze,defaults} from '../src/model';
import {demoSession} from '../src/demo-session';
import {prepareSignals} from '../src/recommend/engine';
import {scanSnapshot} from '../src/decision/snapshot';
import {buildDecisionRun} from '../src/decision/record';
import {goalRows} from '../src/decision/goals';
import {universe} from '../src/alpha/universe';
import assert from 'node:assert/strict';
const clock=Date.parse('2026-12-11T16:30:00+07:00');
const scope=Array.from({length:100},(_,i)=>'X'+String(i).padStart(2,'0'));
const settings={...defaults,bars:400 as const,watchlist:scope.join(',')};
const feeds=demoSession(scope,settings.bars,clock);
function measure(){
 let start=performance.now();
 const elapsed=()=>{const now=performance.now(),n=now-start;start=now;return Math.round(n*100)/100;};
 const rows=scope.map(s=>analyze(s,feeds[s],feeds.VNINDEX,settings,true,false,clock));
 const analyses=elapsed();
 const u=universe(feeds,scope,{},[],clock);
 const context=elapsed();
 const signals=prepareSignals(rows,feeds,settings,'demo',clock,u);
 const signalsMs=elapsed();
 const snapshot=scanSnapshot(feeds,scope,settings,'demo',clock);
 const run=buildDecisionRun(snapshot,rows,signals.tplusExecution,settings,signals.focusBySymbol);
 const decisions=elapsed();
 const board=goalRows(run,undefined,'T+');
 const renderData=elapsed();
 assert.equal(board.length,scope.length);
 return {analyses,context,signalsMs,decisions,renderData,heapMiB:Math.round(process.memoryUsage().heapUsed/1048576)};
}
const cold=measure(),samples=Array.from({length:20},measure);
function percentile(p:number){
 return Object.fromEntries((Object.keys(cold) as (keyof typeof cold)[]).map(k=>[k,samples.map(x=>x[k]).sort((a,b)=>a-b)[Math.ceil(p*samples.length)-1]]));
}
console.log(JSON.stringify({node:process.version,scope:scope.length,bars:feeds.X00.candles.length,repeats:samples.length,cold,p50:percentile(.50),p95:percentile(.95)},null,2));
