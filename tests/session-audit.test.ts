import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionAudit,turnover} from '../src/decision/session-audit';
import {topBuyers} from '../src/decision/flow-conclusion';
import {scanSnapshot} from '../src/decision/snapshot';
import {defaults} from '../src/model';
test('Tạm ngừng khác thiếu giá và xung đột sàn',()=>{
 const check=(d:string)=>{
  const f={VNINDEX:{sessionDate:d}} as any;
  const s=scanSnapshot(f,['CEO','FPT'],defaults,'live',Date.parse(d+'T10:00Z'));
  return sessionAudit(s,f,{...defaults,boardOverrides:'CEO,HNX'}).rows.map(x=>x.price.state);
 };
 assert.deepEqual(check('2026-12-24'),['NA','MISSING']);
 assert.deepEqual(check('2026-12-28'),['CONFLICT','MISSING']);
});
test('Dòng tiền đúng kỳ, không bù ngày thiếu hoặc giá trị thỏa thuận',()=>{
 const calendar=Array.from({length:20},(_,i)=>'2026-10-'+String(i+1).padStart(2,'0'));
 const clock=Date.parse('2026-10-20T10:00Z');
 const rows=calendar.map(date=>({symbol:'AAA',date,f:1,p:2}));
 const w={calendar,clock,scope:['AAA'],asOf:calendar[19]};
 assert.equal(topBuyers(rows,w,new Map(),10).buyers[0].total,30);
 assert.equal(topBuyers(rows.slice(1),w,new Map(),20).all[0].total,null);
 const f={activity:{source:'VNDirect stock_prices',fetchedAt:clock,rows:calendar.map(date=>({date,matchedValue:9,putThroughValue:1}))}} as any;
 assert.equal(turnover(f,calendar,clock)?.ratio,10);
 assert.equal(turnover(f,calendar,clock-1),null);
});
