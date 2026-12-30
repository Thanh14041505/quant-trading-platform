import {test} from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,diagnostics} from '../src/overview/vault.mjs';
import {defaults} from '../src/model';
const day='2026-12-30',cutoffICT=day+'T15:00:00+07:00',observedAt=Date.parse(cutoffICT);
const run={id:'a',snapshot:{mode:'live',asOf:day,scope:['ACB'],observedAt,cutoffICT}};
const feeds={VNINDEX:{sessionDate:day,fetchedAt:observedAt}};
test('Kho phiên chỉ lưu sau chốt cùng ngày, ẩn báo cáo chưa tới ngày công bố',()=>{
 const save=(t:number,mode='live')=>snapshot({...run,snapshot:{...run.snapshot,mode}},{ACB:{fiscalDetails:{date:day,values:{roe:.1}}}},{},feeds,{},defaults,t);
 assert.equal(save(observedAt-1),null);
 assert.equal(save(observedAt+86400000),null);
 assert.equal(save(observedAt,'demo'),null);
 const row=save(observedAt)?.rows[0];
 assert.equal(row?.published,null);
 assert.equal(row?.price,null);
 assert.equal(row?.ratios.pe,null);
});
test('Lệch giá được tách khỏi trường trống',()=>{
 const [row]=diagnostics(['ACB'],[{field:'PB',missing:[{symbol:'ACB',reason:'Lệch giá gốc'}]}],{ACB:feeds.VNINDEX},day);
 assert.equal(row.status,'Đối chiếu nguồn');
 assert.equal(row.ready,0);
});
