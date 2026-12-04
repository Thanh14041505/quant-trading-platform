import assert from 'node:assert/strict';
import test from 'node:test';
import {applyParticipantPackets,mergeParticipantRows,readParticipantStore,type ParticipantRow} from '../src/institutional/client';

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
