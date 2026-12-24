import test from 'node:test';
import assert from 'node:assert/strict';
import {validateExitPlan} from '../src/exit-engine';
import {scannerExitPlan} from '../src/scanner-exit';

test('lối thoát kiểu Scanner hợp lệ với engine backtest',()=>{
 const p=scannerExitPlan();
 assert.doesNotThrow(()=>validateExitPlan(p));
 assert.equal(p.partialPct,50);
});
