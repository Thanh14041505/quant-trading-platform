import test from 'node:test';
import assert from 'node:assert/strict';
import {runSymbol,buildReport} from '../src/overview/families-core';
import {regimeSeries} from '../src/overview/regime-lab';
import {poolSize} from '../src/overview/families-run';

const bars=(seed:number)=>{let x=100;return Array.from({length:320},(_,i)=>{const o=x;seed=(seed*16807)%2147483647;x=Math.max(20,x*(1+(seed/2147483647-.49)*.04));return {time:(20000+i)*86400,open:o,high:Math.max(o,x)*1.01,low:Math.min(o,x)*.99,close:x,volume:1000+seed%3000};});};
test('luồng nào xong trước cũng ra cùng kết quả',()=>{
  const index=bars(3),quotes=['AAA','BBB','CCC'].map((symbol,i)=>({symbol,industry:'x',sessions:bars(11+i)})) as any;
  const regimes=regimeSeries(index,quotes),settings={capital:1e8,risk:1,maxPosition:20,buyFee:.15,sellFee:.15,sellTax:.1,slippage:.1,liquidity:0,minPrice:0} as any;
  const results=quotes.map((q:any,i:number)=>runSymbol(i,q,index,regimes,settings));
  assert.ok(results.every((r:any)=>!r.failed));
  assert.deepEqual(buildReport(index,regimes,[...results].reverse()),buildReport(index,regimes,results));
  assert.equal(poolSize(8,354),6);assert.equal(poolSize(undefined,354),1);assert.equal(poolSize(8,0),1);
});
