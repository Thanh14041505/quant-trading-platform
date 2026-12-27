import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {currentRun,dataStamp,type SavedRun} from '../src/overview/family-store';
import type {Quote} from '../src/overview/market';

test('đổi rổ cùng kích thước, sửa nến cũ, ngành, cấu hình hoặc chế độ đều cần chạy lại',()=>{
  const bars=[1,2].map(time=>({time,open:1,high:2,low:1,close:2,volume:10}));
  const q={symbol:'FPT',industry:'CNTT',sessions:bars} as Quote;
  const stamp=dataStamp(bars,[q],defaults,false);
  const saved={stamp} as SavedRun;
  const revised=[{...bars[0],volume:11},bars[1]];
  assert.equal(currentRun(saved,dataStamp(bars,[{...q}],defaults,false)),saved);
  for(const next of [
    dataStamp(bars,[{...q,symbol:'HPG'}],defaults,false),
    dataStamp(bars,[{...q,industry:null}],defaults,false),
    dataStamp(bars,[{...q,sessions:revised}],defaults,false),
    dataStamp(revised,[q],defaults,false),
    dataStamp(bars,[q],{...defaults,minVol:1},false),
    dataStamp(bars,[q],defaults,true),'2026-12-25|2|2|1',
  ]) assert.equal(currentRun(saved,next),null);
});
