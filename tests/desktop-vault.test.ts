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

import {closingRevision} from '../src/overview/vault.mjs';
test('Chốt theo revision mới sau bổ sung nhưng không ghép ảnh với rổ hoặc giá khác',()=>{
 const original={...run,snapshot:{...run.snapshot,runId:run.id,sourceVersions:{prices:'p1',participants:'v1'}}};
 const latest={id:'b',snapshot:{...original.snapshot,runId:'b',sourceVersions:{prices:'p1',participants:'v2'}}};
 assert.equal(closingRevision(original,latest),latest);
 assert.throws(()=>closingRevision(original,{...latest,snapshot:{...latest.snapshot,universeId:'new'}}));
 latest.snapshot.sourceVersions.prices='p2';
 assert.throws(()=>closingRevision(original,latest));
});

import {verifiedQuotes} from '../src/overview/vault.mjs';
test('Báo rõ giá dự phòng, không trộn chuỗi chưa xác minh vào ma trận cuối ngày',()=>{
 const quotes=['ACB','ALC','FPT'].map(symbol=>({symbol}));
 const out=verifiedQuotes(quotes,{ACB:{priceBasis:'ADJUSTED_OHLC'},ALC:{priceBasis:'UNVERIFIED'}});
 assert.deepEqual(out.included,[quotes[0]]);
 assert.deepEqual(out.unverified,['ALC','FPT']);
});
