import test from 'node:test';
import assert from 'node:assert/strict';
import {createAnalysisPipeline} from '../src/analysis-pipeline';
import type {AnalysisRequest,AnalysisReply,AnalysisWire,AnalysisState,AnalysisInput} from '../src/analysis-pipeline';
import {analyze,demoFeeds,defaults} from '../src/model';
const f=demoFeeds(['FPT','HPG'],400),{feed,...template}=analyze('FPT',f.FPT,f.VNINDEX,defaults,true,false);
const base:AnalysisInput={feeds:f,settings:defaults,symbols:['FPT','HPG'],mode:'demo'};
function reply(r:AnalysisRequest):AnalysisReply{return {job:r.job,epoch:r.epoch,results:Object.fromEntries(Object.keys(r.patch).map(s=>[s,{...template,row:{...template.row,symbol:s}}])),errors:{}};}
function harness(){let state!:AnalysisState;const queue:AnalysisRequest[]=[],sent:AnalysisRequest[]=[];const pipe=createAnalysisPipeline({postMessage:r=>{queue.push(r);sent.push(r);}},v=>state=v);return {pipe,queue,sent,get state(){return state;},finish(){while(queue.length)pipe.receive(reply(queue.shift()!));}};}
test('fast feeds coalesce behind one bounded task, each symbol is computed once and response keeps canonical feed identity',()=>{
 const h=harness(),symbols=Array.from({length:352},(_,i)=>'T'+i),feeds={VNINDEX:f.VNINDEX} as typeof f;
 for(let i=0;i<352;i++){feeds[symbols[i]]={...f.FPT,fetchedAt:i};h.pipe.update({...base,symbols,feeds:{...feeds}});assert.ok(h.queue.length<=1);}
 assert.equal(h.sent.length,1);h.finish();assert.equal(h.state.analyses.length,352);assert.equal(h.state.pending,0);
 assert.equal(h.sent.reduce((n,r)=>n+Object.keys(r.patch).length,0),352);
 for(const r of h.sent)assert.ok(Object.keys(r.patch).length<=4);
 assert.equal(h.state.analyses.find(a=>a.row.symbol==='T0')!.feed,feeds.T0);
 const first=h.state.analyses[0];h.pipe.update({...base,symbols,feeds:{...feeds}});assert.equal(h.state.analyses[0],first);assert.equal(h.queue.length,0);
});
test('settings and benchmark changes invalidate old work, with no stale mixed-context commit',()=>{
 const h=harness();h.pipe.update(base);const old=h.queue.shift()!;
 h.pipe.update({...base,settings:{...defaults,minRR:2}});h.pipe.receive(reply(old));assert.equal(h.state.analyses.length,0);h.finish();assert.equal(h.state.analyses.length,2);
 h.pipe.update({...base,settings:{...defaults,minRR:2},feeds:{...f,VNINDEX:{...f.VNINDEX}}});assert.equal(h.state.analyses.length,0);h.finish();assert.equal(h.state.analyses.length,2);
});
test('feed replacement and watchlist removal during a batch reject stale rows and release removed feeds',()=>{
 const h=harness();h.pipe.update(base);const old=h.queue.shift()!,newFeed={...f.FPT,fetchedAt:Date.now()+1};
 h.pipe.update({...base,symbols:['FPT'],feeds:{VNINDEX:f.VNINDEX,FPT:newFeed}});h.pipe.receive(reply(old));assert.equal(h.state.analyses.length,0);h.finish();assert.equal(h.state.analyses.length,1);assert.equal(h.state.analyses[0].feed,newFeed);
 h.pipe.update({...base,symbols:[],feeds:{}});assert.equal(h.state.analyses.length,0);
});
test('details use one selected symbol, stale selections are discarded, errors do not cause endless retries',()=>{
 const h=harness();h.pipe.update(base);h.finish();h.pipe.requestDetail('FPT');assert.equal(h.queue[0].detail,true);assert.deepEqual(Object.keys(h.queue[0].patch),['FPT']);
 const old=h.queue.shift()!;h.pipe.requestDetail('HPG');h.pipe.receive(reply(old));assert.equal(h.state.detail,null);assert.equal(h.queue[0].detail,true);
 const task=h.queue.shift()!;h.pipe.receive({...reply(task),results:{},errors:{HPG:'detail failed'}});assert.equal(h.queue.length,0);assert.equal(h.state.errors.HPG,'detail failed');
 h.pipe.requestDetail(null);assert.equal(h.state.detail,null);
});
test('summary retains all trading/research decisions while leaving historical chart marks for on-demand detail',()=>{
 const full=analyze('FPT',f.FPT,f.VNINDEX,defaults,true),small=analyze('FPT',f.FPT,f.VNINDEX,defaults,true,false);
 assert.deepEqual(small,{...full,pivots:[],research:{...full.research,touches:[]}});
 const {feed,...wire}=small;assert.equal('feed' in structuredClone(wire),false);assert.ok(JSON.stringify(wire).length<JSON.stringify(full).length);
});
test('worker failure stays visible, and disposed pipelines ignore late messages',()=>{
 const h=harness();h.pipe.update(base);const old=h.queue.shift()!;h.pipe.fail('worker died');h.pipe.update(base);assert.equal(h.queue.length,0);assert.equal(h.state.failure,'worker died');
 h.pipe.dispose();h.pipe.receive(reply(old));assert.equal(h.state.failure,'worker died');
 let state!:AnalysisState;const p=createAnalysisPipeline({postMessage:()=>{throw Error('clone failed');}},s=>state=s);p.update(base);assert.ok(state.failure.includes('clone failed'));assert.equal(state.working,false);
});
test('pause stops subsequent dispatch while preserving completed batches and resume drains pending',()=>{
 const h=harness();h.pipe.update(base);h.pipe.pause();const first=h.queue.shift()!;h.pipe.receive(reply(first));assert.equal(h.queue.length,0);assert.ok(h.state.analyses.length>0);
 const feeds={...f,HPG:{...f.HPG,fetchedAt:123}};h.pipe.update({...base,feeds});assert.equal(h.queue.length,0);h.pipe.resume();assert.equal(h.queue.length,1);h.finish();assert.equal(h.state.pending,0);assert.equal(h.state.analyses.length,2);
});
test('leading profile change invalidates in-flight results without refetching unchanged prices',()=>{
 const h=harness();h.pipe.update(base);const old=h.queue.shift()!;h.pipe.update({...base,settings:{...defaults,strategyLeads:'ICHIMOKU'}});h.pipe.receive(reply(old));assert.equal(h.state.analyses.length,0);assert.equal(h.queue.length,1);assert.equal(h.queue[0].settings.strategyLeads,'ICHIMOKU');assert.equal(h.queue[0].patch.FPT,f.FPT);h.finish();assert.equal(h.state.analyses.length,2);
});
