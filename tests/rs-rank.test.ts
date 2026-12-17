import test from 'node:test';
import assert from 'node:assert/strict';
import {rsRating,rsLineState} from '../src/alpha/rs-rank';
import {weightsOk,TPLUS_RANK,HOLD_RANK} from '../src/recommend/config';
test('RS-1 · bất biến thứ tự, đồng hạng, thiếu kỳ và leader giảm ít nhất',()=>{
 const rows=Array.from({length:30},(_,i)=>({symbol:String(i),rs20:-30+i,rs60:null,rs120:-30+i}));
 assert.ok(weightsOk(TPLUS_RANK)&&weightsOk(HOLD_RANK));
 assert.equal(rsRating(rows.slice(1)).get('1')?.rating,null);
 const result=rsRating(rows);
 assert.equal(result.get('29')?.rating,99);
 assert.deepEqual(result,rsRating([...rows].reverse()));
 assert.equal(rsRating(rows.map(x=>({...x,rs20:1}))).get('0')?.p20,50);
 const c=rows.concat(rows).map((_,i)=>({time:1e9+i*86400,close:100,high:100,low:100,open:100,volume:1}));
 const bm=c.map((b,i)=>({...b,close:100-i}));
 assert.equal(rsLineState(c,bm)?.leadsPrice,true);
 assert.equal(rsLineState(c,bm.slice(1)),null);
});
