import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {scanSnapshot} from '../src/decision/snapshot';
import {buildDecisionRun} from '../src/decision/record';
import {dailyView} from '../src/decision/daily-view';
const snapshot=scanSnapshot({},['AAA','BBB'],defaults,'live',Date.UTC(2026,10,11));
const run=buildDecisionRun(snapshot,[],new Map(),defaults,new Map(),{AAA:'Mất kết nối'});
test('Thiếu phiếu cuối không được dùng lại vùng thô, giữ mã lỗi và phát hiện trùng',()=>{
 const [a,b]=run.records;
 const wait={...a,group:'PRICE' as const,finalStatus:'WAIT' as const,rawTicket:{low:9,high:11} as any};
 const result=dailyView({...run,records:[wait,b]});
 assert.equal(result.pending[0].zone,null);
 assert.equal(result.data[0].symbol,'BBB');
 assert.equal(dailyView({...run,records:[a,a]}).data.length,2);
 assert.equal(dailyView({...run,records:[{...wait,runId:'khác'}]}).pending.length,0);
});

import {dailyHorizons} from '../src/decision/daily-view';
test('Hồ sơ con sai revision bị cách ly, chia lô mã cần tải không trùng',()=>{
 const records=Array.from({length:52},(_,i)=>({symbol:'M'+i,horizon:'HOLD_TECHNICAL',status:'WATCH'}));
 const h={parentRevision:run.id,records} as any;
 const missing=records.slice(1).map(x=>x.symbol);
 assert.equal(dailyHorizons('khác',h,missing),null);
 const view=dailyHorizons(run.id,h,missing)!;
 assert.deepEqual(view.batches.map(x=>x.length),[50,1]);
 assert.equal(view.technical.length,52);
 assert.deepEqual(view.batches.flat(),missing);
});

import {noTicketSummary} from '../src/decision/daily-view';
test('Phân biệt thiếu nguồn, khóa thị trường và chờ thiết lập, không suy ra hết room',()=>{
 const row={...run.records[0],group:'POLICY' as const,finalStatus:'BLOCKED' as const};
 const gate={scope:'FINAL',severity:'BLOCKER',result:'FAIL',ruleId:'MARKET_FREEZE'} as const;
 const view=(scope:string)=>dailyView({...run,records:[{...row,gates:[{...gate,scope} as any]}]});
 assert.match(noTicketSummary(view('FINAL')),/1 mã thiếu dữ liệu. 1 mã bị chặn bởi thị trường/);
 assert.match(noTicketSummary(view('FULL_BUY')),/1 mã chưa có thiết lập/);
 assert.doesNotMatch(noTicketSummary(view('FULL_BUY')),/bị chặn bởi thị trường|hết vốn/);
});
