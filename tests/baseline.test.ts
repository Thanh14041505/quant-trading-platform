import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,selection} from '../scripts/baseline-momentum';
import {DEFAULT_COSTS,tradingCosts} from '../src/trading-costs';
import {fillPrice} from '../src/quant/fills';

function series(step:number){
 return Array.from({length:271},(_,i)=>{
  const p=100000+i*step;
  return {time:1600000000+i*86400,volume:1e6,open:p,close:p,low:p,high:p};
 });
}
test('MOM-1 · lãi khi tăng, đi ngang chỉ mất phí, trượt giá và bước giá',()=>{
 const up=series(500),flat=series(0);
 const b2=simulate({AAA:up},flat,5e9,'B2')!;
 assert.ok(b2.net>0&&b2.fills.every(f=>f.decision<f.date));
 assert.equal(simulate({AAA:up},flat,5e9,'B3')!.trades,0);
 const {buyFeeRate,sellFeeRate,slip}=tradingCosts(DEFAULT_COSTS);
 const cost=fillPrice(100000,'BUY',slip)*(1+buyFeeRate);
 const sale=fillPrice(100000,'SELL',slip)*(1-sellFeeRate);
 assert.ok(Math.abs(simulate({AAA:flat},flat,5e9,'B2')!.net-(sale/cost-1))<.00002);
 const picks=selection({AAA:up,BBB:flat},flat,249,5e9,'B2');
 assert.deepEqual(picks,selection({AAA:up.slice(0,250),BBB:flat},flat,249,5e9,'B2'));
});
