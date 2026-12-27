import test from 'node:test';
import assert from 'node:assert/strict';
import {todayPicks} from '../src/overview/today-picks';
import {loadRun,saveRun} from '../src/overview/family-store';

const fit=(symbol:string,key:string,score:number,solid=true)=>({symbol,key,score,solid,n:6,win:50,avgR:score});
test('chỉ giữ mã vừa hợp chiến thuật vừa có tín hiệu',()=>{
  const fits=[fit('AAA','MA_FAST',.2),fit('AAA','trend',.3),fit('BBB','MA_FAST',.9),fit('CCC','MA_FAST',.5,false)];
  const today=[{symbol:'AAA',key:'MA_FAST'},{symbol:'AAA',key:'trend'},{symbol:'CCC',key:'MA_FAST'}];
  const rows=todayPicks(fits,today,false);
  assert.deepEqual(rows.map(r=>r.symbol),['AAA']);
  assert.equal(rows[0].best.key,'trend');
  assert.equal(todayPicks(fits,today,true).length,2);
});
test('không có bộ nhớ trình duyệt thì không lỗi',()=>{
  assert.equal(loadRun(),null);
  assert.equal(saveRun({} as any),false);
});
