import test from 'node:test';
import assert from 'node:assert/strict';
import {scannerRegime} from '../src/validation/scanner-regime';
import type {StudyReport} from '../src/validation/study';

test('hiệu quả setup chỉ dùng lệnh đã có kết quả tại ngày khóa',()=>{
 const entry=(session:string,knownOn:string,netPct:number)=>({horizon:5,ticket:{
  session,playbook:'BREAKOUT',source:'SCANNER',regime:'BULL',
 },result:{state:'CLOSED',netPct,knownOn}} as StudyReport['tickets'][number]);
 const rows=[entry('2026-06-20','2026-07-01',2),entry('2026-12-02','2026-12-10',-2),
  entry('2026-12-22','2027-01-02',800),entry('2026-09-25','2026-10-12',800)];
 const [row]=scannerRegime(rows,5,'2026-12-25');
 assert.equal(row.historical,2);
 assert.equal(row.recent,-2);
 assert.equal(row.gap,-4);
 assert.equal(row.warning,false);
});
