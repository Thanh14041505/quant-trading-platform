import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {darvasAt,boxState} from '../src/structure/boxes.mjs';
import {formations,inspect,impulse,candlePatterns,bullishFvgOb} from '../src/structure/engine.mjs';
import {candlePatternsAt} from '../src/quant/candle-patterns';
import {mergeFlow,parseFlow,header,flowBoard} from '../src/institutional/engine.mjs';
const bars=(n:number)=>Array.from({length:n},(_,i)=>({time:1600000000+i*86400,open:100,close:101,low:99,high:103,volume:100}));
test('Darvas needs a prior confirmed lid then three higher lows; a breach cannot move the box',()=>{
 const b=bars(16);b[6].high=120;b[9].low=80;
 const before=darvasAt(b.slice(0,13),20);
 assert.equal(before,null);
 const box=darvasAt(b.slice(0,14),20);assert.ok(box);assert.equal(box.low,80);assert.equal(box.high,120);
 b[15]={...b[15],low:75,close:77,open:79};
 const broken=boxState(b,darvasAt(b,20));assert.equal(broken.state,'Dưới đáy');assert.equal(broken.low,80);
 assert.equal(boxState([...b.slice(0,15),{...b[15],low:81,close:86}],box).position,.15);
});
test('double bottom needs a prior decline, separate confirmed pivots and neckline close',()=>{
 const b=bars(34),points=[{kind:'L',i:9,price:91,confirmedI:12},{kind:'H',i:17,price:110,confirmedI:20},{kind:'L',i:25,price:92,confirmedI:28}];
 assert.ok(formations(b,points).some(p=>p.name.startsWith('Hai đáy')&&p.state==='Đang tạo'));
 b[33].close=112;b[33].volume=150;assert.ok(formations(b,points).some(p=>p.state==='Vừa xác nhận'));
 b[33].volume=100;assert.ok(formations(b,points).every(p=>p.state!=='Vừa xác nhận'),'breakout khối lượng không cải thiện thì chưa xác nhận');
 b[32].close=113;assert.ok(!formations(b,points).some(p=>p.name.startsWith('Hai đáy')));
});
test('v1.70 patterns: nêm giảm đảo tăng, hình chữ nhật, VCP, FVG/OB tích lũy',()=>{
 // Nêm giảm (falling wedge): đỉnh & đáy cùng dốc xuống, đáy dốc thoải hơn → đảo tăng.
 const wedgePivots=[
  {kind:'H',i:20,price:120,confirmedI:23},{kind:'L',i:28,price:104,confirmedI:31},
  {kind:'H',i:36,price:114,confirmedI:39},{kind:'L',i:44,price:101,confirmedI:47},
 ];
 // Giá nằm giữa đáy pivot (101) và neckline (114) để không bị add() loại.
 const wb=bars(50);for(let i=0;i<50;i++)wb[i]={...wb[i],close:108,high:110,low:106};
 const wedge=formations(wb,wedgePivots);
 assert.ok(wedge.some(p=>p.name.includes('Nêm giảm')&&p.sign==='tăng'),'phải nhận diện Nêm giảm · đảo tăng');

 // Hình chữ nhật tiếp tăng: biên trên/dưới phẳng, trước đó giá tăng.
 const rectPivots=[
  {kind:'H',i:24,price:118,confirmedI:27},{kind:'L',i:32,price:108,confirmedI:35},
  {kind:'H',i:40,price:118,confirmedI:43},{kind:'L',i:46,price:108,confirmedI:49},
 ];
 const rb=bars(52);for(let i=0;i<52;i++)rb[i]={...rb[i],close:110,high:112,low:108};
 for(let i=0;i<=16;i++)rb[i]={...rb[i],close:100,high:101,low:99};
 const rect=formations(rb,rectPivots);
 assert.ok(rect.some(p=>p.name.includes('Hình chữ nhật')),'phải nhận diện Hình chữ nhật');

 // FVG/OB tích lũy tăng: khoảng gap tăng + nến hiện tại khô cung nằm trong vùng.
 const fb=bars(40);
 fb[20]={...fb[20],low:112,high:116,close:114,open:113};      // nến tạo gap với fb[18].high=103
 for(let i=21;i<40;i++)fb[i]={...fb[i],close:104,open:103,low:103,high:105,volume:100};
 fb[39]={...fb[39],close:104,open:103,low:103,high:104.5,volume:40}; // trong gap [103,112], khô cung
 const tags=bullishFvgOb(fb);
 assert.ok(tags.includes('Tích lũy trong FVG tăng'),'phải gắn tag tích lũy trong FVG tăng');
});
test('uses established candle rules and does not invent momentum when warmup missing',()=>{
 const b=bars(8);for(const rule of candlePatternsAt(b))assert.ok(candlePatterns(b).includes(rule.label));
 assert.equal(impulse(b).up,0);assert.equal(impulse(b).down,0);
});
test('structure on saved BAF frames ignores future bar appended after snapshot',()=>{
 const feed=JSON.parse(fs.readFileSync('docs/examples/vsa-baf-2023.json','utf8')).feeds.BAF;
 for(const frame of ['D','W','M']){
  const out=inspect(feed,frame,'SHORT');assert.ok(out?.date);
  const later={...feed,candles:[...feed.candles,{...feed.candles.at(-1),time:Math.floor(feed.fetchedAt/1000)+86400}]};
  assert.deepEqual(inspect(later,frame,'SHORT'),out);
 }
});
test('institutional import handles blanks, duplicate partial records and conflicting revisions',()=>{
 const a=parseFlow(header+'\n2026-01-01,AAA,10,,100\n2026-01-02,AAA,10,0,100');
 const b=parseFlow(header+'\n2026-01-01,AAA,,20,');
 const merged=mergeFlow(a,b);assert.equal(merged.length,2);assert.equal(merged[0].p,20);
 assert.deepEqual(mergeFlow(merged,b),merged);
 assert.throws(()=>mergeFlow(merged,[{...merged[0],v:200}]));
 assert.throws(()=>parseFlow(header+'\n2026-02-31,AAA,4,5,100'));
});
test('calendar gaps break streaks; 504 sessions stay distinct; ratios use ratio of sums',()=>{
 const dates=Array.from({length:504},(_,i)=>new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10));
 const data=dates.map(date=>({date,symbol:'AAA',p:1,f:2,v:100}));
 const row=flowBoard(data,dates,504,dates[503])[0];
 assert.equal(row.quadrant,'Đồng thuận mua');assert.equal(row.streak,504);assert.equal(row.f.net,1008);assert.equal(row.f.ratio,.02);assert.equal(row.f.z,null);
 data.splice(-2,1);const g=flowBoard(data,dates,5,dates[503])[0];assert.equal(g.streak,1);assert.equal(g.f.net,null);
 const pair=[{...data[0],f:10,v:50},{...data[1],f:20,v:1000}];
 assert.equal(flowBoard(pair,dates,2,dates[1])[0].f.ratio,30/1050);
});

test('six institutional hypotheses use both computed flow and date-aligned price evidence',async()=>{
 const {classifyFlows}=await import('../src/institutional/study.mjs');
 const foreign={net:1,t60:-2,t5:2,t20:1,improving:true},prop={...foreign};
 const ctx={rs:.05,rsChange:.01,cmf:.1,cmfChange:.04,base:true,up:false};
 assert.deepEqual(classifyFlows({f:foreign,p:prop},ctx).sort(),['Early Accumulation','Foreign Reversal','Institutional Leader']);
 assert.deepEqual(classifyFlows({f:foreign,p:prop},null),['Foreign Reversal']);
 assert.ok(classifyFlows({f:{...foreign,net:-2},p:prop},ctx).includes('Foreign Absorption'));
 const risk=classifyFlows({f:{...foreign,net:-2},p:{...prop,net:-1}},{...ctx,rs:-.1,rsChange:-.04,cmf:-.1,up:true});
 assert.ok(risk.includes('Distribution Risk')&&risk.includes('Weak Bounce'));
});

test('retest from below and reclaim are separate from proximity',()=>{
 const box={low:100,high:120};
 const base=bars(2);base[0].close=98;
 assert.equal(boxState([...base.slice(0,1),{...base[1],close:99,low:97,high:102}],box).state,'Retest đáy từ dưới');
 assert.equal(boxState([...base.slice(0,1),{...base[1],close:102,low:97,high:103}],box).state,'Lấy lại đáy');
});
test('real snapshot BAF has distinct daily/monthly Darvas boundaries',()=>{
 const feed=JSON.parse(fs.readFileSync('docs/examples/vsa-baf-2023.json','utf8')).feeds.BAF;
 const d=inspect(feed,'D','MEDIUM'),m=inspect(feed,'M','MEDIUM');
 assert.equal(d?.boxes.find(b=>b.name==='Darvas')?.low,11529);
 assert.equal(m?.boxes.find(b=>b.name==='Darvas')?.low,8676);
});
