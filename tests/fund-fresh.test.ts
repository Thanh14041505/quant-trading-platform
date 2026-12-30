import test from 'node:test';
import assert from 'node:assert/strict';
import {isFundFresh} from '../src/hold/fresh.mjs';

test('cơ bản trễ tối đa 2 phiên, tính qua cuối tuần, không nhận ngày tương lai',()=>{
  assert.ok(isFundFresh('2026-12-30','2026-12-30'));
  assert.ok(isFundFresh('2026-12-29','2026-12-30'));
  assert.ok(isFundFresh('2026-12-24','2026-12-28'));
  assert.ok(!isFundFresh('2026-12-25','2026-12-30'));
  assert.ok(!isFundFresh('2026-12-31','2026-12-30'));
  assert.ok(!isFundFresh(undefined,'2026-12-30'));
});

import {atRatioDate} from '../src/hold/fresh.mjs';
test('Chọn đúng ngày multiple ngành và không biến nến điều chỉnh thành giá gốc',()=>{
 const day='2026-12-29',date='2026-12-28';
 const bundle={quote:{date:day,price:10300},ratios:{pb:{date},pe:{date:day}}};
 const feed={sessionDate:day,activity:{source:'VNDirect stock_prices',rows:[{date,rawCloseVnd:10000}]}};
 assert.equal(atRatioDate(bundle,feed,day,'pb').quote.price,10000);
 assert.equal(atRatioDate(bundle,feed,day,'pe'),bundle);
 assert.equal(atRatioDate(bundle,{sessionDate:day},day,'pb'),bundle);
 assert.equal(bundle.quote.price,10300);
 assert.equal(isFundFresh('2026-02-31',day),false);
});
