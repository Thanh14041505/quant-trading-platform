import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {buildTurns,recentTurns} from '../src/turns';import {confirmedPivots,defaults,analyze} from '../src/model';
import {TurnDetail,TurnBoard} from '../src/workspace/TurnBoard';import {matchesView} from '../src/views';
import type {Candle} from '../src/quant/types';
const series=(n=100):Candle[]=>Array.from({length:n},(_,i)=>{const close=10000+Math.sin(i/5)*1000;return {time:Date.parse('2026-01-01')/1000+i*86400,open:close,close,high:close+70,low:close-70,volume:1e6};});
const closed=(c:Candle[])=>c.at(-1)!.time*1000+17*3600000;
test('major turns agree with confirmed chart scale and show both extreme and later confirmation dates on actual POW',()=>{
 const f=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')).feeds.POW,p=buildTurns(f.candles,f.fetchedAt,{smcSwingPct:8}),h=p.reads.MAJOR.high!,l=p.reads.MAJOR.low!;
 assert.equal(h.price,13300);assert.equal(h.pivotDate,'2026-09-30');assert.equal(h.confirmedDate,'2026-10-15');assert.equal(h.age,7);assert.equal(l.price,12050);assert.equal(l.confirmedDate,'2026-09-30');assert.ok(l.age>10);assert.ok(recentTurns(p).some(e=>e.price===13300));assert.ok(!recentTurns(p).some(e=>e.price===12050));assert.equal(recentTurns(p,'MAJOR',0).length,0);
});
test('local pivots share existing3/3 rule, never signal before third right bar',()=>{
 const c=series(),p=confirmedPivots(c).at(-1)!;
 const before=buildTurns(c.slice(0,p.confirmedI),closed(c.slice(0,p.confirmedI))),after=buildTurns(c.slice(0,p.confirmedI+1),closed(c.slice(0,p.confirmedI+1)));
 assert.ok(![before.reads.LOCAL.high,before.reads.LOCAL.low].some(e=>e?.pivotI===p.i));
 const event=[after.reads.LOCAL.high,after.reads.LOCAL.low].find(e=>e?.pivotI===p.i)!;assert.equal(event.confirmedI,p.confirmedI);assert.equal(event.age,0);assert.equal(event.lag,3);
});
test('both scales preserve each historical confirmation under prefix and future mutation',()=>{
 const c=series(130),full=buildTurns(c,closed(c));
 for(const scale of ['MAJOR','LOCAL'] as const)for(const e of [full.reads[scale].high,full.reads[scale].low]){if(!e)continue;const end=e.confirmedI,part=c.slice(0,end+1),past=buildTurns(part,closed(part)),known=[past.reads[scale].high,past.reads[scale].low].find(v=>v?.pivotI===e.pivotI&&v.kind===e.kind)!;assert.equal(known.confirmedDate,e.confirmedDate);assert.equal(known.price,e.price);assert.equal(known.age,0);const changed=c.map((b,i)=>i>end?{...b,high:b.high*2,close:b.close*2}:b);assert.deepEqual(buildTurns(changed.slice(0,end+1),closed(part)),past);}
});
test('max age uses confirmation sessions, includes10 but caps requests above10',()=>{
 const c=series(),p=buildTurns(c,closed(c)),e=p.reads.LOCAL.low!;e.age=10;e.state='HELD';assert.ok(recentTurns(p,'LOCAL',10).some(x=>x===e));e.age=11;assert.ok(!recentTurns(p,'LOCAL',999).some(x=>x===e));
});
test('close breaks invalidate a point permanently, and default filters exclude broken points',()=>{
 const c=series(38),base=buildTurns(c,closed(c)),low=base.reads.MAJOR.low!;assert.ok(low);const i=c.length;c.push({time:c.at(-1)!.time+86400,open:low.price,high:low.price+10,low:low.price-100,close:low.price-50,volume:1e6});c.push({...c[i],time:c[i].time+86400,close:low.price+5,high:low.price+10});
 const p=buildTurns(c,closed(c));assert.equal(p.reads.MAJOR.low?.pivotI,low.pivotI);assert.equal(p.reads.MAJOR.low!.state,'BROKEN');assert.ok(p.reads.MAJOR.low!.brokenDate);assert.ok(!recentTurns(p,'MAJOR',10).some(e=>e.pivotI===low.pivotI));assert.ok(recentTurns(p,'MAJOR',10,true).some(e=>e.pivotI===low.pivotI));
});
test('intraday final bar cannot confirm either scale and next-day wall clock does not promote stale partial input',()=>{
 const c=series(),early=c.at(-1)!.time*1000+5*3600000,p=buildTurns(c,early),prior=c.slice(0,-1),expected=buildTurns(prior,closed(prior));assert.equal(p.provisional,true);assert.equal(p.session,expected.session);assert.deepEqual(p.reads,expected.reads);
});
test('top invalidation is symmetric and cannot revive after a close above it followed by a pullback',()=>{
 const c=series(22),h=buildTurns(c,closed(c)).reads.MAJOR.high!;assert.ok(h);
 c.push({time:c.at(-1)!.time+86400,open:h.price,close:h.price+100,high:h.price+150,low:h.price-10,volume:1e6});
 c.push({time:c.at(-1)!.time+86400,open:h.price,close:h.price-10,high:h.price+10,low:h.price-50,volume:1e6});
 const p=buildTurns(c,closed(c));assert.equal(p.reads.MAJOR.high?.pivotI,h.pivotI);assert.equal(p.reads.MAJOR.high?.state,'BROKEN');assert.ok(!recentTurns(p).some(e=>e.kind==='H'));assert.ok(recentTurns(p,'MAJOR',10,true).some(e=>e.kind==='H'));
});
test('eight-bar ZigZag initialization cannot publish an alert earlier than data availability',()=>{
 const c=series(8).map(b=>({...b,open:10000,close:10000,high:10100,low:9900}));c[1].high=10110;c[2]={...c[2],open:9900,close:9600,high:10000,low:9200};
 const first=buildTurns(c,closed(c)),prior=c.slice(0,7);assert.equal(recentTurns(buildTurns(prior,closed(prior))).length,0);
 const events=recentTurns(first);assert.ok(events.length);assert.ok(events.every(e=>e.confirmedI===7&&e.age===0));
});
test('same-bar ambiguous8% swing is excluded rather than inferring intraday order',()=>{
 const c=series(15).map((b,i)=>({...b,open:10000,close:10000,high:10050+i,low:9950}));c[14]={...c[14],high:12000,low:9000};const p=buildTurns(c,closed(c));assert.ok([p.reads.MAJOR.high,p.reads.MAJOR.low].every(e=>!e||e.pivotI!==14));
});
test('worker result and Scanner filter agree; adding awareness does not turn the event into a buy',()=>{
 const x=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8')),f=x.feeds.POW,a=analyze('POW',f,x.feeds.VNINDEX,{...defaults,smcSwingPct:8},false,false);a.row.status='OK';a.row.sessionLagDays=0;assert.equal(matchesView(a,'turnHigh'),true);assert.equal(matchesView(a,'turnHighToday'),false);assert.ok(a.playbooks.every(p=>!p.id.includes('TURN')));
 const html=renderToStaticMarkup(<TurnDetail a={a}/>);assert.match(html,/13.30/);assert.match(html,/2026-10-15/);assert.match(html,/mốc cũ/);assert.ok(!html.includes('undefined'));
 const board=renderToStaticMarkup(<TurnBoard analyses={[a]} smcSwingPct={8} onOpen={()=>{}} onWatch={()=>{}}/>);assert.match(board,/POW/);assert.match(board,/2026-09-30/);assert.match(board,/Ngày xác nhận/);
});
test('empty history produces an honest empty result rather than a fabricated turn',()=>{const p=buildTurns([],Date.now());assert.equal(p.session,'N/A');assert.equal(recentTurns(p).length,0);assert.equal(p.reads.MAJOR.high,null);});
