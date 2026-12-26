import test from 'node:test';
import assert from 'node:assert/strict';
import {venueAt} from '../src/quant/venue-history';
import {transferred} from '../src/quant/hnx-transfer';

test('Chuyển giao chỉ áp dụng đúng mã, đúng phiên',()=>{
 assert.equal(transferred.size,299);
 assert.ok([...transferred].every(x=>/^[A-Z0-9]{3}$/.test(x)));
 const at=(d:number)=>venueAt('CEO','2026-12-'+d);
 assert.equal(at(23).board,'HNX');
 for(const d of [24,25]) assert.equal(at(d).state,'SUSPENDED');
 assert.equal(at(26).state,'CLOSED');
 assert.equal(at(28).board,'HOSE');
 assert.equal(at(28).referenceDay,'2026-12-23');
 assert.equal(at(28).roundLotOnly,true);
 assert.equal(at(29).referenceDay,null);
 assert.equal(venueAt('CEO','2026-12-28',{holiday:true}).state,'CLOSED');
 assert.equal(venueAt('CEO','2026-12-28',{exDate:true}).referenceDay,null);
 assert.equal(venueAt('MML','2026-12-28').state,'UNVERIFIED');
 assert.equal(venueAt('CEO','2026-12-28',{reported:'UPCOM'}).state,'CONFLICT');
 assert.equal(venueAt('CEO','2026-12-32').state,'UNVERIFIED');
});
