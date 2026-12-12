import test from 'node:test';import assert from 'node:assert/strict';import {createHoldPipeline} from '../src/hold/analysis-pipeline.mjs';
test('Hold transfers at most4 feed changes per message and only computes after initial backlog is delivered',()=>{const sent:any[]=[],states:any[]=[],feeds:any={},companies:any={};for(let i=0;i<25;i++){feeds['S'+i]={candles:[]};companies['S'+i]={symbol:'S'+i};}const p=createHoldPipeline({postMessage:(m:any)=>sent.push(m)},(s:any)=>states.push(s));p.update({feeds,companies,membership:{},weights:{}});assert.equal(sent.length,1);let at=0;while(at<sent.length){const m=sent[at++];assert.ok(Object.keys(m.delta).length<=4);p.receive({job:m.job,...(m.analyze?{result:{records:[{symbol:'S0'}],sectors:[]}}:{})});}assert.equal(sent.length,7);assert.equal(states.at(-1).result.records[0].feed,feeds.S0);assert.ok(sent.slice(0,-1).every(m=>!m.analyze));p.dispose();});
test('latest inputs coalesce, stale results do not replace latest rows, same-reference updates do not get stuck',()=>{const sent:any[]=[],states:any[]=[],feed={candles:[]},companies={A:{symbol:'A'}},membership={},weights={},p=createHoldPipeline({postMessage:(m:any)=>sent.push(m)},(s:any)=>states.push(s));p.update({feeds:{A:feed},companies,membership,weights});p.update({feeds:{A:feed},companies,membership,weights});p.receive({job:sent[0].job,result:{records:[{symbol:'A'}],sectors:[]}});assert.equal(states.at(-1).working,false);assert.equal(sent.length,1);const changed={candles:[1]};p.update({feeds:{A:changed},companies,membership,weights});p.update({feeds:{A:{candles:[2]}},companies,membership,weights});p.receive({job:sent[1].job,result:{records:[{symbol:'A',stale:true}],sectors:[]}});assert.equal(sent.length,3);assert.ok(!states.some(s=>s.result?.records[0]?.stale));p.dispose();});
test('worker failure is visible and disposal ignores late replies',()=>{const states:any[]=[],p=createHoldPipeline({postMessage:()=>{throw Error('clone failed');}},(s:any)=>states.push(s));p.update({feeds:{},companies:{A:{}},membership:{},weights:{}});assert.ok(states.at(-1).error.includes('clone failed'));p.dispose();const n=states.length;p.receive({job:1,result:{records:[],sectors:[]}});assert.equal(states.length,n);});
import {technicalHold} from '../src/hold/engine.mjs';
test('valuation matrix RS direction uses66 aligned observations and never invents historical valuation motion',()=>{const c=Array.from({length:80},(_,i)=>({time:Date.parse('2026-07-01')/1000+i*86400,open:100+i,high:102+i,low:98+i,close:100+i,volume:1e5})),bm=c.map((b,i)=>({...b,close:100+i*.5})),asOf=new Date(c.at(-1)!.time*1000).toISOString().slice(0,10),r=technicalHold({candles:c},{candles:bm},null,asOf);const old=(c[74].close/c[14].close/(bm[74].close/bm[14].close)-1)*100;assert.ok(Math.abs(r.rsChange5!-(r.rs60!-old))<1e-9);const missing=c.filter((_,i)=>i!==60);assert.equal(technicalHold({candles:missing},{candles:bm},null,asOf).rsChange5,null);});

test('Hold sends each company history only on change and keeps the input order after removals',()=>{
 const sent:any[]=[],companies:Record<string,any>={};
 for(let i=0;i<35;i++)companies['S'+i]={symbol:'S'+i,history:{pe:{series:{dates:['2026-12-11'],values:[1]}}}};
 const pipe=createHoldPipeline({postMessage:(msg:any)=>sent.push(msg)},()=>{});
 let index=0;
 const input={feeds:{},companies,membership:{},weights:{}};
 const drain=()=>{while(index<sent.length)pipe.receive({job:sent[index++].job});};
 pipe.update(input);drain();
 assert.deepEqual(sent.map(m=>Object.keys(m.companyDelta).length),[10,10,10,5]);
 assert.ok(sent.slice(0,-1).every(m=>!m.analyze));
 const {S0,...next}=companies;
 next.S1={...next.S1,history:{}};
 pipe.update({...input,companies:next});drain();
 assert.deepEqual(sent.at(-1).removeCompanies,['S0']);
 assert.deepEqual(Object.keys(sent.at(-1).companyDelta),['S1']);
 assert.deepEqual(sent.at(-1).order,Object.keys(next));
 assert.equal(sent.at(-1).companies,undefined);
});
