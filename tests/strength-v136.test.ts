import {test} from 'node:test';
import assert from 'node:assert/strict';
import {strengthScore,strengthRelative,strengthRank,strengthMatches} from '../src/strength';
import {computeFeatures} from '../src/quant/indicators';
import type {Candle} from '../src/quant/types';
import {analyze,defaults} from '../src/model';
import type {Feed,Analysis} from '../src/model';
import {captureRun,DESK_VERSION,rankAudit} from '../src/desk/engine';
import {compareChange} from '../src/workspace/changes';
import type {ChangeRead} from '../src/workspace/changes';
import {nextWatch} from '../src/workspace/session-brief';
const at=Date.parse('2026-10-26T18:00:00+07:00');
const c=(drift=.001,n=260):Candle[]=>Array.from({length:n},(_,i)=>{
 const close=20000*Math.exp(drift*i+.006*Math.sin(i*.7));return {time:Date.parse('2025-01-01')/1000+i*86400,open:close*.998,high:close*1.008,low:close*.992,close,volume:2e6};
});
const score=(s:Candle[],b=c(.0002))=>strengthScore(s,b,{stockAt:at,benchmarkAt:at});
test('RS uses ratio returns and exactly aligned sessions; gaps, stale endpoints and missing index are N/A',()=>{
 const s=c(),b=c(.0002),r=strengthRelative(s,b,20)!;
 assert.ok(Math.abs(r.relative-((s.at(-1)!.close/s.at(-21)!.close)/(b.at(-1)!.close/b.at(-21)!.close)-1)*100)<1e-9);
 assert.equal(strengthRelative(s,b.slice(0,-1),20),null);
 assert.equal(strengthRelative(s,b.filter((_,i)=>i!==250),20),null);
 assert.equal(strengthRelative(s.filter((_,i)=>i!==250),b,20),null);
 assert.equal(score(s,[]).score,null);
 assert.equal(score(s,b.slice(0,-1)).score,null);
});
test('stronger relative trend outranks weak price; sideways is not auto awarded full checklist score',()=>{
 const strong=score(c(.003)),weak=score(c(-.002)),flat=score(c(0));
 assert.ok(strong.score!>weak.score!);assert.ok(strong.score!>flat.score!);assert.ok(flat.score!<70);
 assert.deepEqual(strong.groups.map(g=>g.max),[30,25,20,15,10]);
 assert.equal(strong.groups.reduce((s,g)=>s+g.max,0),100);
});
test('reported total reconstructs exactly from bounded groups, deductions and caps; missing data is never rescaled',()=>{
 for(const drift of [-.006,-.002,0,.001,.003,.01]){
  const s=score(c(drift));for(const g of s.groups){assert.ok(g.points>=0&&g.points<=g.max);assert.equal(Math.round(g.terms.reduce((s,t)=>s+t.points,0)*10)/10,g.points);}
  assert.equal(s.score,Math.max(0,Math.min(100,...s.caps.map(c=>c.max),Math.round(s.raw-s.adjustments.reduce((sum,p)=>sum+p.points,0)))));
 }
 const risingIndex=c(.002).map((b,i)=>({...b,open:20000+i*100,close:20000+i*100,high:20010+i*100,low:19990+i*100}));
 const noDown=score(c(.003),risingIndex);assert.ok(noDown.missing.includes('Mức giảm khi VNINDEX giảm'));assert.equal(noDown.coverage,95);
 assert.equal(noDown.groups.find(g=>g.id==='RESILIENCE')!.terms[1].points,0);
 assert.equal(score(c(.001,150),c(.0002,150)).score,null);
});
test('both negative absolute horizons cap score even when stock outperforms a falling index',()=>{
 const s=score(c(-.002),c(-.004));assert.ok(s.relative.every(r=>r.relative>0));assert.ok(s.caps.some(c=>/Giá giảm cả/.test(c.reason)));assert.ok(s.score!<=59);
});
test('extension and heavy selling are explicit deductions, not compensated with more correlated oscillators',()=>{
 const s=c(.002),b=c(.0002),p=s.at(-1)!;s[s.length-1]={...p,close:p.close*1.25,high:p.high*1.26,open:p.open*1.2};
 assert.ok(score(s,b).adjustments.some(p=>p.label.includes('kéo dài')));
 const supply=c(.002);for(let i=supply.length-3;i<supply.length;i++){const p=supply[i-1].close;supply[i]={...supply[i],open:p*1.01,high:p*1.02,low:p*.97,close:p*.975,volume:6e6};}
 assert.ok(score(supply,b).adjustments.some(p=>p.label.includes('Áp lực cung')&&p.points===8));
 assert.equal(score(c().map(b=>({...b,volume:0}))).score,null);
});
test('score uses only closed bars from source fetch availability, not wall clock or later nến',()=>{
 const original=c(),bm=c(.0002),time=Date.parse('2026-10-27T00:00:00+07:00')/1000;
 const early=Date.parse('2026-10-27T14:00:00+07:00'),append=(a:Candle[])=>[...a,{...a.at(-1)!,time,close:a.at(-1)!.close*1.5,high:a.at(-1)!.high*1.6}];
 const before=score(original,bm),raw=append(original),during=strengthScore(raw,append(bm),{stockAt:early,benchmarkAt:early,features:computeFeatures(raw)});
 assert.equal(during.excludedIntraday,true);assert.equal(during.asOf,before.asOf);assert.equal(during.score,before.score);assert.deepEqual(during.groups,before.groups);
});
test('feature reuse is exact; score is independent of settings, trade checklist and scan cohort',()=>{
 const s=c(),b=c(.0002);assert.deepEqual(strengthScore(s,b,{stockAt:at,benchmarkAt:at,features:computeFeatures(s)}),score(s,b));
 const feed=(candles:Candle[]):Feed=>({candles,source:'synthetic test only',cached:true,fetchedAt:at,sessionDate:new Date(candles.at(-1)!.time*1000).toISOString().slice(0,10)});
 const a=analyze('AAA',feed(s),feed(b),defaults,false,false,at),changed=analyze('AAA',feed(s),feed(b),{...defaults,capital:1e6,minRR:10,allowCountertrend:true},false,false,at);
 assert.equal(a.score,a.strength!.score);assert.equal(a.score,changed.score);
 assert.equal(a.strength!.groups[0].max,30);assert.ok(!a.strength!.groups.flatMap(g=>g.terms).some(t=>/RSI|MFI|MACD/.test(t.label)));
 const without=structuredClone(a);without.strength={...a.strength!,score:null};without.score=0;
 assert.equal(strengthMatches(a.strength,'all'),true);assert.equal(strengthMatches(without.strength,'strong'),false);
 assert.deepEqual(strengthRank('AAA',a.strength,[a,without]),{rank:1,n:1});
 const run=captureRun([without],{AAA:without.feed,VNINDEX:feed(b)},defaults,['AAA'],'live',at)!;
 assert.equal(run.version,DESK_VERSION);assert.equal(run.rows[0].eligible,false);assert.equal(run.rows[0].scoreAvailable,false);
 assert.ok(rankAudit([run],{},10,'live',run.settingsKey,DESK_VERSION).every(b=>b.stocks===0));
});
test('strength changes remain comparable when the primary trade setup changes',()=>{
 const base={scoreVersion:'STRENGTH-1',session:'2026-10-23',price:100,score:60,decision:'WAIT_CONFIRMATION',action:'CHỜ',reason:'test',rule:'MA_RETEST',ticketState:'NO_PLAN',stop:null,cap:null,above20:null,above50:null,cmf:null,rvol:null,triggers:[],tags:[],state:'UNKNOWN',issue:''} as ChangeRead;
 const event=compareChange('AAA',base,{...base,session:'2026-10-26',score:75,rule:'BREAKOUT'});
 assert.equal(event.direction,'POSITIVE');assert.match(event.events.join(' '),/cùng STRENGTH-1/);
});
test('next-session watch ranks strength within a condition group, never promotes WATCH to a buy',()=>{
 const candles=c(),feed={candles,source:'synthetic test only',cached:true,fetchedAt:at,sessionDate:'2026-10-23'};
 const make=(symbol:string,score:number,decision='WAIT_CONFIRMATION')=>({row:{symbol,status:'OK',sessionLagDays:0,price:candles.at(-1)!.close},feed,strength:{score},vsa:'NONE',rvol:1,playbooks:[{candidate:true,blockers:[],decision,ticket:{low:candles.at(-1)!.close*.99,high:candles.at(-1)!.close*1.01,maxBuyPrice:candles.at(-1)!.close*1.01,sl:candles.at(-1)!.close*.9,tp1:candles.at(-1)!.close*1.15,state:'IN_ZONE'},name:'test',reason:'wait',trigger:'confirmation'}]} as unknown as Analysis);
 const rows=nextWatch([make('AAA',40),make('BBB',80),make('CCC',50,'BUY_NOW')],{VNINDEX:feed});
 assert.deepEqual(rows.map(r=>r.symbol),['CCC','BBB','AAA']);assert.equal(rows[1].group,'TRIGGER');assert.equal(rows[1].strength,80);
});
