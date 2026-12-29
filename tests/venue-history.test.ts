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

import {boardFor} from '../src/entry-pricing';
import {priceLimit,tickSize} from '../src/quant/fills';
import {defaults} from '../src/model';
test('Sàn lưu HNX không kéo dài qua phiên chuyển giao',()=>{
 const settings={...defaults,boardOverrides:'CEO,HNX; MML,UPCOM'};
 const board=boardFor(settings,'CEO','2026-12-28');
 assert.equal(board,'HOSE');
 assert.equal(boardFor(settings,'CEO','2026-12-23'),'HNX');
 assert.equal(boardFor(settings,'MML','2026-12-28'),'UPCOM');
 assert.equal(boardFor({...defaults,autoBoards:{CEO:'HNX'}},'CEO','2026-12-28'),'HOSE');
 assert.equal(boardFor(settings,'CEO'),'HNX');
 assert.deepEqual([9990,10000,49950,50000].map(v=>tickSize(v,board)),[10,50,50,100]);
 assert.equal(priceLimit({close:21400},20000,board),'CEILING');
 assert.equal(priceLimit({close:18600},20000,board),'FLOOR');
});

import {dailyCoverage} from '../src/overview/daily-report';
test('Tổng quan xếp mã theo phiên dù nguồn vẫn ghi HNX, giữ nguyên UPCOM và mã ngoài QĐ 122',()=>{
 const boards={CEO:'HNX',MML:'UPCOM',AAA:'HNX'};
 const counts=(day:string)=>Object.fromEntries(dailyCoverage(Object.keys(boards),{},day,new Set(),boards)
   .boards.map(row=>[row.board,row.requested]));
 assert.deepEqual(counts('2026-12-23'),{HNX:2,UPCOM:1});
 assert.deepEqual(counts('2026-12-28'),{HOSE:1,HNX:1,UPCOM:1});
 assert.equal(boards.CEO,'HNX');
});
