import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {weeklyTurn,scenarioFor,frameTrend,dailyRecovery} from '../src/market-context';
import {analyze,defaults,type Feed} from '../src/model';
import {methodFit} from '../src/method-fit';
import type {Playbook} from '../src/execution';
import {replayPrefix,replayClock} from '../src/replay/engine';

const bars=(prices:number[])=>prices.map((v,i)=>({time:Date.UTC(2025,0,1+i)/1000,open:v,high:v+1,low:v-1,close:v,volume:10000}));
test('weekly lower-high break appears only at first closing break, expires and invalidates',()=>{
 const path=[90,100,120,100,112,94,105,86,96,110];
 assert.equal(weeklyTurn(bars(path.slice(0,-1)),.065),null);
 assert.deepEqual(weeklyTurn(bars(path),.065),{level:106,floor:85,index:9});
 assert.equal(weeklyTurn(bars([...path,84,90]),.065),null);
 assert.ok(weeklyTurn(bars([...path,...Array(12).fill(110)]),.065));
 assert.equal(weeklyTurn(bars([...path,...Array(13).fill(110)]),.065),null);
});
test('distinguishes absolute uptrend against bear market from relative outperformance while falling',()=>{
 for(const market of ['BEAR','STRONG_BEAR'] as const){
   assert.equal(scenarioFor(market,'Tăng','Tăng','Giảm',false,false,1,2),'BEAR_LEADER');
   assert.equal(scenarioFor(market,'Giảm','Tăng','Giảm',false,false,1,2),'DEFENSIVE');
   assert.equal(scenarioFor(market,'Tăng','Tăng','Giảm',false,false,1,null),'DEFENSIVE');
 }
 assert.equal(scenarioFor('BULL','Đan xen','Giảm','Giảm',true,false,1,2),'RELIEF');
 assert.equal(scenarioFor('BULL','Đan xen','Giảm','Giảm',true,true,1,2),'WEEKLY_TURN');
 assert.equal(frameTrend(bars([1,2]),20,50),'Thiếu mẫu');
 assert.equal(dailyRecovery(bars([...Array(24).fill(100),101])),'2025-01-25');
});
test('context can break a lead tie without overriding an absent candidate',()=>{
 const p=(id:Playbook['id'],candidate=true)=>({id,name:id,candidate,blockers:[],evidence:[{ok:true,role:'lead',weight:1}]} as unknown as Playbook);
 const context={scenario:'BEAR_LEADER'} as Parameters<typeof methodFit>[2];
 assert.equal(methodFit([p('BREAKOUT'),p('MA_RETEST')],{},context)?.id,'MA_RETEST');
 assert.equal(methodFit([p('BREAKOUT'),p('MA_RETEST',false)],{},context)?.id,'BREAKOUT');
});
test('intraday changes to stock and index cannot change closed context',()=>{
 const load=(s:string):Feed=>JSON.parse(readFileSync('docs/entry-v143/'+s+'.json','utf8'));
 const date='2025-07-22', clock=replayClock(date)-3*3600000;
 const f=replayPrefix(load('VND'),date),b=replayPrefix(load('VNINDEX'),date);
 f.fetchedAt=b.fetchedAt=clock;
 const read=()=>analyze('VND',f,b,defaults,false,false,clock).marketContext!;
 const before=read();
 for(const feed of [f,b]){
   const bar=feed.candles.at(-1)!;bar.close*=1.05;bar.high=Math.max(bar.high,bar.close);
 }
 assert.deepEqual(read(),before);assert.notEqual(before.asOf,date);
});
test('VIX replay distinguishes recovery after weekly reversal from persistent leadership in a bear market',()=>{
 const load=(s:string):Feed=>JSON.parse(readFileSync('docs/entry-v143/'+s+'.json','utf8'));
 for(const [date,scenario] of [['2025-04-14','WEEKLY_TURN'],['2025-04-21','BEAR_LEADER']]){
   const a=analyze('VIX',replayPrefix(load('VIX'),date),replayPrefix(load('VNINDEX'),date),defaults,false,false,replayClock(date));
   assert.equal(a.marketContext?.scenario,scenario);
   assert.equal(a.marketContext?.market,'STRONG_BEAR');
   assert.equal(a.marketContext?.turn?.knownAt,'2025-02-21');
   assert.equal(a.decision,'BLOCKED');
 }
});
