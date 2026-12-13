import assert from 'node:assert/strict';
import test from 'node:test';
import type {Analysis,Feed} from '../src/model';
import type {Candle} from '../src/quant/types';
import {computeFeatures} from '../src/quant/indicators';
import {vnDateFromUnix} from '../src/quant/dates';
import {assessEffort,effortAt,type EffortWindow} from '../src/effort-result';
import {priceVolumeAt} from '../src/price-volume';
import {classifyActivity,defaults,volumeHistory} from '../src/desk/activity';
import {buildSessionOpportunities,volumePriority} from '../src/recommend/session-opportunities';

const candles=(length=300):Candle[]=>Array.from({length},(_,i)=>{
  const close=100+Math.sin(i/3);
  return {time:Date.UTC(2024,0,1)/1000+i*86400,open:close-.5,close,high:close+1,low:close-1,volume:100+i%19};
});
const feedOf=(c:Candle[],hour=17):Feed=>{
  const sessionDate=vnDateFromUnix(c.at(-1)!.time);
  return {candles:c,sessionDate,source:'VNDirect',cached:false,priceBasis:'ADJUSTED_OHLC',
    fetchedAt:Date.parse(sessionDate+'T'+hour+':00:00+07:00')};
};
const windows=(fast:EffortWindow['reading'],slow:EffortWindow['reading']):EffortWindow[]=>[
  {sessions:5,reading:fast,relativeVolume:1,changePct:1,efficiency:.7},
  {sessions:20,reading:slow,relativeVolume:1,changePct:1,efficiency:.7},
];

test('history matches the full scanner including Wilder ATR and does not require a volume spike',()=>{
  const c=candles(1000),f=feedOf(c),features=computeFeatures(c);
  const pv=priceVolumeAt(c,999,features),a={feed:f,row:{symbol:'ABC'},priceVolume:pv} as Analysis;
  const rows=volumeHistory({ABC:f},20,[a]);
  assert.equal(rows.length,20);
  assert.equal(rows.at(-1)!.read,pv);
  for(const r of rows)assert.deepEqual(r.read,priceVolumeAt(c,r.index,features));
  assert.equal(classifyActivity(rows,defaults).every(r=>!r.labels.length),true);
  assert.equal(classifyActivity(rows,{...defaults,highVolume:1.01}).some(r=>r.labels.length),true);
  assert.equal(rows.every(r=>!r.labels.length),true);
  assert.equal(volumeHistory({ABC:{...f,priceBasis:'UNVERIFIED'}},1).length,0);
  const early=feedOf(c,14);
  assert.equal(volumeHistory({ABC:early},1)[0].index,998);
  const extended=[...c,{...c[999],time:c[999].time+86400,volume:1e8}];
  assert.deepEqual(volumeHistory({ABC:{...early,candles:extended}},1),volumeHistory({ABC:early},1));
});

test('non-overlapping blocks flag a weakening advance at high volume and do not label missing trades',()=>{
  const c=candles();
  for(let i=0;i<c.length;i++){
    const close=i<290?100:i<295?101+i-290:105+(i-294)*.4;
    Object.assign(c[i],{open:close,close,low:close-.5,high:close+.5,volume:i>=295?150:100});
  }
  const e=effortAt(c);
  assert.equal(e.state,'FADING');
  assert.ok(e.caution&&!e.supportive);
  assert.equal(e.comparison?.volumePct,50);
  assert.ok(Math.abs(e.comparison!.beforePct-5)<1e-9);
  assert.ok(Math.abs(e.comparison!.currentPct-200/105)<1e-9);
  c[294].volume=0;
  assert.equal(effortAt(c).comparison,undefined);
  assert.equal(effortAt(c).state,'MISSING');
});

test('a one-day loss of support vetoes a positive multi-window read and a rebound is distinct from persistent demand',()=>{
  const w=windows('DEMAND','DEMAND');
  assert.equal(assessEffort(w,.5,.3).supportive,true);
  const broken=assessEffort(w,.5,.3,['DOWN_SUPPLY']);
  assert.equal(broken.caution,true);
  assert.equal(broken.supportive,false);
  assert.equal(assessEffort(windows('DEMAND','QUIET'),.76,.19).state,'EMERGING');
  assert.equal(assessEffort(windows('DEMAND','SUPPLY'),.4,.3).state,'CONFLICT');
  assert.equal(assessEffort(windows('QUIET','DEMAND'),.4,.4,['DRY_HOLD']).state,'PULLBACK');
});

test('volume and range only prioritize comparable entries, never grant a ticket and never use stale reads',()=>{
  const feed=feedOf(candles());
  function entry(symbol:string,state:'DEMAND'|'SUPPLY',long:number){
    return {feed,row:{symbol},priceVolume:{session:feed.sessionDate,effort:assessEffort(windows(state,state),.45,long)}} as Analysis;
  }
  const a=entry('AAA','SUPPLY',.4),b=entry('BBB','DEMAND',.95),c=entry('CCC','DEMAND',.5);
  const exec=new Map([a,b,c].map(x=>[x.row.symbol,{status:'READY' as const,gates:[]}]));
  const queue=()=>buildSessionOpportunities([a,b,c],new Map(),{},exec);
  assert.deepEqual(queue().ranked.map(x=>x.analysis.row.symbol),['CCC','BBB','AAA']);
  assert.equal(volumePriority(b),0);
  c.priceVolume!.session='2023-01-01';
  assert.equal(volumePriority(c),0);
  exec.delete('BBB');
  assert.equal(queue().bySymbol.get('BBB')?.priority,'REVIEW');
});
