import {fieldHealth} from '../src/overview/field-health.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('có giá trị không đồng nghĩa đã được công bố, số 0 vẫn là dữ liệu',()=>{
 const rows=fieldHealth(['A','B'],'2026-12-29',{
   A:{fiscalDetails:{date:'2026-12-01',values:{roe:1}}},
   B:{fiscalDetails:{date:'2026-09-30',values:{roe4:0,eps:4},conflicts:['eps']}}
 },{},{});
 const roe=rows.find(r=>r.field==='ROE');
 assert.equal(roe?.raw,2);assert.equal(roe?.ready,1);
 assert.equal(rows.find(r=>r.field==='EPS')?.ready,0);
});
