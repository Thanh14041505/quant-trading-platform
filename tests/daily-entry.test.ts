import assert from 'node:assert/strict';
import {test} from 'node:test';
import {defaults as settings} from '../src/model';
import {demoSeries} from '../src/quant/demo-data';
import {computeFeatures} from '../src/quant/indicators';
import {dailyRows,longRead} from '../src/edge/daily-board.mjs';
import {collectTrades,confirms,dailyStudy,locationOf,terms,validate,phaseReview} from '../src/edge/daily-study.mjs';

const day='2026-12-31';
const fact={day,ratioDate:day,quality:true,momentum:.12,roe:.18,ratio:.65,valueCeiling:30000,metric:'pe'};
const location={range:{n:756,position:10},value:50e9,volume:1e6,nearLow:true,high:false,support:19000,previous:18800,regain:true,
 stable:true,ma:19000,base:18200,atr:500,rising:true,ma9:19100};
const row={symbol:'AAA',price:19400,phase:'STRONG_BEAR',location};
const plan={eligible:true,confirmed:true,zone:{low:19200,high:19400},board:'HOSE',stop:18700,target:21400,family:'shock',shares:100,
 price:19400,atr:500,reasons:[],study:{style:'open',h:5,passed:true,forecast:{rate:25}}};
const data={day,current:[{...row,plans:[plan]}]};
const run={snapshot:{runId:'ok',mode:'live',asOf:day},id:'ok',records:[{symbol:'AAA',price:19400,runId:'ok',finalStatus:'PROBE',
 finalTicket:{low:19200,high:19400,maxBuyPrice:19400,sl:18700,tp1:21400,tp2:null,shares:100,netRR:2}}]};
const input={settings,run,quotes:[],financials:{AAA:fact}};

test('vị trí nhiều năm dùng đủ 504 hoặc 756 nến và không suy từ biên một năm',()=>{
 const bars=demoSeries('FPT',760,Date.parse('2026-12-11T16:00:00+07:00'));
 const read=(n:number)=>{const a=bars.slice(-n);return locationOf({a,f:computeFeatures(a)}).range;};
 assert.equal(read(503),null);
 assert.equal(read(504)?.n,504);
 assert.equal(read(755)?.n,504);
 assert.equal(read(760)?.n,756);
});
test('giá gần đáy vẫn cần xác nhận và chất lượng, giá cao có thể giữ nếu đủ cấu trúc và định giá',()=>{
 const frame={monthHeld:true,weekHeld:true};
 assert.ok(longRead(row,fact,{},settings,day,'').ready);
 for(const key of ['stable','regain']){
  const v=longRead({...row,location:{...location,[key]:false}},fact,frame,settings,day,'');
  assert.equal(v.kind,'low');assert.ok(!v.ready);
 }
 const high={...row,location:{...location,high:true,nearLow:false,range:{position:92,n:756}}};
 assert.equal(longRead(high,fact,{},settings,day,'').ready,false);
 assert.equal(longRead(high,fact,frame,settings,day,'').ready,true);
 for(const f of [{...fact,quality:false},{...fact,momentum:-.1},{...fact,ratioDate:'2026-11-01'},{...fact,day:'2026-12-30'},
   {...fact,valueCeiling:18000},{...fact,ratio:1.3},{...fact,income:{warning:true}}]){
  assert.equal(longRead(row,f,frame,settings,day,'').ready,false);
 }
});
test('cùng mã có thể được theo dõi cả hai kỳ, vé Scanner phải đúng phiên và không suy từ nghiên cứu',()=>{
 const [live]=dailyRows(data,input);
 assert.ok(live.trigger&&live.holdNow&&live.ticket);
 assert.equal(live.best.term,5);
 const [other]=dailyRows(data,{...input,run:{...run,snapshot:{...run.snapshot,asOf:'2026-12-30'}}});
 assert.ok(other.trigger&&!other.ticket);
 const [blocked]=dailyRows(data,{...input,run:{...run,records:[{...run.records[0],finalStatus:'BLOCKED'}]}});
 assert.ok(blocked.trigger&&!blocked.ticket);
 for(const flag of [{stale:true},{demo:true}]){
  const [v]=dailyRows(data,{...input,...flag});
  assert.ok(!v.holdNow&&!v.trigger&&!v.ticket);
 }
});
test('tỷ lệ SL cao, ngoài vùng, thiếu bằng chứng hoặc phải chờ thêm nến không kích hoạt',()=>{
 for(const p of [{...plan,study:{...plan.study,forecast:{rate:40}}},{...plan,study:{...plan.study,style:'confirm'}},
  {...plan,zone:{low:18900,high:19100}},{...plan,study:null},{...plan,study:{...plan.study,passed:false}}]){
   const [v]=dailyRows({day,current:[{...row,plans:[p]}]},input);
   assert.ok(!v.trigger&&v.ticket);
 }
 assert.ok(confirms({open:19400,close:19500,low:19000,high:20000,volume:12},plan));
 assert.ok(!confirms({open:19400,close:19500,low:18000,high:20000,volume:12},plan));
});
test('xác nhận thêm một phiên chỉ khớp ngày sau, kỳ dài và ngắn dùng cùng giá, không đếm lặp',()=>{
 const a=Array.from({length:100},(_,i)=>({time:1704103200+i*86400,open:19400,close:19500,low:19200,high:19600,volume:1e6}));
 a[1].open=19300;
 const until={};
 const d={a,off:0,f:computeFeatures(a)};
 const runAt=(i:number)=>collectTrades(plan,d,i,a,'AAA',settings,until,'BEAR','Thép');
 const hits=runAt(0);assert.equal(hits.length,3);
 assert.deepEqual(runAt(1),[]);
 assert.equal(hits[0].out[60].net,hits[0].out[10].net);
 assert.ok(hits[2].out[10].net<hits[0].out[10].net);
 assert.ok(!hits[0].out[126]);
});
test('chọn trước từng đoạn, bỏ lệnh qua mốc, kiểm tra dự báo rủi ro đúng thời gian',()=>{
 const orders=Array.from({length:80},(_,i)=>{
  const start=i*25,make=(h:number)=>({start,net:h===5?4:1,stress:.5,excess:1,breach:i%4===0});
  return {start,end:start+22,style:'open',bin:'tight',out:Object.fromEntries(terms.map(h=>[h,make(h)]))};
 });
 const cuts=[500,1000,1500,2000];
 const v=validate(orders,cuts);
 assert.ok(v.passed);assert.equal(v.positive,3);assert.equal(v.predicted.length,60);
 assert.equal(v.predicted[0].rate,25);
 orders[19].end=505;
 orders[21].out[10].net=5000;
 const changed=validate(orders,cuts);
 assert.equal(changed.folds[0].h,5);
 assert.equal(changed.predicted[0].rate,100*5/19);
 assert.equal(validate(orders.slice(0,8),cuts).passed,false);
});
test('cùng tín hiệu cuối phiên khi kiểm định toàn lịch',()=>{
 const clock=Date.parse('2026-12-11T16:00:00+07:00');
 const index=demoSeries('VNINDEX',362,clock),sessions=demoSeries('FPT',362,clock);
 const quotes=[{sessions,symbol:'FPT',price:sessions.at(-1)!.close,industry:'Công nghệ'}];
 const x=dailyStudy({index,quotes,settings}),y=dailyStudy({index,quotes,settings,quick:true});
 assert.deepEqual(x.issues,[]);assert.equal(x.current.length,1);
 assert.deepEqual(x.current[0].plans.map(t=>t.ids),y.current[0].plans.map(t=>t.ids));
 assert.deepEqual(x.current[0].location,y.current[0].location);
});
test('vé dùng rủi ro của mã và kỳ theo vé, không lấy kỳ và SL của phương pháp thử',()=>{
 const ticket={...run.records[0].finalTicket,pricing:{zone:plan.zone,rules:{holdBars:8}}};
 const sessions=Array.from({length:180},(_,i)=>({open:19400,low:i<90?18000:19300,volume:1e6}));
 const [a]=dailyRows(data,{...input,run:{...run,records:[{...run.records[0],finalTicket:ticket}]},quotes:[{symbol:'AAA',sessions}]});
 assert.equal(a.ticket.term,8);
 assert.equal(a.best.term,5);
 assert.ok(a.ticket.risk.rate>45&&a.ticket.risk.rate<55);
 assert.equal(a.best.risk.rate,25);
 assert.equal(dailyRows(data,input)[0].ticket.risk,null);
});

test('so vị trí giá trong từng pha dùng cùng cặp, nêu tác động của lệnh ngoại lệ',()=>{
 const events=[-3,-2,80,99].map((net,i)=>({phase:'STRONG_BULL',symbol:'AAA',family:'low',start:i*21,
  out:{10:{net:2+i},...(i<3?{252:{net}}:{})}}));
 const report=phaseReview([],events,[10,20,30,40]);
 assert.equal(report.length,5);
 assert.equal(report[0].families.length,7);
 const pair=report[0].structure[0].pairs.find(t=>t.term===252)!;
 assert.deepEqual([pair.n,pair.blocks,pair.short,pair.long,pair.median,pair.trimmed],[3,3,3,25,-2,-2.5]);
 assert.equal(report[4].structure[0].pairs[2].n,0);
 assert.equal(report[0].structure[2].pairs[2].n,0);
});
