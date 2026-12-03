import test from 'node:test';
import assert from 'node:assert/strict';
import {shortBaseRead,SHORT_BASE_MAX_AGE} from '../src/short-base';
import type {Candle} from '../src/quant/types';

const start=Date.parse('2025-10-01T00:00:00+07:00')/1000;
const bar=(i:number,close:number,volume=60000,open=close):Candle=>({time:start+i*86400,open,close,high:Math.max(open,close)+60,low:Math.min(open,close)-60,volume});
function fixture(){
 const background=Array.from({length:34},(_,i)=>{
  const close=[9900,10300,10100,10400][i%4]+5*i;
  return {...bar(i,close,100000),high:close+380,low:close-380};
 });
 return [...background,...[10370,10420,10460,10410].map((close,i)=>bar(background.length+i,close))];
}
const append=(c:Candle[],close:number,volume=180000,open=close)=>[...c,bar(c.length,close,volume,open)];

test('a quiet four-session coil around MA9 is only preparation with independently measured contraction',()=>{
 const c=fixture(),read=shortBaseRead(c);
 assert.equal(read.state,'PREPARE');
 assert.equal(read.context,'TREND');
 assert.equal(read.form,'AROUND_MA9');
 assert.equal(read.days,4);
 assert.equal(read.knownAt,c.at(-1)!.time);
 assert.equal(read.startTime,c.at(-4)!.time);
 assert.equal(read.floor,10310);
 assert.equal(read.ceiling,10520);
 assert.equal(read.invalidationPrice,read.floor);
 assert.equal(read.volumeRatio,.6);
 assert.ok(read.rangeRatio!<.5);
 assert.equal(read.triggerAt,null);
});

test('the same frozen structure can have a weak breach, a confirmed break and a later invalidation',()=>{
 const c=fixture(),prepared=shortBaseRead(c);
 const weak=append(c,10600,80000,10490),waiting=shortBaseRead(weak);
 assert.equal(waiting.state,'UNCONFIRMED');
 assert.ok(waiting.rvol!<1.3);
 assert.equal(waiting.triggerAt,null);
 assert.equal(waiting.ceiling,prepared.ceiling);
 const strong=append(weak,10680,180000,10570),confirm=shortBaseRead(strong);
 assert.equal(confirm.state,'BREAKOUT');
 assert.equal(confirm.triggerAt,strong.at(-1)!.time);
 assert.equal(confirm.evidenceAt,confirm.triggerAt);
 assert.equal(confirm.floor,prepared.floor);
 assert.equal(confirm.ceiling,prepared.ceiling);
 assert.equal(confirm.knownAt,prepared.knownAt);
 assert.equal(confirm.invalidationPrice,prepared.ceiling);
 const retreat=shortBaseRead(append(strong,10500,60000));
 assert.equal(retreat.state,'FAILED');
 assert.equal(retreat.matched,false);
 assert.equal(retreat.triggerAt,confirm.triggerAt);
 assert.equal(retreat.evidenceAt,retreat.asOfTime);
 assert.ok(retreat.rvol!<confirm.rvol!);
});

test('a weak close location does not confirm a break despite high volume',()=>{
 const c=fixture(),next={...bar(c.length,10630,200000,10420),high:10910};
 const read=shortBaseRead([...c,next]);
 assert.equal(read.state,'UNCONFIRMED');
 assert.ok(read.rvol!>=1.3);
 assert.ok(read.closeLocation!<.65);
});

test('a close below the floor kills the preparation even if prices later bounce',()=>{
 const c=fixture();
 const intradayTouch={...bar(c.length,10410,70000),low:10250};
 assert.equal(shortBaseRead([...c,intradayTouch]).state,'PREPARE');
 const failed=append(c,10260,100000),read=shortBaseRead(failed);
 assert.equal(read.state,'FAILED');
 assert.equal(read.invalidationPrice,read.floor);
 const bounce=shortBaseRead(append(failed,11000,300000,10300));
 assert.equal(bounce.state,'FAILED');
 assert.equal(bounce.triggerAt,null);
 assert.equal(bounce.resolutionAt,failed.at(-1)!.time);
});

test('a large continuation move is observable without authorizing entry and no future bar changes a prior result',()=>{
 const c=fixture(),past=shortBaseRead(c),extended=append(c,11100,250000,10540);
 const read=shortBaseRead(extended);
 assert.equal(read.state,'BREAKOUT');
 assert.equal(read.extended,true);
 assert.equal(read.ceiling,past.ceiling);
 assert.deepEqual(shortBaseRead(extended,c.length-1),past);
 assert.deepEqual(shortBaseRead(append(extended,9500,390000),extended.length-1),read);
});

test('missing and untraded history, early bars, noise, and an expired preparation cannot create a fresh watch',()=>{
 const c=fixture();
 assert.equal(shortBaseRead(c.slice(0,24)).state,'NO_DATA');
 assert.equal(shortBaseRead(c.slice(0,-1)).state,'NO_BASE');
 assert.equal(shortBaseRead(append(c,10410,0)).state,'NO_DATA');
 const broken=structuredClone(c);broken[broken.length-2].time=broken.at(-1)!.time;
 assert.equal(shortBaseRead(broken).state,'NO_DATA');
 const noisy=structuredClone(c);noisy[noisy.length-2].high*=1.1;
 assert.equal(shortBaseRead(noisy).state,'NO_BASE');
 let later=c;
 for(let i=0;i<=SHORT_BASE_MAX_AGE;i++)later=append(later,10410,70000);
 assert.equal(shortBaseRead(later).state,'NO_BASE');
});

test('a quiet below-MA9 pause must narrow its gap and contract volume, rather than keep sliding',()=>{
 const history=Array.from({length:34},(_,i)=>{
  const close=14000-90*i;
  return {...bar(i,close,100000),high:close+390,low:close-390};
 });
 const pattern=Array.from({length:4},(_,i)=>bar(history.length+i,10750));
 const c=[...history,...pattern],read=shortBaseRead(c);
 assert.equal(read.state,'PREPARE');
 assert.equal(read.context,'RECOVERY');
 assert.equal(read.form,'BELOW_MA9');
 assert.ok(read.ma9GapChangePct!>=1.5);
 assert.ok(read.nearMa9Ratio!<.75);
 assert.ok(read.volumeRatio!<=.75);
 assert.equal(shortBaseRead([...history,...pattern.map(b=>({...b,volume:100000}))]).state,'NO_BASE');
 assert.equal(shortBaseRead([...history,...pattern.map((_,i)=>bar(history.length+i,10700))]).state,'NO_BASE');
 assert.equal(shortBaseRead([...history,...[10700,10600,10550,10500].map((close,i)=>bar(history.length+i,close))]).state,'NO_BASE');
 const failure=append(c,10220,300000),bounce=append(failure,11500,400000,10400);
 assert.equal(shortBaseRead(failure).state,'FAILED');
 assert.equal(shortBaseRead(bounce).state,'FAILED');
 assert.equal(shortBaseRead(bounce).evidenceAt,failure.at(-1)!.time);
 assert.deepEqual(shortBaseRead(bounce,c.length-1),read);
});
