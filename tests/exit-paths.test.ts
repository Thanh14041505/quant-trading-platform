import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults as settings} from '../src/model';
import {computeFeatures} from '../src/quant/indicators';
import {vnDateFromUnix} from '../src/quant/dates';
import {sessionClose} from '../src/session-clock.mjs';
import {readStage,exitTrial,walkExits,routeReport,exits} from '../src/edge/exit-paths.mjs';
import {pastQuality,tagQuality,qualityComparison} from '../src/edge/quality-history.mjs';
import {captureRoutes,settleRoute,reviewFrames} from '../src/edge/route-observations.mjs';
const bars=()=>Array.from({length:154},(_,k)=>{
 const close=16300+50*k;
 return {time:Date.parse('2026-01-01T08:00:00Z')/1000+86400*k,open:close-50,close,low:close-150,high:close+50,volume:2e6};
});
const index=bars().map(t=>({...t,close:1600,open:1600}));
const data=(a=bars())=>({a,f:computeFeatures(a),off:0});
const i=74,session=vnDateFromUnix(index[i].time),price=20000;
const plan={family:'pull',price,eligible:true,method:'pullback',zone:{low:19900,high:20100},
 board:'HOSE',stop:18700,target:24700,rr:2,shares:100};
const trial=(a=bars(),plans=[plan])=>exitTrial(plans,data(a),i,index,'AAA','Thép','STRONG_BEAR',settings);

test('xác nhận chỉ dùng nến đã có, mã tăng và mã đã mất đáy phải tách riêng',()=>{
 const a=bars(),s=readStage(data(a),i,index);
 assert.equal(s.key,'trend');
 a[i+1].close=12000;
 assert.deepEqual(readStage(data(a),i,index),s);
 a[i].close=12000;
 assert.equal(readStage(data(a),i,index).key,'break');
 assert.equal(readStage(data(a),50,index).key,'wait');
});
test('so 5 cách bán cùng điểm mua, kiểm tra giá đến hết T+9, không chọn lại sau khi lỡ',()=>{
 const a=bars(),t=trial(a)!;
 assert.ok(t.switched);
 assert.ok(t.out.ride.net>t.out[10].net);
 assert.equal(t.out.ride.exit,vnDateFromUnix(a[i+61].time));
 a[i+11].open=19900;
 assert.ok(trial(a)?.switched);
 assert.equal(trial(a,[plan,{...plan,rr:3,zone:{low:20200,high:20400}}]),null);
 a[i+10].close=19700;
 assert.ok(!trial(a)?.switched);
});
test('khi kéo dài vẫn giữ TP, SL và bán sau hai lần đóng dưới MA20, hoãn khi không có giao dịch',()=>{
 const a=bars();
 a[i+12].high=25000;
 assert.equal(trial(a)?.out.ride.reason,'TP1');
 a[i+12].low=18200;
 assert.equal(trial(a)?.out.ride.reason,'SL');
 const b=bars();
 b[i+11].close=b[i+12].close=19500;
 b[i+13].volume=0;
 assert.equal(trial(b)?.out.ride.reason,'Mất MA20');
 assert.equal(trial(b)?.out.ride.exit,vnDateFromUnix(b[i+14].time));
 const c=bars();
 c[i+2].low=18000;
 const t=trial(c)!;
 assert.ok(!t.switched&&t.out.ride.breach);
 assert.equal(t.out[10].net,t.out.ride.net);
});
test('chọn trước không dùng lệnh chưa kết thúc, để trống khi chưa đủ bằng chứng',()=>{
 const rows=Array.from({length:100},(_,k)=>{
  const start=25*k;
  return {start,end:start+61,symbol:'AAA',industry:'Thép',phase:'BEAR',family:'mean',stage:'base',
   out:Object.fromEntries(exits.map(key=>[key,{net:key==='5'?4:1,excess:.25,stress:.1,breach:false}]))};
 });
 const cuts=[1000,1500,2000,2500];
 const x=walkExits(rows,cuts);
 assert.equal(x.choice,'5');
 assert.equal(x.folds[0].n,18);
 rows[39].out['3'].net=1e5;
 rows[38].out['3'].net=1e5;
 assert.equal(walkExits(rows,cuts).folds[0].choice,'5');
 assert.equal(walkExits(rows.slice(0,6),cuts).choice,null);
 const data=routeReport(rows,cuts,[]);
 assert.equal(data.panels[3].base.n,58);
 assert.equal(data.panels[3].selective.n,58);
 assert.equal(data.panels[4].base.net,null);
 assert.ok(data.stocks.AAA.n>0&&data.sectors['Thép'].n===data.stocks.AAA.n);
});
const record={symbol:'AAA',industry:'Chứng khoán',day:'2026-04-01',net:{10:2,60:4},start:100,phase:'BEAR',family:'low'};
const fiscal={date:'2025-12-31',values:{roe:.16,roa:.02,profitGrowth:.05}};
const company={symbol:'AAA',fiscalPeriods:[fiscal]};
test('chất lượng ở lần hồi chỉ dùng chỉ tiêu đã có, giữ riêng thiếu, xung đột và ngày ước tính',()=>{
 const read=(p:object)=>pastQuality(record,{...company,fiscalPeriods:[p]}).kind;
 assert.equal(read(fiscal),'pass');
 assert.equal(read({...fiscal,publicationDate:record.day}),'missing');
 assert.equal(read({...fiscal,conflicts:['roe']}),'missing');
 assert.equal(read({...fiscal,values:{...fiscal.values,profitGrowth:-1}}),'fail');
 assert.equal(read({...fiscal,date:'2024-12-31'}),'missing');
 const past=tagQuality([record],{AAA:{...company,fiscalPeriods:[{...fiscal,date:'2026-03-31',values:{}},fiscal]}});
 assert.equal(qualityComparison(past,60,'BEAR','low','',false)[0].n,1);
 assert.equal(qualityComparison(past,60,'BEAR','low','',true)[2].n,1);
 assert.equal(qualityComparison(past,252,'BEAR','low','',false)[0].n,0);
});
const now=sessionClose(session)+30000;
const feed={source:'VNDirect',sessionDate:session,unit:'VND',fetchedAt:now,candles:bars().slice(0,i+1),priceBasis:'ADJUSTED_OHLC'};
const feeds={VNINDEX:{...feed,priceBasis:'INDEX_RAW',candles:index.slice(0,i+1)},AAA:feed};
const row={symbol:'AAA',price,best:plan,stage:{key:'trend'},active:true,holdNow:true,hold:{zone:plan.zone,stop:plan.stop}};
const input={data:{day:session,issues:[],phase:'STRONG_BEAR'},rows:[row],feeds,settings,stale:false,demo:false,
 quotes:[{symbol:'AAA',sessions:feed.candles}],index:feeds.VNINDEX.candles,
 run:{id:'run',snapshot:{mode:'live',asOf:session,observedAt:now,runId:'run'},records:[{runId:'run',symbol:'AAA',price,finalStatus:'BLOCKED'}]}};
test('đóng băng riêng cơ hội T+ và Hold trên lần chạy thật, không tự ghi Demo hoặc dữ liệu cũ',()=>{
 const list=captureRoutes(input,now);
 assert.equal(list.length,2);
 assert.equal(list[0].rows[0].status,'BLOCKED');
 assert.deepEqual(list.map(x=>x.id),captureRoutes(input,now+5000).map(x=>x.id));
 assert.notEqual(list[0].id,list[1].id);
 for(const bad of [{demo:true},{stale:true},{data:{...input.data,quick:true}},{rows:[{...row,price:19999}]},
  {feeds:{...feeds,AAA:{...feed,fetchedAt:now+20}}}]){
  assert.equal(captureRoutes({...input,...bad},now).length,0);
 }
 assert.equal(captureRoutes(input,now+86400000).length,0);
});
test('quan sát sau phiên chưa đến hạn, lệch giá, chuyển kỳ và chạm mốc vô hiệu',()=>{
 const list=captureRoutes(input,now);
 const quote={symbol:'AAA',sessions:bars()};
 assert.equal(settleRoute(list[0],input.quotes[0],input.index).state,'new');
 const on9=reviewFrames(list,[{...quote,sessions:bars().slice(0,i+11)}],index.slice(0,i+11));
 assert.ok(on9[0]?.result.next);
 const later=reviewFrames(list,[quote],index);
 assert.ok(later[0]?.result.delta>0);
 assert.equal(later[1]?.result.state,'done');
 quote.sessions[i+2].close=18000;
 const paid=settleRoute(list[1],quote,index);
 assert.ok('reason' in paid&&paid.reason==='Mất hỗ trợ');
 quote.sessions[i].close++;
 assert.equal(settleRoute(list[0],quote,index).state,'missing');
 assert.equal(settleRoute(list[1],undefined,index).state,'missing');
});
import {weakPolicies} from '../src/edge/opportunities.mjs';
test('đối chứng cổng yếu dùng đúng pha Scanner và tách chờ khỏi cấp vé',()=>{
 const stopped={issued:false,status:'BLOCKED'},issued={issued:true,status:'PROBE'};
 const x={scanner:'STRONG_BEAR',radar:'BULL',ids:['MEAN'],mature:true,day:session,symbol:'MSB',
  result:{state:'done',net:2,excess:1},policies:{CURRENT:stopped,NO_SCORE:stopped,NO_MARKET:{issued:false,status:'WAIT'},NEITHER:issued}};
 const [g]=weakPolicies([x,{...x,scanner:'BULL'},{...x,policies:{}},{...x,mature:false}]);
 assert.equal(g.n,2);assert.equal(g.missing,1);
 const wait=g.comparisons[1],extra=g.comparisons[3];
 assert.deepEqual([wait.pending,wait.added,wait.watch.closed,wait.watch.avg],[2,0,1,2]);
 assert.deepEqual([extra.added,extra.pending,extra.extra.closed],[2,0,1]);
});

test('lưu riêng nhịp hồi một lần cùng mã cùng ngày, không đè sổ T+ và Hold',()=>{
 const candidate={normal:plan,origin:session,key:'reclaim'};
 const saved=captureRoutes({...input,rows:[{...row,rebound:[candidate,{...candidate,key:'early'}]}]},now);
 assert.equal(saved.length,3);
 const last=saved.find(t=>t.id.endsWith('|Hồi'))!;
 assert.equal(last.rows[0].kind,'Hồi');
 assert.equal(new Set(saved.map(t=>t.id)).size,3);
 assert.equal(settleRoute(last,input.quotes[0],input.index).state,'new');
});
