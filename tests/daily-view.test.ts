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
