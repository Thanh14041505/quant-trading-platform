import test from 'node:test';
import assert from 'node:assert/strict';
import {demoFeeds} from '../src/model';
import {marketUnlock} from '../src/decision/market-unlock';

const demo=demoFeeds(['FPT'],400,Date.parse('2026-12-23T17:00:00+07:00')).VNINDEX;
const index=(step:number)=>({...demo,candles:demo.candles.map((b,i)=>{const c=2000+i*step;return {...b,open:c,close:c,high:c+1,low:c-1,volume:1e8};})});

test('xu hướng giảm thì liệt kê điều kiện, và điểm khớp classifyRegime',()=>{
 const u=marketUnlock(index(-2))!;
 assert.equal(u.regime,'STRONG_BEAR');
 // Điểm sàn 0 cộng điểm các điều kiện đã đạt phải bằng điểm của app.
 assert.equal(u.conditions.filter(c=>c.met).reduce((t,c)=>t+c.points,0),u.score);
});
test('xu hướng tăng thì không hiện',()=>assert.equal(marketUnlock(index(2)),null));

import {classifyRegime,regimeFactors,detectRegime,regimeHistory} from '../src/quant/regime';
import {computeFeatures,lastSnapshot} from '../src/quant/indicators';
import {stretchOf} from '../src/decision/market-unlock';
test('64 tổ hợp dấu giữ nguyên điểm và vùng đệm trên từng tiền tố',()=>{
 const bars=demo.candles.slice(-224),base=lastSnapshot(computeFeatures(bars));
 for(let i=0;i<64;i++){
  const s={...base,aboveMa20:!!(i&1),aboveMa50:!!(i&2),aboveMa200:!!(i&4),
   ma20Slope:i&8?1:-1,ma50Slope:i&16?1:-1,cmf20:i&32?1:-1};
  const expected=[20,20,30,10,10,10].reduce((n,x,j)=>n+((i>>j)&1)*x,0);
  assert.equal(classifyRegime(s).score,expected);
  assert.equal(regimeFactors(s).reduce((n,x)=>n+(x.met?x.points:0),0),expected);
 }
 assert.equal(classifyRegime({...base,cmf20:null}).regime,'UNKNOWN');
 const history=regimeHistory(bars);
 for(let i=199;i<bars.length;i++)assert.equal(history[i],detectRegime(bars.slice(0,i+1)).regime);
 assert.equal(stretchOf(Array(20).fill({high:1,low:1,close:1})).atrs,null);
});
