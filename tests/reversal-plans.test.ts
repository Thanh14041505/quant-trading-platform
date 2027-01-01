import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults as settings} from '../src/model';
import {vnDateFromUnix} from '../src/quant/dates';
import {detectRegime} from '../src/quant/regime';
import {demoSeries} from '../src/quant/demo-data';
import {reversalIds,observe} from '../src/edge/opportunities.mjs';
import {reversalPlans,playReversal,setups,shockAt} from '../src/edge/reversal-model.mjs';
import {statistics,walkReversals,retestRows,studyReversals} from '../src/edge/reversal-study.mjs';

const candle=(i:number,price=21000)=>({time:1704103200+i*86400,open:price,close:price,low:price-200,high:price+200,volume:1e6});
function setup(){
 const a=Array.from({length:61},(_,i)=>candle(i));
 a[59]={...candle(59,19000),volume:2e6,high:19600};
 a[60]={...candle(60,19400),open:19100,low:19100};
 const f={low:a.map(b=>b.low),high:a.map(b=>b.high),atr14:a.map(()=>450),volMa20:a.map(()=>1e6),
  ma20:a.map(()=>21000),cmf20:a.map(()=>0),bbLower:a.map(()=>19000)};
 return {a,f,off:0};
}
test('5 họ phủ đúng 16 tín hiệu cũ, gộp theo họ và không lấy nến tương lai để lập kế hoạch',()=>{
 const ids=Object.values(setups).flatMap(s=>s.ids);
 assert.equal(ids.length,17);
 assert.deepEqual(new Set(ids),new Set([...reversalIds,'SHOCK_RECLAIM']));
 const data=setup(),read=()=>reversalPlans(data,60,'ACB',['MEAN','RSI2'],settings);
 const [shock,mean]=read();
 assert.ok('zone' in shock&&'zone' in mean);
 assert.ok(shockAt(data,60)&&shock.eligible&&shock.zone);
 assert.equal(shock.stop,18650);
 assert.equal(shock.target,21000);
 assert.ok(shock.shares!>=100&&shock.shares!%100===0);
 assert.deepEqual(mean.ids,['RSI2','MEAN']);
 data.a.push(candle(61,30000));
 assert.deepEqual(read(),[shock,mean]);
 data.a[59].volume=1.5e6;
 assert.equal(shockAt(data,60),false);
 assert.equal(read().length,1);
 const [blocked]=reversalPlans(data,60,'ACB',['MEAN'],{...settings,minValue:1e9});
 assert.equal(blocked.eligible,false);
 assert.ok('stop' in blocked);
 assert.equal(blocked.stop,mean.stop);
 assert.equal(blocked.target,mean.target);
});

const plan={eligible:true,zone:{low:19200,high:19400},board:'HOSE',stop:18700,target:21400,family:'shock',shares:100};
const tape=()=>Array.from({length:13},(_,i)=>candle(i,19400));
const run=(a:ReturnType<typeof tape>,retest=false)=>playReversal(plan,{a,off:0},0,a,'ACB',settings,retest);
function finished(a:ReturnType<typeof tape>,retest=false){
 const r=run(a,retest);
 assert.ok('net' in r&&r.state==='done');
 return r;
}
function miss(a:ReturnType<typeof tape>,retest=false){
 const r=run(a,retest);
 assert.ok('reason' in r&&r.state==='miss');
 return r.reason;
}
test('khớp trong vùng, bỏ lỡ, chờ lùi một bước giá và tránh mua khi khóa trần',()=>{
 const a=tape();
 assert.equal(run(a.slice(0,1)).state,'new');
 a[1]=candle(1,19100);
 assert.equal(miss(a,true),'Mở dưới vùng');
 a[1]=candle(1,19600);
 assert.equal(miss(a),'Mở trên vùng');
 assert.equal(run(a,true).state,'miss');
 a[1].low=19350;
 const r=finished(a,true);
 assert.equal(r.priceIn,19400);
 assert.equal(r.reason,'Hết hạn');
 assert.equal(r.net,finished(tape()).net);
 assert.equal(r.end,11);
 assert.ok(r.stress!<r.net!&&r.net!<0);
 a[1]={...candle(1,20800),high:20800,low:20800};
 assert.equal(miss(a,true),'Khóa trần');
});
test('không chốt trước T+3, nhớ SL khi chưa về hàng, chờ qua khóa sàn và ưu tiên SL khi chạm cả hai',()=>{
 const a=tape();
 a[2].high=21600;
 assert.equal(run(a.slice(0,4)).state,'open');
 a[4].high=21600;
 assert.equal(finished(a).reason,'TP1');
 a[4].low=18000;
 assert.equal(finished(a).reason,'SL');
 a[2].low=18500;
 assert.equal(finished(a).reason,'Chờ bán SL');
 assert.ok(finished(a).breach);
 a[4]={...candle(4,18000),low:18000,high:18000};
 assert.equal(finished(a).end,5);
 assert.equal(run(a.slice(0,5)).state,'open');
});
test('chọn theo số liệu trước đoạn và trước phiên, không tính vị thế trùng hoặc bỏ qua thử phí',()=>{
 const make=(n:number)=>({symbol:'AAA',industry:'Thép',phase:'BEAR',family:'mean',start:n*20,fold:0,counted:true,eligible:true,
  trade:{state:'done',end:n*20+10,net:2,excess:1,stress:1},base:1,source:-1,prior:{source:-1}});
 const past=Array.from({length:8},(_,n)=>make(n)),first={...make(9),fold:1,symbol:'BBB'};
 const second={...make(14),fold:2},now={...make(20),start:399,fold:3,counted:false};
 past[7].trade.end=170;
 walkReversals([...past,first,second,now],[170,240,310,400]);
 assert.equal(first.source,-1);
 assert.equal(second.source,0);
 past[7].trade.end=169;
 first.trade.net=-100;
 walkReversals([...past,first,second,now],[170,240,310,400]);
 assert.equal(first.source,1);
 assert.equal(now.prior.source,0);
 assert.equal(statistics([...past,{...first,counted:false}]).delta,1);
 past[7].trade.stress=-20;
 assert.equal(statistics(past).supported,false);
 assert.equal(statistics([]).net,null);
 assert.equal(retestRows([{...first,retest:{source:0}}])[0].source,0);
});
test('chốt nhanh khớp lịch sử, nhãn VNINDEX theo ngày và kế hoạch giống trang cơ hội',()=>{
 const clock=Date.parse('2026-12-11T16:00:00+07:00');
 const index=demoSeries('VNINDEX',340,clock);
 const quotes=[{symbol:'ACB',industry:'Ngân hàng',sessions:demoSeries('ACB',340,clock)}];
 const r=studyReversals({quotes,index,settings,demo:true});
 assert.deepEqual(r.issues,[]);
 const found=r.rows.filter(row=>row.start>200);
 assert.ok(found.length>0);
 const t=found[0],n=t.start+1;
 const input={quotes:[{...quotes[0],sessions:quotes[0].sessions.slice(0,n)}],index:index.slice(0,n),settings,demo:true};
 const live=studyReversals({...input,latestOnly:true});
 const day=vnDateFromUnix(input.index[n-1].time);
 const gate=observe({...input,scope:['ACB'],from:day,to:day});
 assert.equal(t.phase,detectRegime(input.index).regime);
 assert.equal(live.phase,t.phase);
 assert.deepEqual(live.rows.map(x=>x.ids),gate.rows[0].reversals!.map((x:{ids:string[]})=>x.ids));
 const last=live.rows[0];
 assert.ok('zone' in last&&'zone' in t);
 assert.deepEqual(last.zone,t.zone);
 assert.ok('counted' in last&&last.counted===false);
 assert.ok('prior' in last&&last.prior&&typeof last.prior==='object'&&'source' in last.prior);
 assert.equal(last.prior.source,-1);
});
