import test from 'node:test';
import assert from 'node:assert/strict';
import {horizonResult,regimeStats,regimeTable,triggered,type RegimeSignal} from '../src/validation/regime';
import type {Analysis} from '../src/model';

function row(index:number,symbol:string,net:number,market='BULL'):RegimeSignal{
 return {symbol,index,date:String(index),market,segment:'test',ids:['D/MA_FAST','SCANNER'],
  results:{5:{state:'COMPLETE',net,benchmark:1,mae:-3,mfe:8,stress:net-.5}}};
}
test('use signal regime, equal weight nonoverlapping baskets and no substitutions on incomplete dates',()=>{
 const bad=row(85,'CCC',0);bad.results[5]={state:'MISSING'};
 const input=[row(80,'AAA',3),row(80,'BBB',1),row(82,'CCC',-2),bad,row(85,'DDD',4),row(86,'AAA',5),
  row(87,'AAA',-10,'BEAR'),{...row(60,'AAA',100),segment:'validation' as const}];
 const [r]=regimeTable(input,'test',5,'BULL');
 assert.deepEqual([r.total,r.n,r.missing,r.periods,r.basketNet],[6,5,1,2,3.5]);
 assert.equal(r.net,2.2);assert.equal(r.excess,1.2);assert.equal(r.thin,true);
 assert.equal(regimeTable(input,'test',5,'BEAR')[0].net,-10);
 assert.equal(regimeStats([],5).win,null);
});
test('censoring precedes price lookup and provisional or stale triggers are ignored',()=>{
 const fail=():never=>{throw Error('future read')};
 assert.deepEqual(horizonResult(55,100,5,fail),{state:'BOUNDARY'});
 assert.deepEqual(horizonResult(95,100,5,fail),{state:'PENDING'});
 const r={trigger:true,knownAt:'2026-11-19',provisional:false};
 const a={row:{status:'OK'},feed:{sessionDate:'2026-11-19',candles:[{volume:100}]},
  smartSnapshot:{reads:{D:{MA_FAST:r}}}} as unknown as Analysis;
 assert.deepEqual(triggered(a),['D/MA_FAST']);
 r.provisional=true;assert.deepEqual(triggered(a),[]);
 r.provisional=false;r.knownAt='2026-11-18';assert.deepEqual(triggered(a),[]);
});
