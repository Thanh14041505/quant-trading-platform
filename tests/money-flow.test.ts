import test from 'node:test';
import assert from 'node:assert/strict';
import {rangeAt,rangeEvent} from '../src/money-flow/range';
import {flowAt,relativeReturn} from '../src/money-flow/engine';
import {closedDaily,closedWeekly,buildFlowPack} from '../src/money-flow/pack';
import {eventStudy,studyConfig} from '../src/money-flow/study';
import {defaults} from '../src/model';
import {computeFeatures} from '../src/quant/indicators';
import type {Candle} from '../src/quant/types';
const series=(n=260):Candle[]=>Array.from({length:n},(_,i)=>{const close=10000+Math.sin(i*Math.PI/10)*800;return {time:Date.parse('2024-01-01')/1000+i*86400,open:close-10,high:close+120,low:close-120,close,volume:1e6};});
test('range is swing-backed, adaptive and strictly prefix causal at all three scales',()=>{
 const c=series(350);for(const scale of ['SHORT','MEDIUM','LARGE'] as const){const r=rangeAt(c,250,scale);assert.ok(r,scale);assert.ok(r.bars>40);assert.ok(r.knownAt<250);assert.ok(r.lowTouches>=2&&r.highTouches>=2);assert.deepEqual(r,rangeAt(c.slice(0,251),250,scale));}
 const trend=c.map((b,i)=>({...b,open:10000+i*100,close:10000+i*100,high:10050+i*100,low:9950+i*100}));assert.equal(rangeAt(trend),null);
});
test('event uses then-known range; a spring candidate never invents a participant identity',()=>{
 const c=series(),r=rangeAt(c,259)!;assert.ok(r);c[259]={...c[259],low:r.low-150,high:r.low+450,open:r.low+50,close:r.low+350};assert.equal(rangeEvent(c,259,r),'SPRING_CANDIDATE');const read=flowAt(c,c,60);assert.ok(read.tags.includes('SHAKEOUT'));assert.ok(read.limitations[0].includes('không xác định'));assert.equal((read as any).institutionalPct,undefined);
});
test('signals cannot consume appended future prices or changed future benchmark',()=>{
 const c=series(320),bm=series(320),f=computeFeatures(c);for(let at=150;at<250;at+=7){const full=flowAt(c,bm,60,'MEDIUM',at,f),prefix=flowAt(c.slice(0,at+1),bm.slice(0,at+1),60,'MEDIUM');assert.deepEqual(full,prefix);}
});
test('missing exact benchmark sessions remain unknown; no forward fill',()=>{
 const c=series();assert.equal(relativeReturn(c,c.filter((_,i)=>i!==250),259,20),null);assert.equal(flowAt(c,[],60).rs,null);
});
test('no volume stays missing for flow balances and cannot become liquidity proof',()=>{
 const c=series().map(b=>({...b,volume:0})),r=flowAt(c,[],60);assert.equal(r.obvBalance,null);assert.equal(r.adBalance,null);assert.equal(r.rvol,null);assert.equal(r.illiquidity,null);assert.ok(r.tags.includes('HIGH_RISK'));assert.ok(!r.tags.includes('ABSORPTION'));assert.ok(!r.tags.includes('SUPPLY_TEST'));
});
test('CMF and normalized A/D are one mathematical evidence family, no duplicated vote',()=>{
 const c=series(),r=flowAt(c,c,60);assert.ok(Math.abs(r.cmf!-r.adBalance!)<1e-12);assert.equal(r.support.filter(e=>e.family==='FLOW').length,1);assert.equal((r as any).probability,undefined);
});
test('intraday is removed and incomplete weekly bars remain unavailable',()=>{
 const c=series(260),t=c.at(-1)!.time,day=new Date(t*1000).toISOString().slice(0,10);const noon=Date.parse(day+'T05:00:00Z'),evening=Date.parse(day+'T10:00:00Z');assert.equal(closedDaily(c,noon).length,259);assert.equal(closedDaily(c,evening).length,260);const p=buildFlowPack(c,c,undefined,noon);assert.equal(p.excludedIntraday,true);assert.equal(p.reads.D60.asOf,c[258].time);const w=closedWeekly(c);assert.ok(w.at(-1)!.time<=t);
});
test('event study applies cost, next-session execution, split purge, censoring and non-overlap',()=>{
 const c=series(600),cfg={...studyConfig(defaults),tag:'WEAKENING' as const};const r=eventStudy(c,c,cfg);assert.ok(r.observations.length);const split=Math.floor(c.length*.7);
 for(const o of r.observations){assert.ok(o.entry>o.signal);assert.ok(o.end>=o.entry);if(o.segment==='train')assert.ok(o.end<c[split].time);if(o.segment==='test')assert.ok(o.signal>=c[split].time);const i=c.findIndex(b=>b.time===o.entry),j=c.findIndex(b=>b.time===o.end),expected=(c[j].close*(1-cfg.slippage/100)*(1-(cfg.sellFee+cfg.sellTax)/100)/(c[i].open*(1+cfg.slippage/100)*(1+cfg.buyFee/100))-1)*100;assert.ok(Math.abs(o.net-expected)<1e-10);}
 const picks=r.observations.filter(o=>!o.control&&o.horizon===5);for(let i=1;i<picks.length;i++)assert.ok(picks[i].signal-picks[i-1].signal>=40*86400);
 assert.ok(r.summaries.every(s=>s.n<30&&!s.enough));
});
test('event study never makes trades with zero liquidity',()=>{const c=series(300).map(b=>({...b,volume:0})),r=eventStudy(c,c,studyConfig(defaults));assert.equal(r.observations.length,0);assert.ok(r.skipped.zeroVolume>0);});
test('repeated high-effort bars at tested support produce absorption proxy, not proof of buying',()=>{
 const c=series(),r=rangeAt(c,259)!;for(let i=257;i<=259;i++)c[i]={...c[i],low:r.low+10,high:r.low+230,open:r.low+60,close:r.low+200,volume:2e6};const x=flowAt(c,c,60);assert.ok(x.tags.includes('ABSORPTION'),JSON.stringify(x.tags));assert.ok(x.support.some(e=>e.family==='REACTION'));
});
test('a breakout failure keeps its old boundary rather than recasting it as accumulation',()=>{
 const c=series(),k=250,r=rangeAt(c,k)!;c[k]={...c[k],low:r.high-30,open:r.high+20,high:r.high+350,close:r.high+300,volume:2e6};c[k+1]={...c[k+1],low:r.high-400,open:r.high+100,high:r.high+150,close:r.high-300};const x=flowAt(c,c,60,'MEDIUM',k+1);assert.ok(x.tags.includes('WEAKENING'));assert.ok(x.against.some(e=>e.text.includes('Breakout')));
});
test('successful supply test needs actual delayed hold and recovery, never same-bar spring',()=>{
 const c=series(),k=250,r=rangeAt(c,k)!;c[k]={...c[k],low:r.high-30,open:r.high+20,high:r.high+350,close:r.high+300,volume:2e6};c[k+1]={...c[k+1],low:r.high+20,open:r.high+200,high:r.high+250,close:r.high+160,volume:7e5};c[k+2]={...c[k+2],low:r.high+10,open:r.high+80,high:r.high+260,close:r.high+210,volume:5e5};assert.ok(!flowAt(c,c,60,'MEDIUM',k).tags.includes('SUPPLY_TEST'));assert.ok(flowAt(c,c,60,'MEDIUM',k+2).tags.includes('SUPPLY_TEST'));
});
