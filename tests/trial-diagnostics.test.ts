import test from 'node:test';
import assert from 'node:assert/strict';
import {trialDiagnostics} from '../src/strategy-lab/trial-diagnostics';
const series=(i:number,shift:number)=>Array.from({length:160},(_,t)=>({time:t,value:(t%2?1:-1)*.01+shift+i*.0001}));
test('CSCV xét đủ 70 cách chia và bất biến với thứ tự tổ hợp',()=>{
 const xs=[series(0,-.002),series(1,0),series(2,.002)];
 const r=trialDiagnostics(xs);
 assert.equal(r.folds,70);
 assert.equal(r.pbo,0);
 assert.ok(r.dsr!=null&&r.dsr>=0&&r.dsr<=1);
 assert.equal(trialDiagnostics(xs.reverse()).pbo,r.pbo);
});
test('Không bịa kết quả nếu thiếu lịch, phương sai hoặc ít thử nghiệm',()=>{
 const x=series(0,0);
 for(const trials of [[x],[x,x.slice(1)],[x,x.map(p=>({...p,value:0}))]]){
  const d=trialDiagnostics(trials);
  assert.equal(d.pbo,null);assert.equal(d.dsr,null);
 }
});
test('Nhiễu không được cấp nhãn bằng chứng',()=>{
 const r=trialDiagnostics(Array.from({length:12},(_,i)=>series(0,0).map(({time})=>({time,value:Math.sin((i+1)*time)}))));
 assert.equal(r.trials,12);assert.equal(r.descriptive,true);
});
