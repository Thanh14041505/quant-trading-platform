import test from 'node:test';
import assert from 'node:assert/strict';
import {ftseNotice,netCashYield} from '../src/overview/events';
test('Chỉ đánh dấu phiên hiệu lực, không suy ra ngày giao dịch của quỹ',()=>{
 for(const d of ['2027-03-22','2027-06-21','2027-09-20'])assert.match(ftseNotice(d)!,/FTSE/);
 assert.equal(ftseNotice('2027-03-23'),null);
 assert.equal(netCashYield(8),7.6);
 assert.equal(netCashYield(0),0);
 for(const x of [NaN,null,Infinity])assert.equal(netCashYield(x),null);
});
