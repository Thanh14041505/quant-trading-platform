import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {prepareFrame} from '../src/research';
import {supplyTest,confirmSupplyTest} from '../src/strategy-lab/vsa-test';
import type {Candle} from '../src/quant/types';

const history=Array.from({length:250},(_,i)=>({open:104,high:110,low:100,close:105,volume:1000,time:1600000000+i*86400}));
const candle=(n:number,open:number,high:number,low:number,close:number,volume:number):Candle=>
 ({time:history.at(-1)!.time+n*86400,open,high,low,close,volume});
const probe=candle(1,103,105,99,104,700),up=candle(2,104,110,102,109,1400);
const pack=(...rows:Candle[])=>prepareFrame([...history,...rows],'D',defaults);
test('VSA separates a supply test from the first confirmed close and freezes its levels',()=>{
 const p=pack(probe,up);
 assert.ok(supplyTest(p,250).buy);assert.ok(!confirmSupplyTest(p,250).buy);
 const trigger=confirmSupplyTest(p,251);assert.ok(trigger.buy);assert.equal(trigger.anchor,105);assert.equal(trigger.stop,99);
 assert.deepEqual(supplyTest(p,250),supplyTest(pack(probe),250));
 assert.ok(!confirmSupplyTest(prepareFrame([...history,probe,up],'W',defaults),251).buy);
});
test('VSA rejects a floor touch, a weak first breakout, zero volume and expired tests',()=>{
 assert.ok(!confirmSupplyTest(pack(probe,{...up,low:99}),251).buy);
 assert.ok(!supplyTest(pack({...probe,volume:0}),250).buy);
 const weak={...up,volume:700};assert.ok(!confirmSupplyTest(pack(probe,weak),251).buy);
 assert.ok(!confirmSupplyTest(pack(probe,weak,{...up,time:up.time+86400,close:110}),252).buy);
 const flat=candle(2,104,105,101,104,1000);
 const later=(b:Candle,n:number)=>({...b,time:probe.time+n*86400});
 assert.ok(!confirmSupplyTest(pack(probe,flat,later(flat,2),later(flat,3),later(up,4)),254).buy);
});
