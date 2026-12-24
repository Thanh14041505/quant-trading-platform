import test from 'node:test';
import assert from 'node:assert/strict';
import {stretchOf} from '../src/decision/market-unlock';

const bar=(close:number)=>({close,high:close+1,low:close-1});
test('đi ngang thì không nóng, tăng dựng đứng thì nóng',()=>{
 assert.equal(stretchOf(Array.from({length:30},()=>bar(100))).hot,false);
 const run=[...Array.from({length:25},()=>bar(100)),...[104,108,112,116,120].map(bar)];
 const r=stretchOf(run);
 assert.ok(r.hot&&r.stretch>10);
});
