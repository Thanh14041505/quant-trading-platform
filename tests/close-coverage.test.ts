import test from 'node:test';
import assert from 'node:assert/strict';
import {closeCoverage} from '../src/overview/close-coverage';
import type {Feed} from '../src/model';

test('dải độ mới phân biệt lệch ngày, số 0 tổ chức và lịch đã kiểm tra không có sự kiện',()=>{
  const day='2025-12-24',stamp='2025-12-25';
  const rows=closeCoverage({
    scope:['FPT','HPG'],day,stamp,
    feeds:{FPT:{sessionDate:day} as Feed,HPG:{sessionDate:'2025-12-23'} as Feed},
    companies:{
      FPT:{quote:{date:day},fiscalDate:'2026-09-30',ratios:{pe:{date:day}}},
      HPG:{quote:{date:day},partial:true,fiscalDate:'2026-09-30',ratios:{pe:{date:day}}},
    },
    packets:{FPT:{asOf:stamp,rows:[],stamp:Date.parse(stamp+'T09:00:00+07:00')}},
    rows:[{symbol:'FPT',date:day,f:0,p:null},{symbol:'HPG',date:'2025-12-23',f:100,p:200}],
  });
  assert.deepEqual(rows.map(row=>[row.source,row.date,row.complete,row.missing]),[
    ['prices',day,1,['HPG']],['fundamental',day,1,['HPG']],['dividends',stamp,1,['HPG']],
    ['foreign',day,1,['HPG']],['proprietary','2025-12-23',0,['FPT','HPG']],
  ]);
});

import {hasDividendCalendar} from '../src/overview/close-coverage';
test('Mở app hôm sau vẫn thấy lịch phiên trước, không nhận gói trước phiên hoặc chưa tải',()=>{
 const day='2025-12-29',stamp='2025-12-30';
 const calendar=(asOf:string)=>({asOf,stamp:Date.parse(asOf+'T08:00:00+07:00'),rows:[]});
 assert.ok(hasDividendCalendar(calendar(day),day,stamp));
 assert.ok(hasDividendCalendar(calendar(stamp),day,stamp));
 assert.ok(!hasDividendCalendar(calendar('2025-12-28'),day,stamp));
 assert.ok(!hasDividendCalendar({...calendar(day),stamp:Date.now()+60000},day,stamp));
});
