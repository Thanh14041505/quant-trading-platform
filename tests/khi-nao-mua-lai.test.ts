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
