import test from 'node:test';
import assert from 'node:assert/strict';
import {sizingHint} from '../src/overview/sizing-hint';
import type {DecisionRecord} from '../src/decision/record';

test('tỷ trọng đi theo mức thị trường, trần mô hình và cỡ vé cuối',()=>{
 const row={finalStatus:'READY',finalTicket:{shares:1000,riskMultiplier:1,pricing:{zone:{low:19000,high:20000},
  atCap:{buy:20000,risk:1500}}}} as DecisionRecord;
 const settings={capital:300e6,risk:2,maxPosition:20};
 assert.equal(sizingHint(row,settings,50)?.shares,700);
 assert.equal(sizingHint(row,settings,0)?.shares,0);
 assert.equal(sizingHint({...row,finalStatus:'WAIT'},settings,100),null);
 assert.equal(sizingHint(row,settings,null),null);
});
