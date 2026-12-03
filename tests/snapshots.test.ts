import test from 'node:test';
import assert from 'node:assert/strict';
import {createSnapshotRepository,snapshotOf,validateSnapshot} from '../src/snapshots';
import type {SnapshotAdapter} from '../src/snapshots';
import type {Feed} from '../src/model';
function feeds(price=10000):Record<string,Feed>{const time=Date.parse('2026-10-23T07:00:00+07:00')/1000,make=(close:number)=>({source:'VNDirect',sessionDate:'2026-10-23',fetchedAt:1792713600000,cached:false,candles:Array.from({length:60},(_,i)=>({time:time-(59-i)*86400,open:close,close,high:close+10,low:close-10,volume:1e6}))});return {FPT:make(price),VNINDEX:make(1700)};}
function store(){const records=new Map<string,any>();let fail=false,writes=0;const adapter:SnapshotAdapter={async read(key){return structuredClone(records.get(key));},async batch(entries,remove,all,expected){if(fail)throw Error('Quota exceeded');writes++;const chosen=records.get('latest-live')?.revision!==expected?all||entries:entries;for(const k of remove)records.delete(k);for(const [k,v] of chosen)records.set(k,structuredClone(v));}};return {records,adapter,setFailure:(v:boolean)=>fail=v,writes:()=>writes};}
test('snapshot restores after repository restart without localStorage, TTL refresh or source timestamp changes',async()=>{
 const s=store(),repo=createSnapshotRepository(s.adapter),input=snapshotOf(feeds(),{scope:['FPT'],bars:3000});await repo.save(input);const restored=await createSnapshotRepository(s.adapter).restore();assert.deepEqual(restored,input);assert.equal(restored!.feeds.FPT.fetchedAt,input.feeds.FPT.fetchedAt);assert.equal(restored!.feeds.FPT.sessionDate,'2026-10-23');
});
test('checkpoint retains partial scope/errors and next commit can complete it atomically',async()=>{
 const s=store(),repo=createSnapshotRepository(s.adapter),a=feeds(),first=snapshotOf(a,{scope:['FPT','HPG'],errors:{HPG:'timeout'},partial:true});await repo.save(first);assert.equal((await createSnapshotRepository(s.adapter).restore())!.meta.partial,true);
 const done=snapshotOf({...a,HPG:structuredClone(a.FPT)},{scope:['FPT','HPG'],partial:false});await repo.save(done);const saved=await createSnapshotRepository(s.adapter).restore();assert.equal(saved!.meta.partial,false);assert.ok(saved!.feeds.HPG);assert.equal(s.writes(),2);
});
test('failed durable write rejects and leaves last successful snapshot intact',async()=>{
 const s=store(),repo=createSnapshotRepository(s.adapter),old=snapshotOf(feeds());await repo.save(old);s.setFailure(true);await assert.rejects(repo.save(snapshotOf(feeds(12000))),/Quota/);assert.deepEqual(await createSnapshotRepository(s.adapter).restore(),old);s.setFailure(false);await repo.save(snapshotOf(feeds(13000)));assert.equal((await createSnapshotRepository(s.adapter).restore())!.feeds.FPT.candles[0].close,13000);
});
test('pending writes coalesce and final acknowledgement includes the latest checkpoint',async()=>{
 const s=store();let release!:()=>void;const gate=new Promise<void>(r=>release=r),base=s.adapter.batch;let first=true;s.adapter.batch=async(...args)=>{if(first){first=false;await gate;}await base(...args);};
 const repo=createSnapshotRepository(s.adapter),p=repo.save(snapshotOf(feeds(10000)));const p2=repo.save(snapshotOf(feeds(11000)));const p3=repo.save(snapshotOf(feeds(12000)));release();await Promise.all([p,p2,p3]);assert.equal(s.writes(),2);assert.equal((await repo.restore())!.feeds.FPT.candles[0].close,12000);
});
test('two tabs saving older in-memory feeds do not silently mix them with the other tabs records',async()=>{
 const s=store(),a=createSnapshotRepository(s.adapter),old=snapshotOf(feeds());await a.save(old);const b=createSnapshotRepository(s.adapter),loaded=(await b.restore())!;await a.save(snapshotOf(feeds(12000)));await b.save(snapshotOf({...loaded.feeds,HPG:structuredClone(loaded.feeds.FPT)},{scope:['FPT','HPG']}));const result=await createSnapshotRepository(s.adapter).restore();assert.equal(result!.feeds.FPT.candles[0].close,10000);assert.equal(result!.feeds.HPG.candles[0].close,10000);
});
test('JSON backup roundtrip validates; corrupted, demo or incomplete snapshots are rejected',()=>{
 const original=snapshotOf(feeds()),copy=JSON.parse(JSON.stringify(original));assert.deepEqual(validateSnapshot(copy),original);
 for(const mutate of [(s:any)=>delete s.feeds.FPT,(s:any)=>s.feeds.FPT.source='DEMO',(s:any)=>s.feeds.FPT.candles[0].close=-1,(s:any)=>s.meta.scope=['VNINDEX'],(s:any)=>s.meta.errors={FPT:{bad:true}},(s:any)=>s.feeds.FPT.sessionDate='2026-10-01']){const x=structuredClone(original);mutate(x);assert.throws(()=>validateSnapshot(x));}
});

test('a snapshot cannot claim prices from a session after the local fetch day',()=>{
 const original=snapshotOf(feeds());
 original.feeds.FPT.fetchedAt=Date.parse('2026-10-22T16:59:00Z');
 assert.throws(()=>validateSnapshot(original),/Phiên giá sau ngày lấy snapshot: FPT/);
 original.feeds.FPT.fetchedAt=Date.parse('2026-10-22T17:01:00Z');
 assert.doesNotThrow(()=>validateSnapshot(original));
});
