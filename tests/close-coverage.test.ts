import test from 'node:test';
import assert from 'node:assert/strict';
import {closeCoverage} from '../src/overview/close-coverage';
import type {Feed} from '../src/model';

test('dải độ mới phân biệt lệch ngày, số 0 tổ chức và lịch đã kiểm tra không có sự kiện',()=>{
  const day='2026-12-24',stamp='2026-12-25';
  const rows=closeCoverage({
    scope:['FPT','HPG'],day,stamp,
    feeds:{FPT:{sessionDate:day} as Feed,HPG:{sessionDate:'2026-12-23'} as Feed},
    companies:{
      FPT:{quote:{date:day},fiscalDate:'2026-09-30',ratios:{pe:{date:day}}},
      HPG:{quote:{date:day},partial:true,fiscalDate:'2026-09-30',ratios:{pe:{date:day}}},
    },
    packets:{FPT:{asOf:stamp,rows:[],stamp:1}},
    rows:[{symbol:'FPT',date:day,f:0,p:null},{symbol:'HPG',date:'2026-12-23',f:100,p:200}],
  });
  assert.deepEqual(rows.map(row=>[row.source,row.date,row.complete,row.missing]),[
    ['prices',day,1,['HPG']],['fundamental',day,1,['HPG']],['dividends',stamp,1,['HPG']],
    ['foreign',day,1,['HPG']],['proprietary','2026-12-23',0,['FPT','HPG']],
  ]);
});
