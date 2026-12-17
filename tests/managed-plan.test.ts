import test from 'node:test';
import assert from 'node:assert/strict';
import {effectiveRR,validatedRunner,blendedRR,managedPlan} from '../src/alpha/manage';
import {breakEvenQuote,chandelierStop} from '../src/alpha/chandelier';
import {tradingCosts,DEFAULT_COSTS} from '../src/trading-costs';
import {fillPrice} from '../src/quant/fills';
import {solveEntry,limitsFor} from '../src/entry-pricing';
import {defaults} from '../src/model';

test('MANAGE-1 · mẫu nhỏ, không có lợi thế và PROBE không được nới RR',()=>{
 assert.equal(validatedRunner({n:99,p25:3}),null);
 assert.equal(validatedRunner({n:100,p25:0}),null);
 assert.equal(validatedRunner({n:100,p25:2}),2);
 assert.equal(managedPlan('PROBE','2026-12-17'),undefined);
 assert.equal(effectiveRR(1.8,1,3),1.8);
 assert.equal(effectiveRR(1.8,.4,null),1.8);
 assert.equal(effectiveRR(1.8,.4,3),.8);
 assert.equal(blendedRR(1.6,.5,2),1.8);
 const limits=limitsFor('BREAKOUT',defaults);
 const zone=(rr:number)=>solveEntry(10000,11000,9600,12000,500,{...limits,rr},defaults);
 assert.ok(zone(effectiveRR(limits.rr,.4,3)).cap>=zone(limits.rr).cap);
});
test('MANAGE-1 · stop không hạ, nến chưa chốt và hòa vốn thật sau chi phí',()=>{
 const c=Array.from({length:30},(_,i)=>({time:Date.parse('2026-05-01')/1000+86400*i,open:10000,close:10100,low:9800,high:10300,volume:1e6}));
 c[26].high=12500;c[26].close=12200;c[29].high=18000;
 const read=(i:number,h=10)=>chandelierStop(c,23,9300,22,3,(c[i].time+h*3600)*1000)!.stop;
 assert.ok(read(27)>=read(26)&&read(28)>=read(27));
 assert.equal(read(29,8),read(28));
 const cost=10100,{sellFeeRate,slip}=tradingCosts(DEFAULT_COSTS);
 const q=breakEvenQuote(cost,DEFAULT_COSTS,'HOSE');
 assert.ok(fillPrice(q,'SELL',slip)*(1-sellFeeRate)>=cost);
 assert.ok(fillPrice(q-50,'SELL',slip)*(1-sellFeeRate)<cost);
 assert.ok(chandelierStop(c,23,9300,22,8,(c[27].time+36000)*1000,{cost,settings:DEFAULT_COSTS,board:'HOSE'})!.stop>=q);
});
