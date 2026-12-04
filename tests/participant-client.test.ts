import assert from 'node:assert/strict';
import test from 'node:test';
import {applyParticipantPackets,mergeParticipantRows,participantRecentlyChecked,participantRetryAt,readParticipantStore,syncParticipantCodes,
  type ParticipantRow,type ParticipantSideCoverage} from '../src/institutional/client';

const date='2026-12-04';
const row=(change:Partial<ParticipantRow>={}):ParticipantRow=>({symbol:'FPT',date,f:120,p:-40,v:null,...change});
const source=(fetchedAt:number)=>({source:'CafeF',fetchedAt,publishedAt:null});

test('refreshing one actor keeps the other actor and preserves explicit zero',()=>{
  const [result]=mergeParticipantRows([row()], [row({f:0,p:null,fSource:source(200)})]);
  assert.equal(result.f,0);
  assert.equal(result.p,-40);
  assert.equal(result.fSource?.fetchedAt,200);
  assert.deepEqual(mergeParticipantRows([result],[row({f:80,p:null,fSource:source(100)})]),[result]);
});

test('an exact-date contradiction clears only that actor and leaves newer corrections',()=>{
  const packet={symbol:'FPT',unit:'VND' as const,fetchedAt:200,rows:[],
    invalidDays:{p:[date]}};
  const later=row({date:'2026-12-03'});
  const updated=applyParticipantPackets([row(),later],[packet]);
  assert.equal(updated[1].f,120);
  assert.equal(updated[1].p,null);
  assert.deepEqual(updated[0],later);
  assert.equal(applyParticipantPackets([row({pSource:source(201)})],[packet])[0].p,-40);
  assert.equal(applyParticipantPackets([row()],[{...packet,invalidDays:undefined}])[0].p,-40);
});

test('migrating the CafeF cache retains self-trading without mixing the old foreign basis',()=>{
  const stored={rows:[row(),row({symbol:'VCB',p:null})],source:'CafeF'};
  const migrated=readParticipantStore(stored,true);
  assert.deepEqual(migrated.rows,[row({f:null})]);
  assert.equal(stored.rows[0].f,120);
});

test('a deferred cross-check retains CRT repairs and leaves previously disputed dates blank',()=>{
  const known=row({p:100,pSource:{...source(100),source:'CRQuant'}});
  const disputedDate='2026-12-03';
  const coverage:ParticipantSideCoverage={source:'CafeF',status:'partial',requested:60,rows:1,from:date,to:date,
    fetchedAt:200,pages:1,reportedTotal:1,exhausted:true,crtCheckedAt:null};
  const prior={FPT:{p:{...coverage,crtCheckedAt:100,disputedDays:[disputedDate]}}};
  const result=applyParticipantPackets([known],[{symbol:'FPT',unit:'VND',fetchedAt:200,coverage:{p:coverage},
    invalidDays:{p:[date]},rows:[row({date:disputedDate,pSource:source(200)})]}],prior);
  assert.equal(result[0].p,null);
  assert.equal(result[1].p,100);
  assert.equal(result[1].pSource?.source,'CRQuant');
});

test('server retry instructions pause bulk calls using the later credible deadline',()=>{
  const now=Date.parse('2026-12-04T15:12:00Z');
  assert.equal(participantRetryAt('30',429,now+5_000,now),now+30_000);
  assert.equal(participantRetryAt(new Date(now+20_000).toUTCString(),200,now+25_000,now),now+25_000);
  assert.equal(participantRetryAt(null,200,now+3_000,now),now+3_000);
  assert.equal(participantRetryAt('',429,null,now),now+60_000);
  assert.equal(participantRetryAt('not a date',502,null,now),undefined);
});

test('bulk cache only reuses a recent check of both actors for the exact selected session',()=>{
  const checkedAt=1_796_398_200_000;
  const full:ParticipantSideCoverage={source:'CRQuant',status:'complete',requested:60,rows:60,from:'2026-09-11',to:date,
    fetchedAt:checkedAt,pages:1,reportedTotal:60,exhausted:false};
  const coverage={checkedAt,checkedThrough:date,f:full,p:{...full,crtCheckedAt:checkedAt}};
  assert.equal(participantRecentlyChecked(coverage,date,checkedAt+59*60_000),true);
  assert.equal(participantRecentlyChecked(coverage,date,checkedAt+60*60_000),false);
  assert.equal(participantRecentlyChecked({...coverage,p:{...coverage.p,status:'partial'}},date,checkedAt+30*60_000),false);
  assert.equal(participantRecentlyChecked({...coverage,p:{...coverage.p,fetchedAt:null}},date,checkedAt+1),false);
  assert.equal(participantRecentlyChecked({...coverage,p:full},date,checkedAt+1),false);
  assert.equal(participantRecentlyChecked(coverage,'2026-12-03',checkedAt+1),false);
});

test('bulk skips cached tickers, spaces starts, and keeps a partial packet before stopping on throttling',async()=>{
  let now=1_000;
  const requests:{symbol:string;at:number}[]=[],packets:string[]=[],progress:number[]=[];
  const result=await syncParticipantCodes(['MWG','FPT','NVB','ELC'],{
    signal:new AbortController().signal,clock:()=>now,delay:async ms=>{now+=ms;},
    cached:symbol=>symbol==='MWG',
    request:async symbol=>{
      requests.push({symbol,at:now});now+=500;
      return {symbol,unit:'VND',fetchedAt:now,rows:[row({symbol})],...(symbol==='NVB'&&{retryAt:now+60_000})};
    },
    onPacket:packet=>{packets.push(packet.symbol);},
    onProgress:snapshot=>{progress.push(snapshot.cached);},
    onError:()=>assert.fail('Unexpected request error'),
  });
  assert.deepEqual(requests,[{symbol:'FPT',at:1_000},{symbol:'NVB',at:3_200}]);
  assert.deepEqual(packets,['FPT','NVB']);
  assert.deepEqual(progress,[1,1]);
  assert.deepEqual(result,{done:2,retryAt:63_700});
});

test('cancelling a paced request never dispatches the next symbol',async()=>{
  let calls=0;
  const controller=new AbortController();
  const result=await syncParticipantCodes(['MWG','TCB'],{
    signal:controller.signal,clock:()=>1_000,delay:async()=>controller.abort(),cached:()=>false,
    request:async symbol=>{calls++;return {symbol,unit:'VND',fetchedAt:1_000,rows:[]};},
    onPacket:()=>{},onError:()=>{},onProgress:()=>{},
  });
  assert.deepEqual(result,{done:1});
  assert.equal(calls,1);
});
