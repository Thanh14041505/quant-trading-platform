import test from 'node:test';
import assert from 'node:assert/strict';
import {regimeAdvice} from '../src/overview/regime-lab';
import {buildSignals,flowOf} from '../src/overview/profile';
import {displayHistory} from '../src/institutional/display';

test('đang hạn chế mua thì không gợi ý mua',()=>{
  const text=regimeAdvice('Hạn chế mua mới',{name:'Đảo chiều',avgR:.09});
  assert.match(text,/đứng ngoài/);
  assert.doesNotMatch(text,/Đáng cân nhắc/);
  assert.match(text,/lợi thế mỏng/);
});
test('thẻ mã đọc cùng số với workspace, thiếu thì ghi số phiên',()=>{
  const calendar=['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25'];
  const source={source:'x',fetchedAt:Date.parse('2026-12-26T09:00:00+07:00'),publishedAt:null};
  const run=(propDays:number)=>{
    const rows=calendar.map((date,i)=>({symbol:'FPT',date,f:1e9,p:i<propDays?2e9:null,v:null,fSource:source,pSource:i<propDays?source:undefined})) as any;
    const flow=flowOf(displayHistory({calendar,rows,symbols:['FPT'],asOf:calendar[4]}).bySymbol.FPT.windows[5]);
    return buildSignals({horizons:[5],sectorLead:false,actionable:false,stance:'',records:[],flow})[2];
  };
  assert.equal(run(5).verdict,'support');
  assert.equal(run(3).note,'5/5 · 3/5');
});

test('đổi kỳ và ngày ở workspace vẫn hiện đúng số trên thẻ, kể cả giá trị 0',()=>{
  const calendar=['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25'];
  const rows=calendar.map((date,i)=>({symbol:'FPT',date,f:i===0?0:1e9,p:i===0?2e9:null}));
  const workspace=displayHistory({calendar,rows,symbols:['FPT'],asOf:calendar[0]});
  const flow=flowOf(workspace.bySymbol.FPT.windows[1],1);
  const signal=buildSignals({horizons:[5],sectorLead:false,actionable:false,stance:'',records:[],flow})[2];
  assert.equal(signal.note,'1/1 · 1/1');
  assert.equal(signal.headline,'1 phiên: ngoại 0 tỷ, tự doanh +2 tỷ');
  assert.equal(signal.verdict,'neutral');
});
