import test from 'node:test';
import assert from 'node:assert/strict';
import type {Feed} from '../src/model';
import {classifyFlow,sectorRotation,type Evidence} from '../src/money-flow/intelligence';
import {flowPersistence} from '../src/money-flow/flow-persistence';

const days=Array.from({length:20},(_,i)=>'2026-11-'+String(i+1).padStart(2,'0'));
const fetchedAt=Date.parse(days.at(-1)+'T16:15:00+07:00');
function stock(peak=false,amount=100):Feed{
 return {source:'VNDirect',candles:[],cached:false,sessionDate:days.at(-1)!,fetchedAt,
  activity:{source:'VNDirect stock_prices',fetchedAt,rows:days.map((date,i)=>({date,matchedVolume:null,
   matchedValue:peak&&i===17?3000:i>=15?amount:100,putThroughValue:99999,putThroughVolume:null}))}};
}
const flow=flowPersistence(undefined,days,fetchedAt);
const roster=['AAA','BBB','CCC','DDD'].map(symbol=>({symbol,industry:symbol==='DDD'?null:{id:'x',name:'X'},flow}));
test('sector rotation on fixed members includes unclassified stocks in market denominator',()=>{
 const feeds={AAA:stock(false,200),BBB:stock(false,200),CCC:stock(false,200),DDD:stock()};
 const [r]=sectorRotation(feeds,roster,days,5).groups;
 assert.equal(r.growing,3);assert.equal(r.label,'Tăng diện rộng');
 assert.ok(Math.abs(r.hhi!-1/3)<1e-10);
 assert.ok(Math.abs(r.delta-(600/700-.75)*100)<1e-10);
 assert.ok(Math.abs(r.delta-r.exPeak)<1e-10);
 assert.equal(r.current,3000);
 feeds.AAA.activity!.rows[11].matchedValue=null;
 const g=sectorRotation(feeds,roster,days,5);
 assert.equal(g.covered,3);assert.equal(g.groups[0].label,'Mẫu mỏng');
 feeds.BBB.activity!.rows.push(feeds.BBB.activity!.rows[17]);
 assert.equal(sectorRotation(feeds,roster,days,5).groups.length,0);
});
test('peak concentration, sparse participants and divergent price have different explanations',()=>{
 const feeds={AAA:stock(true,50),BBB:stock(),CCC:stock(),DDD:stock()};
 const [r]=sectorRotation(feeds,roster,days,5).groups;
 assert.ok(r.delta>0&&r.exPeak<0);assert.equal(r.label,'Phụ thuộc đỉnh');
 const evidence={symbol:'AAA',price5:2,rs5:1,sector5:1,flow:{...flow,stage:'NEW'},
  matched:{deltaPp:1,exPeakDeltaPp:.5,aboveBaseline:3}} as Evidence;
 assert.equal(classifyFlow(evidence).state,'CONFIRMED');
 assert.equal(classifyFlow({...evidence,sector5:null}).state,'WATCH');
 assert.equal(classifyFlow({...evidence,price5:-1}).state,'EARLY');
 assert.equal(classifyFlow(evidence).actorConflict,false);
 assert.equal(classifyFlow({...evidence,actors:{group:'BOTH_SELL'} as Evidence['actors']}).actorConflict,true);
});
