import test from 'node:test';
import assert from 'node:assert/strict';
import {topBuyers} from '../src/decision/flow-conclusion';

test('dữ liệu tải sau mốc 16h vẫn được tính khi hiển thị',()=>{
  const calendar=['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25'];
  const late=Date.parse('2026-12-26T09:00:00+07:00'),source={source:'x',fetchedAt:late,publishedAt:null};
  const rows=calendar.map(date=>({symbol:'FPT',date,f:1,p:2,v:null,fSource:source,pSource:source}));
  const run=(clock:number)=>topBuyers(rows,{calendar,scope:['FPT'],asOf:'2026-12-25',clock},new Map());
  assert.equal(run(Date.parse('2026-12-25T16:00:00+07:00')).missing.length,1);
  assert.equal(run(late).buyers[0].total,15);
});
