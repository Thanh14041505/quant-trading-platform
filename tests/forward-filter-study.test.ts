import test from 'node:test';
import assert from 'node:assert/strict';
import {filterStudy,freezeFilters} from '../src/signal-events/filter-study';

test('đóng góp từng bộ lọc giữ hai bộ còn lại và bỏ mẫu thiếu thời điểm',()=>{
 const full={foreign:true,volume:true,sector:true};
 const result=filterStudy([
  {facts:full,net:4},{facts:{...full,foreign:false},net:2},{facts:{...full,volume:false,sector:false},net:-1},
  {facts:freezeFilters({foreign:{net:42,availableForResearch:false},rvol:2,sector:{flow:1,inflow:true}}),net:40},
 ]);
 assert.equal(result.missing,1);
 assert.equal(result.baseline,4);
 assert.deepEqual(result.rows.map(row=>[row.key,row.offCount,row.delta]),[['foreign',2,1],['volume',1,0],['sector',1,0]]);
});
