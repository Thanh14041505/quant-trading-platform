import test from 'node:test';
import assert from 'node:assert/strict';
import {billions,displayHistory,displayRows} from '../src/institutional/display';
import {participantHistory,PARTICIPANT_PERIODS,type ParticipantHistoryRow} from '../src/institutional/participant-history';

import {FULL_WATCHLIST} from '../src/quant/config';
import {REQUESTED_WATCHLIST} from '../src/quant/watchlist-additions';

const calendar=Array.from({length:5},(_,i)=>'2026-12-'+(21+i));
test('Rổ rộng · dữ liệu nhận muộn, đồng thuận khác tổng dương, giữ đúng phần có số',()=>{
 const symbols=FULL_WATCHLIST;
 const src={source:'late',fetchedAt:Date.parse('2026-12-26T18:00:00+07:00')};
 const rows=symbols.filter(s=>!REQUESTED_WATCHLIST.includes(s)).flatMap((symbol,i)=>calendar.map((date,j)=>({symbol,date,
  f:i>=352&&!j?null:i===0?70114600000:i<18?1:-1,
  p:i===0?7626600000:i<10?1:i<25?-1:i<45?1:i<154&&!j?1:null,fSource:src,pSource:src})));
 const h=displayHistory({calendar,rows,symbols}),a=displayRows(h,5);
 assert.equal(h.scope.windows[5].foreign.covered,1768);
 assert.equal(h.scope.windows[5].proprietary.covered,334);
 assert.equal(a.filter(x=>x.f.net!==null).length,352);
 assert.equal(a.filter(x=>x.p.net!==null).length,45);
 assert.deepEqual(h.windows[5].groups.map(x=>x.count),[10,8,20,7,0,313]);
 const fpt=a.find(row=>row.symbol==='FPT')!;
 assert.equal(billions(fpt.f.net),'+350,573');
 assert.equal(billions(fpt.p.net),'+38,133');
 assert.equal(a.filter(x=>x.total!==null).length,45);
 assert.equal(a.filter(x=>x.total===0).length,28);
});
test('Hai màn hình khớp cả khi nguồn tách dòng, trùng, xung đột, thiếu ngày và đổi kỳ',()=>{
 const days=Array.from({length:21},(_,i)=>'2026-12-'+String(i+1).padStart(2,'0'));
 const rows:ParticipantHistoryRow[]=days.flatMap(date=>[{symbol:'AAA',date,f:0,p:null},{symbol:'AAA',date,f:null,p:3}]);
 rows.push({...rows[0]},{symbol:'BBB',date:days[20],f:3,p:1},{symbol:'BBB',date:days[20],f:2,p:1});
 for(const asOf of [days[19],days[20]])for(const period of PARTICIPANT_PERIODS){
  const input={symbols:['AAA','BBB'],calendar:days,rows,asOf};
  const expected=participantHistory(input),shown=displayRows(displayHistory(input),period);
  for(const x of shown){
   const ref=expected.bySymbol[x.symbol].windows[period];
   assert.deepEqual([x.f,x.p,x.group],[ref.foreign,ref.proprietary,ref.group]);
  }
  assert.equal(shown[0].group,'ZERO_AXIS');
  assert.equal(shown[1].total,null);
 }
 assert.equal(billions(null),'—');
});
