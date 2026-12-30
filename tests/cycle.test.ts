import test from 'node:test';
import assert from 'node:assert/strict';
import {screenedQuadrant,discountLabel,business,decision,rolling,valuationGap,zone,validatePack} from '../src/cycle/valuation.mjs';
import {tapeAt} from '../src/cycle/monitor.mjs';
import {evaluate} from '../src/cycle/simulation.mjs';
import {examplePack} from '../src/cycle/example.mjs';
import {scenario} from '../src/cycle/scenarios.mjs';
import {historyStats} from '../src/hold/history.mjs';

test('valuation zones, thresholds and sector scenario units',()=>{
 assert.equal(valuationGap(.9,1.5)?.discount,.4);
 assert.ok(Math.abs(valuationGap(.9,1.5)!.upside-2/3)<1e-9);
 assert.equal(business(null,.2),null);
 assert.equal(decision(9,.2,.15),'Cheap but risky');
 assert.equal(decision(10,.2,.1),'Accumulation candidate');
 assert.ok(zone(25)?.startsWith('P25'));
 assert.equal(scenario('rnav',[600,200,10]),40000);
 assert.equal(scenario('dcf',[10,0,10,0,0,1])!.toFixed(), '100000');
 assert.equal(scenario('dcf',[10,0,8,8,0,1]),null);
});
test('rolling ranks match scanner using strict prior days and tied values',()=>{
 const rank=rolling(1),rows:any[]=[];
 for(const b of examplePack().bars.slice(0,530)){
  const v=Math.round(b.close/5000);
  const p=rank(b.date,v);
  if(rows.length%31===0)assert.equal(p,historyStats(rows,'ABC','pb',v,1,b.date).percentile);
  rows.push({code:'ABC',ratioCode:'PRICE_TO_BOOK',reportDate:b.date,value:v});
 }
});
test('causal study observes publication, next open, costs, reserve and unavailable regimes',()=>{
 const pack=examplePack(),r=evaluate(pack,{period:'2022'});
 assert.deepEqual(r.orders.map(o=>o.side),['Mua 1','Mua 2','Mua 3','Mua 4']);
 assert.ok(r.orders.every(o=>o.day>o.signal&&o.qty%100===0));
 assert.ok(r.cash>=15000000&&r.covered===r.sessions);
 assert.deepEqual(evaluate({...pack,reports:[...pack.reports,{...pack.reports[0],availableOn:'2025-12-31',roe:-1}]},{period:'2022'}),r);
 assert.equal(evaluate(pack,{period:'2026'}).ret,null);
 const late={...pack,reports:pack.reports.map(v=>({...v,availableOn:'2026-01-01'}))};
 assert.equal(evaluate(late,{period:'2022'}).covered,0);
 assert.throws(()=>validatePack({...pack,actionsComplete:false}));
});
test('a split changes holdings and per-share denominator on the same basis',()=>{
 const a=examplePack(),cut='2022-10-03';
 const b={...a,bars:a.bars.map(x=>x.date<cut?x:{...x,split:x.date===cut?2:1,open:x.open/2,close:x.close/2}),reports:a.reports.map(x=>x.periodEnd<cut?x:{...x,bvps:x.bvps/2,eps:x.eps/2})};
 const r=evaluate(a,{period:'2022'}),s=evaluate(b,{period:'2022'});
 assert.equal(s.latest?.current,r.latest?.current);
 assert.equal(s.shares,2*r.shares);assert.equal(s.ret,r.ret);
 const div={...a,bars:a.bars.map(x=>x.date===cut?{...x,dividend:100}:x)};
 assert.equal(evaluate(div,{period:'2022'}).dividends,r.shares*100);
});

const tapeDay='2026-11-27';
function tapeFeed(price:(i:number)=>number){
 const dates=[];
 for(let t=Date.parse(tapeDay+'T07:00:00+07:00');dates.length<65;t-=864e5){
  if([0,6].includes(new Date(t).getUTCDay()))continue;
  dates.unshift(t/1000);
 }
 return {source:'fixture',candles:dates.map((time,i)=>{
  const close=price(i);
  return {time,open:close-1,high:close+.5,low:close-2,close,volume:1000};
 })};
}

test('sector cycle reports only a sufficiently covered common cohort within the Hold list',()=>{
 const benchmark=tapeFeed(()=>100),rising=tapeFeed(i=>100+i),strong=tapeFeed(i=>100+2*i),falling=tapeFeed(i=>180-i);
 const group1={id:'G1',name:'Tên ngành trùng'},group2={id:'G2',name:'Tên ngành trùng'};
 const entries={A1:group1,A2:group1,A3:group1,A4:group1,B1:group2,B2:group2,B3:group2,B4:group2,B5:group2};
 const feeds={VNINDEX:benchmark,A1:rising,A2:strong,A3:falling,B1:rising,B2:strong,B3:falling,U1:rising,OUTSIDE:strong};
 const tape=tapeAt(feeds,tapeDay,entries,[...Object.keys(entries),'U1','A1','VNINDEX','VN30']);
 assert.equal(tape.benchmark.ready,true);
 assert.deepEqual([tape.market?.n,tape.market?.total,tape.market?.coverage,tape.market?.ready],[7,10,70,true]);
 assert.equal(tape.market?.state,'Expansion');
 const [first,second,unknown]=tape.groups;
 assert.deepEqual(tape.groups.map(g=>g.id),['G1','G2','__unknown']);
 assert.deepEqual(first.eligible,['A1','A2','A3']);
 assert.deepEqual(first.excluded,[{symbol:'A4',reason:'missing'}]);
 assert.deepEqual([first.n,first.total,first.coverage,first.ready],[3,4,75,true]);
 assert.equal(first.breadth,2/3);
 assert.equal(first.lows,1/3);
 assert.ok(Math.abs(first.cmf!-.6)<1e-8);
 assert.ok(Math.abs(first.rs!-((164/104-1)+(228/108-1)+(116/176-1))/3)<1e-9);
 assert.equal(first.sectorState,'Dẫn dắt');
 assert.deepEqual([second.n,second.total,second.coverage,second.ready],[3,5,60,false]);
 assert.deepEqual([second.breadth,second.cmf,second.rs,second.sectorState],[null,null,null,'Thiếu độ phủ']);
 assert.equal(second.observations.length,3);
 assert.equal(unknown.sectorState,null);
});

test('sector cycle discloses the specific missing date, volume, history and benchmark cases',()=>{
 const benchmark=tapeFeed(()=>100),valid=tapeFeed(i=>100+i);
 const withBars=(candles:typeof valid.candles)=>({...valid,candles});
 const zeroToday=withBars(valid.candles.map((b,i)=>({...b,volume:i===64?0:b.volume})));
 const zeroEarlier=withBars(valid.candles.map((b,i)=>({...b,volume:i===62?0:b.volume})));
 const wrongCalendar=withBars(valid.candles.filter((_,i)=>i!==55));
 const feeds={VNINDEX:benchmark,AAA:zeroEarlier,BBB:wrongCalendar,CCC:zeroToday,DDD:withBars(valid.candles.slice(0,-1)),EEE:withBars(valid.candles.slice(-60))};
 const scope=[...Object.keys(feeds),'FFF'];
 const tape=tapeAt(feeds,tapeDay,{},scope);
 assert.deepEqual(tape.market?.eligible,['AAA']);
 assert.deepEqual(tape.market?.excluded,[
  {symbol:'BBB',reason:'calendar'},{symbol:'CCC',reason:'noTrade'},{symbol:'DDD',reason:'offSession'},
  {symbol:'EEE',reason:'priceWindow'},{symbol:'FFF',reason:'missing'},
 ]);
 assert.deepEqual(tape.market?.counts,{missing:1,offSession:1,priceWindow:1,benchmark:0,calendar:1,noTrade:1,volume:0});
 const benchmarkMissing=tapeAt({...feeds,VNINDEX:withBars(benchmark.candles.slice(-60))},tapeDay,{},scope);
 assert.deepEqual(benchmarkMissing.benchmark,{ready:false,count:60,expected:61,reason:'history'});
 assert.equal(benchmarkMissing.market?.n,0);
 assert.equal(benchmarkMissing.market?.total,6);
 assert.equal(benchmarkMissing.market?.counts.benchmark,5);
 const noSession=tapeAt(feeds,null,{},scope);
 assert.equal(noSession.benchmark.reason,'session');
 assert.equal(noSession.market?.total,6);
});

test('Ma trận tách chất lượng chưa xác nhận và hiển thị đúng chiều chênh lệch',()=>{
 assert.equal(screenedQuadrant(32,.14,true),'Accumulate');
 assert.equal(screenedQuadrant(32,.14,false),'Chưa xác nhận');
 assert.equal(screenedQuadrant(60,.14,false),'Chưa xác nhận');
 assert.equal(screenedQuadrant(32,-.01,true),'Value trap?');
 assert.equal(screenedQuadrant(32,null,true),'Thiếu dữ liệu');
 assert.equal(discountLabel(-1.462),'Cao hơn trung vị 146,2%');
 assert.equal(discountLabel(.155),'Thấp hơn trung vị 15,5%');
 assert.equal(discountLabel(null),'—');
});
