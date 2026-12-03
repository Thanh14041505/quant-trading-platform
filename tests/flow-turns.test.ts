import assert from 'node:assert/strict';
import test from 'node:test';
import {turnState,turnBoard,sectorsFor,realized} from '../src/market-map/flow-turns.mjs';
import {turnStudy} from '../src/market-map/turn-study.mjs';
import {demoSeries} from '../src/quant/demo-data';
import {vnDateFromUnix} from '../src/quant/dates';
const clock=Date.parse('2026-10-23T17:00:00+07:00');
const feed=(s:string)=>({candles:demoSeries(s,180,clock),source:'TEST',fetchedAt:clock});
const cut=(f:ReturnType<typeof feed>,n:number)=>({...f,candles:f.candles.slice(0,n)});
test('early versus confirmed changes and symmetric weakening',()=>{
 const a={flow:-.14,mfi:41,rs:-2},b={flow:-.05,mfi:45,rs:-1.5};
 assert.equal(turnState(a,b),'earlyUp');assert.equal(turnState(b,{flow:.01,mfi:51,rs:.2}),'strong');
 assert.equal(turnState({flow:.14,mfi:59,rs:2},{flow:.05,mfi:55,rs:1.5}),'earlyDown');
 assert.equal(turnState(b,a),'weak');assert.equal(turnState(a,{...b,mfi:null}),null);
 assert.equal(turnState(a,{...a,flow:-.139}),'weak');
});
test('last confirmed sessions use capture clock and exact VNINDEX windows',()=>{
 const A=feed('MBB'),B=feed('VNINDEX'),symbols=['MBB','ZZZ'];
 const result=turnBoard({MBB:A,VNINDEX:B},symbols,{now:clock});assert.equal(result.rows.length,1);assert.equal(result.universe.length,2);
 const intraday=Date.parse(result.day+'T14:30:00+07:00');
 const partial=turnBoard({MBB:{...A,fetchedAt:intraday},VNINDEX:{...B,fetchedAt:intraday}},symbols,{now:clock});
 assert.equal(partial.day,result.prevDay);
 const short={...A,candles:A.candles.filter((_,i)=>i!==176)};
 assert.equal(turnBoard({MBB:short,VNINDEX:B},symbols,{now:clock}).rows.length,0);
 assert.match(turnBoard({MBB:A,VNINDEX:{...B,candles:B.candles.filter((_,i)=>i!==176)}},symbols,{now:clock}).reason||'',/thiếu phiên/);
 assert.equal(turnBoard({MBB:{...A,source:'DEMO'},VNINDEX:B},symbols,{now:clock}).rows.length,0);
});
test('industry breadth compares identical eligible names; no sector call on thin samples',()=>{
 const rows=[{symbol:'A',previous:'weak',state:'earlyUp',event:'earlyUp'},{symbol:'B',previous:'neutral',state:'strong',event:'strong'},{symbol:'C',previous:'strong',state:'strong',event:null}];
 const universe=['A','B','C','D'],industry=Object.fromEntries(universe.map(s=>[s,{id:'a',name:'G'}]));
 const [g]=sectorsFor({rows,universe},industry);assert.equal(g.n,3);assert.equal(g.total,4);assert.equal(g.change,100);
 assert.equal(sectorsFor({rows:rows.slice(0,2),universe},industry)[0].change,null);
});
test('historical event study matches successive scan prefixes; repeated strong state is silent',()=>{
 const A=feed('MBB'),B=feed('VNINDEX'),full=turnStudy({MBB:A,VNINDEX:B},['MBB']);
 const counts:Record<string,number>={};let observed=0;
 for(let i=23;i<=180;i++){
  const a=cut(A,i),b=cut(B,i),t=b.candles.at(-1)!.time*1000+11*3600000;
  const r=turnBoard({MBB:a,VNINDEX:b},['MBB'],{now:t}).rows[0];assert.ok(r);if(r.event){observed++;counts[r.event]=(counts[r.event]||0)+1;}
  if(r.previous===r.state)assert.equal(r.event,null);
 }
 assert.ok(observed>4);
 for(const [k,n] of Object.entries(counts)){const s=(full.stats as any)[k+'5'];assert.equal(s.n+s.unavailable,n);}
});
test('journal returns require observation before next open and five completed aligned sessions',()=>{
 const A=feed('MBB'),B=feed('VNINDEX'),bar=A.candles[150],d=vnDateFromUnix(bar.time);
 const e={day:d,close:bar.close,source:A.source,observedAt:Date.parse(d+'T17:00:00+07:00')};
 const r=realized(e,A,B,5);assert.ok(r);assert.equal(r.ret,100*(A.candles[155].close/A.candles[151].open-1));
 assert.equal(realized(e,cut(A,155),B,5),null);
 assert.equal(realized({...e,observedAt:clock},A,B,5),null);
 assert.equal(realized({...e,observedAt:Date.parse(d+'T15:59:59+07:00')},A,B,5),null);
 assert.equal(realized({...e,observedAt:undefined},A,B,5),null);
 assert.equal(realized({...e,close:e.close/2},A,B,5),null);
 const anchored={...e,benchmark:{source:B.source,close:B.candles[150].close}};
 assert.deepEqual(realized(anchored,A,B,5),r);
 assert.equal(realized(anchored,A,{...B,source:'OTHER'},5),null);
 assert.equal(realized({...anchored,benchmark:{...anchored.benchmark,close:anchored.benchmark.close/2}},A,B,5),null);
});
test('journal extremes only use traded bars while preserving the benchmark horizon',()=>{
 const A=feed('MBB'),B=feed('VNINDEX'),bar=A.candles[150],d=vnDateFromUnix(bar.time);
 const observation={day:d,close:bar.close,source:A.source,observedAt:Date.parse(d+'T16:00:00+07:00')};
 const halted=structuredClone(A);
 halted.candles[152]={...halted.candles[152],volume:0,high:bar.close*4,low:bar.close/4};
 const forward=realized(observation,halted,B,5)!;
 const traded=halted.candles.slice(151,156).filter(b=>b.volume>0);
 assert.equal(forward.high,100*(Math.max(...traded.map(b=>b.high))/traded[0].open-1));
 assert.equal(forward.low,100*(Math.min(...traded.map(b=>b.low))/traded[0].open-1));
 assert.equal(forward.ret,realized(observation,A,B,5)?.ret);
 halted.candles[155].volume=0;
 assert.equal(realized(observation,halted,B,5),null);
});
test('a missing benchmark date interrupts only affected historical windows',()=>{
 const A=feed('MBB'),B=feed('VNINDEX'),gap={...B,candles:B.candles.filter((_,i)=>i!==80)};
 const full=turnStudy({MBB:A,VNINDEX:B},['MBB']),partial=turnStudy({MBB:A,VNINDEX:gap},['MBB']);
 assert.equal(partial.missingBench,1);assert.equal(full.coverage-partial.coverage,23);
});
test('a rejected ticker or an off-calendar zero-volume bar does not poison the other names',()=>{
 const A=feed('MBB'),B=feed('VNINDEX');
 const friday=A.candles.findIndex((b,i)=>i>A.candles.length-19&&A.candles[i+1]?.time-b.time>86400);
 const weekend={...A.candles[friday],time:A.candles[friday].time+86400};
 const broken={...A,candles:[...A.candles.slice(0,friday+1),weekend,weekend,...A.candles.slice(friday+1)]};
 const halted={...A,candles:[...A.candles.slice(0,friday+1),{...weekend,volume:0},...A.candles.slice(friday+1)]};
 const feeds={MBB:A,ZZZ:broken,BBB:halted,VNINDEX:B};
 const live=turnBoard(feeds,['MBB','ZZZ','BBB'],{now:clock});
 assert.equal(live.reason,null);
 assert.deepEqual(live.rows.map(row=>row.symbol),['MBB']);
 const expected=turnStudy({MBB:A,VNINDEX:B},['MBB']);
 assert.deepEqual(turnStudy(feeds,['MBB','ZZZ']),expected);
 assert.equal(turnStudy(feeds,['MBB','BBB']).missingBench,0);
});
