import assert from 'node:assert/strict';
import test from 'node:test';
import {demoSeries} from '../src/quant/demo-data';
import {overviewMarket} from '../src/overview/market';
import {closeExtreme,contraction,impact,streak} from '../src/overview/highlights';
import {holdMetrics,mergeDaily,type Metrics} from '../src/overview/evidence';
import {treemap} from '../src/overview/treemap';

const day='2026-12-11',now=Date.parse(day+'T16:30:00+07:00');
function series(){
  return {source:'DEMO',sessionDate:day,fetchedAt:now,cached:false,
    candles:demoSeries('FPT',35,now).map(b=>({...b,open:100,low:99,high:101,close:100,volume:100}))};
}
function quote(feed:ReturnType<typeof series>){
  return overviewMarket({VNINDEX:series(),AAA:feed},['AAA'],{},true).quotes[0];
}

test('treemap covers the viewport once, respects weights and stable order without mutating input',()=>{
  const input=[{name:'Z',weight:3},{name:'A',weight:6},{name:'C',weight:1},{name:'D',weight:0}];
  const box={x:0,y:0,width:900,height:400};
  const tiles=treemap(input,box);
  assert.equal(input[0].name,'Z');
  assert.equal(tiles.length,3);
  assert.deepEqual(tiles,treemap([...input].reverse(),box));
  for(const {box:a,item} of tiles){
    assert.equal(a.width*a.height/360000,item.weight/10);
    for(const {box:b} of tiles){
      if(a===b)continue;
      assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);
    }
  }
});

test('streak compounds closing moves, stops on a missing session, a zero trade or a flat close',()=>{
  const a=series();
  a.candles.slice(-4).forEach((b,i)=>b.close=100+i);
  assert.equal(streak(quote(a))?.count,3);
  assert.ok(Math.abs(streak(quote(a))!.change-3)<1e-9);
  a.candles.at(-2)!.volume=0;
  assert.equal(streak(quote(a)),null);
  a.candles.at(-2)!.volume=10;
  a.candles.splice(-3,1);
  assert.equal(streak(quote(a)),null);
  const b=series();
  b.candles.slice(-12).forEach((c,i)=>c.close=100-i);
  assert.equal(streak(quote(b))!.count,10);
  assert.ok(streak(quote(b))!.change<0);
});

test('extremes require direction, valid range and trades',()=>{
  const f=series(),last=f.candles.at(-1)!;
  last.close=last.high;
  assert.equal(closeExtreme(quote(f)),1);
  last.close=last.low;
  assert.equal(closeExtreme(quote(f)),0);
  last.close=last.high=last.low=last.open;
  assert.equal(closeExtreme(quote(f)),null);
  last.low=95;last.close=99;last.volume=0;
  assert.equal(closeExtreme(quote(f)),null);
});

test('drying after a surge uses the prior 20 bars and all following closes at both 3 and 5 sessions',()=>{
  for(const age of [3,5]){
    const f=series(),pop=f.candles.at(-age-1)!;
    pop.close=103;pop.high=104;
    pop.volume=150;
    f.candles.slice(-age).forEach((b,i)=>{b.close=102;b.high=103;b.volume=100-i*5;});
    const read=contraction(quote(f))!;
    assert.equal(read.ratio,1.5);
    assert.equal(read.age,age);
    assert.ok(Math.abs(read.drop-100*(1-(age===3?95:90)/150))<1e-8);
    f.candles.at(-2)!.close=98;
    assert.equal(contraction(quote(f)),null);
    f.candles.at(-2)!.close=102;
    // Phiên đầu sau nến gốc phải có khớp lệnh để so khối lượng.
    f.candles.at(-age)!.volume=0;
    assert.equal(contraction(quote(f)),null);
  }
});

test('an unfinished session cannot start a streak or produce an extreme',()=>{
  const index=series(),a=series();
  index.fetchedAt=a.fetchedAt=now-3600e3;
  a.candles.slice(-3).forEach((b,i)=>{b.close=b.high=101+i;});
  const q=overviewMarket({VNINDEX:index,AAA:a},['AAA'],{},true).quotes[0];
  assert.equal(q.price,102);
  assert.equal(streak(q),null);
  assert.equal(q.sessions.at(-1)?.time,a.candles.at(-2)?.time);
});

test('HOSE contribution uses the entire preceding cap denominator and does not invent points for partial coverage',()=>{
  const f=series();
  f.candles.at(-1)!.close=102;
  const q=quote(f);
  const prev='2026-12-10';
  const cap=(symbol:string,valueVnd:number,reportDate=prev)=>({symbol,valueVnd,reportDate,fetchedAt:now,source:'VNDirect Finfo' as const});
  const list=['AAA','BBB','CCC'];
  const data=[cap('AAA',2),cap('BBB',3),cap('CCC',5),cap('AAA',500,day),cap('ZZZ',1000)];
  const full=impact([q],list,data,prev,1500)!;
  assert.ok(full.points);
  assert.ok(Math.abs(full.rows[0].value-6)<1e-8);
  const partial=impact([q],list,[...data,cap('CCC',6)],prev,1500)!;
  assert.equal(partial.points,false);
  assert.ok(Math.abs(partial.rows[0].value-.8)<1e-8);
  assert.equal(impact([q],list,[cap('AAA',1,day)],prev,1500),null);
});

test('dated multiples read saved history, ignore stale/future/conflicting data and keep P/E and P/B independent',()=>{
  const bundle={symbol:'AAA',fetchedAt:now,ratios:{pe:{value:9,date:'2026-11-30'},pb:{value:3,date:'2026-12-12'}},
    history:{pe:{series:{dates:['2026-12-12','2026-12-09'],values:[99,12]}}}};
  const row=holdMetrics(bundle,'AAA',day,now)!;
  assert.deepEqual(row.pe,{date:'2026-12-09',value:12});
  assert.equal(row.pb,null);
  const raw=(ratioCode:string,value:number,reportDate=day)=>({code:'AAA',ratioCode,value,reportDate});
  mergeDaily(row,[raw('PRICE_TO_EARNINGS',14),raw('PRICE_TO_BOOK',1.1),raw('PRICE_TO_BOOK',1.2)],day);
  assert.deepEqual(row.pe,{date:day,value:14});
  assert.equal(row.pb,null);
  mergeDaily(row,[raw('PRICE_TO_EARNINGS',80,'2026-12-08'),raw('PRICE_TO_BOOK',1.23,'2026-12-10')],day);
  assert.equal(row.pe?.value,14);
  assert.deepEqual(row.pb,{date:'2026-12-10',value:1.23});
  const empty:Metrics={symbol:'AAA',pe:null,pb:null,roe:null};
  mergeDaily(empty,[raw('PRICE_TO_EARNINGS',9,'2026-11-30'),raw('PRICE_TO_BOOK',3,'2026-12-12')],day);
  assert.equal(empty.pe,null);assert.equal(empty.pb,null);
});
