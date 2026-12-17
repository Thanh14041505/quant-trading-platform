import test from 'node:test';
import assert from 'node:assert/strict';
import {sectorGrade,sectorScore} from '../src/recommend/sector-grade';
test('SECTOR-1 · phân hạng theo góc phần tư, dòng tiền, thị phần và độ phủ',()=>{
 for(const quadrant of ['LEADING','IMPROVING','WEAKENING','LAGGING'])for(const inflow of [true,false])for(const changePp of [-1,0,1]){
  const s={quadrant,inflow,changePp,flow:inflow?.1:-.1,n:3,coverage:70};
  const expected=quadrant==='IMPROVING'?'B':quadrant==='LEADING'?(!inflow?'B':changePp>0?'A':'C'):!inflow||changePp<0?'D':'C';
  assert.equal(sectorGrade(s),expected);
  assert.equal(sectorGrade({...s,coverage:69}),'C');
  assert.equal(sectorGrade({...s,changePp:null}),'C');
 }
 assert.equal(sectorScore(50,'A')-sectorScore(50,'D'),15);
 assert.equal(sectorScore(50,'C'),50);
});
