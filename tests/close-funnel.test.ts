import test from 'node:test';
import assert from 'node:assert/strict';
import type {DecisionRecord} from '../src/decision/record';
import {closeFunnel} from '../src/decision/close-funnel';

test('phễu gán đúng bước dừng đầu tiên và mỗi mã chỉ đếm một lần',()=>{
 const row=(symbol:string,finalStatus:string,setup:boolean,...gates:string[])=>({
  symbol,finalStatus,setup,diagnosticGates:gates.map(id=>({id,detail:id})),
 } as DecisionRecord);
 const rows=closeFunnel([row('FPT','READY',true,'focus'),row('AAA','UNKNOWN',false),
  row('BBB','WAIT',true,'liquidity','veto'),row('CCC','WAIT',true,'policy'),
  row('DDD','WAIT',false),row('EEE','WAIT',true,'price')]);
 assert.deepEqual(rows.map(r=>r.passed),[5,4,3,2,1]);
 assert.deepEqual(rows.map(r=>r.stopped.map(s=>s.symbol)),[['AAA'],['BBB'],['CCC'],['DDD'],['EEE']]);
});
