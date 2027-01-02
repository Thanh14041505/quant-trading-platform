import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults as settings} from '../src/model';
import {computeFeatures} from '../src/quant/indicators';
import {vnDateFromUnix} from '../src/quant/dates';
import {methods} from '../src/edge/radar-rules.mjs';
import {ruleStudy,ruleTable,measurePath,testPaths,longComparison,matchedNow} from '../src/edge/rule-window.mjs';
import {recoveryTape,recoveryStats} from '../src/edge/recovery.mjs';
import {simulator} from '../src/edge/replay.mjs';
import {waitReview} from '../src/edge/opportunities.mjs';
import {pastMultiple} from '../src/edge/quality-history.mjs';
import {referenceSeries} from '../src/hold/fundamental-batch.mjs';

const bars=(n=290)=>Array.from({length:n},(_,i)=>({
 time:Date.parse('2025-01-01T08:00:00Z')/1000+i*86400,open:19950,close:20000,high:20100,low:19900,volume:1e6
}));
const data=(a=bars())=>({a,f:computeFeatures(a),off:0});
const index=bars();
const quote={symbol:'ACB',industry:'Ngân hàng',price:20000,sessions:bars()};
function selloff(){
 const a=bars();
 Object.assign(a[75],{volume:2e6,open:19600,low:17800,close:18000,high:19900});
 Object.assign(a[76],{open:18600,low:18300,close:19100,high:19200});
 Object.assign(a[77],{open:19000,low:18800,close:20000,high:20050});
 Object.assign(a[78],{open:19900,low:19850,close:20000,high:20050,volume:5e5});
 return a;
}
function tape(a=bars(),phase='STRONG_BEAR',quick=false){
 return recoveryTape(quote,data(a),index.slice(0,a.length),a.map(()=>phase),settings,quick);
}
test('đợt bán mạnh và ba mốc xác nhận dùng cùng hàm cho phiên chốt và phát lại',()=>{
 const a=selloff(),history=tape(a);
 assert.equal(history.windows.length,1);
 assert.deepEqual(history.events.map(t=>t.key),['early','reclaim','retest']);
 for(const e of history.events){
  const point=tape(a.slice(0,e.signal+1),'BULL',true).events.find(t=>t.key===e.key)!;
  assert.equal(point.day,e.day);assert.equal(point.phase,'BULL');
  assert.deepEqual(point.normal,e.normal);assert.deepEqual(point.near,e.near);
  assert.equal(point.normal.stop,point.near.stop);assert.equal(point.normal.target,point.near.target);
 }
 assert.equal(tape(a.slice(0,76)).events.length,0);
 a[75].volume=0;assert.equal(tape(a).windows.length,0);
});
test('hồi có ràng buộc đồng thời, thiếu vốn vẫn không có vùng giả định, chưa đến hạn không được tính lãi',()=>{
 const a=selloff();
 const {events}=recoveryTape(quote,data(a),index,a.map(()=>'BEAR'),{...settings,capital:0});
 assert.ok(events.every(e=>!e.normal.eligible&&!e.normal.freed));
 assert.equal(recoveryStats(events,'pull',84).pending,3);
 const full=recoveryStats(events,'pull',289);
 assert.equal(full.n,0);assert.equal(full.net,null);assert.equal(full.blocked,3);
});
test('xuyên SL sớm được bán tại T+3 hoặc muộn hơn khi không giao dịch, Radar cũ giữ nguyên',()=>{
 const a=bars();a[66].low=18700;a[69].volume=0;
 const sim=simulator(data(a),index,'ACB',settings);
 assert.equal(sim.trade(65).end,76);
 const sold=sim.trade(65,'OPEN','BASE',10,20000,true);
 assert.equal(sold.end,70);assert.equal(sold.breach,1);
 assert.equal(sim.trade(65,'OPEN','TIME',60,20000,true).end,126);
});
const sample=(start:number)=>({symbol:'ACB',start,end:start+61,ids:['EMA21'],phase:'BULL',
 net:[0,1,2,4,1,0,-1,0],heavy:[-1,0,1,3,0,-1,-2,-1],excess:[-1,0,1,3,0,-1,-2,-1],
 mae:Array(8).fill(-5),days:Array(8).fill(5),breach:0,extended:[[10,9,8,start+127],null,null,null]});
test('chọn kỳ bằng đoạn đã đóng, bỏ lệnh vắt mốc và không để một cụm thắng che phần còn lại',()=>{
 const cuts=[400,800,1200,1600];
 const s=Array.from({length:4},(_,j)=>Array.from({length:16},(_,i)=>sample(j*400+i*20))).flat();
 const first=testPaths(s,cuts);
 assert.equal(first.choice,3);assert.equal(first.fit.n,48);
 const late=sample(350);late.net[2]=10000;
 const second=testPaths([...s,late],cuts);
 assert.equal(second.folds[0].train,16);assert.equal(second.folds[0].pick,3);
 assert.equal(second.fit.n,48);
 for(const row of s)row.net[3]=row.start<20?200:-1;
 assert.ok(!measurePath(s,3).pass);
 const long=longComparison(s);
 assert.ok(long[0].n<s.length);assert.equal(long[0].base,2);assert.equal(long[1].net,null);
});
test('88 quy tắc giữ cả dòng chưa có lệnh và tách điều kiện ngành, mã, pha, phiên chốt',()=>{
 const report=ruleStudy({quotes:[quote],settings,index});
 assert.equal(methods.length,88);assert.equal(report.failed,false);
 assert.equal(ruleTable(report).length,88);
 const r={...report,stocks:[{...quote,ids:['EMA21'],events:[sample(62)]}]};
 const filter={query:'ACB, MSB',active:true};
 const rows=ruleTable(r,filter);
 assert.deepEqual(rows.map(x=>x.id),['EMA21']);
 assert.equal(rows[0].n,1);
 assert.equal(ruleTable(r,{...filter,phase:'BEAR'})[0].n,0);
 assert.deepEqual(ruleTable(r,{...filter,industry:'Thép'}),[]);
 for(const e of report.stocks[0].events)assert.ok(e.end<index.length-1);
});
test('ước tính P/B có lịch đủ, không dùng ngày báo và tương lai hoặc ngày có xung đột',()=>{
 const days=bars(500).map(t=>vnDateFromUnix(t.time));
 const row={...quote,day:days[400]};
 const rows=days.map((reportDate,k)=>({reportDate,code:'ACB',ratioCode:'PRICE_TO_BOOK',value:k===399?1:k>=400?100:2}));
 const check=(a:typeof rows)=>pastMultiple(row,{symbol:'ACB',entryReference:referenceSeries(a,'ACB','pb')});
 const v=check(rows);assert.equal(v.band,'discount');assert.ok('ratio' in v&&v.ratio===.5);
 assert.deepEqual(check(rows.slice(0,400)),v);
 assert.equal(check([...rows,{...rows[399],value:8}]).band,'missing');
 assert.equal(check(rows.slice(0,390)).band,'missing');
 assert.equal(check(rows.slice(330)).band,'missing');
});
test('đối chiếu cùng tập mã chuyển sang chờ khi đổi cổng, một lý do mỗi lượt',()=>{
 const p={status:'WAIT',gates:[{id:'plan'},{id:'plan'}]};
 const r={symbol:'MSB',scanner:'STRONG_BEAR',policies:{CURRENT:{status:'BLOCKED'},NO_MARKET:p,NO_SCORE:p,NEITHER:p}};
 const data=[r,{...r,policies:{...r.policies,NEITHER:{status:'UNKNOWN'}}}];
 const out=waitReview(data,'STRONG_BEAR','NEITHER','MSB, ABB','plan');
 assert.equal(out.n,1);assert.deepEqual(out.counts,{plan:1});
 assert.equal(waitReview(data,'STRONG_BEAR','CURRENT','','plan').list.length,0);
});
test('mã đang báo phải có mẫu riêng trong đúng pha và qua thanh khoản',()=>{
 const events=Array.from({length:4},(_,j)=>Array.from({length:16},(_,i)=>sample(j*400+i*20))).flat();
 const s={symbol:'ACB',events,liquid:true};
 const table=[{id:'EMA21',live:[s]}],r={phase:'BULL',cuts:[400,800,1200,1600]};
 assert.equal(matchedNow(r,table)[0].choice,3);
 assert.deepEqual(matchedNow({...r,phase:'BEAR'},table),[]);
 assert.deepEqual(matchedNow(r,[{id:'EMA9',live:[s]}]),[]);
 s.liquid=false;
 assert.deepEqual(matchedNow(r,table),[]);
});
