import assert from 'node:assert/strict';
import test from 'node:test';
import type {Feed} from '../src/model';
import {sectorWave,type SectorWaveGroup} from '../src/workspace/sector-wave';

const days=Array.from({length:25},(_,i)=>new Date(Date.UTC(2026,10,9+i)))
  .filter(day=>![0,6].includes(day.getUTCDay())).map(day=>day.toISOString().slice(0,10));
const stamp=(day:string,hour='17')=>Date.parse(`${day}T${hour}:00:00+07:00`);
const date=(index:number)=>days[index];
const group=(id:string,symbols:string[],parentId?:string):SectorWaveGroup=>({id,name:id,symbols,...(parentId?{parentId}:{})});

function feed({prior=0,current=0,oldValue=100,newValue=100,extra=false,early=false}: {
  prior?:number;current?:number;oldValue?:number;newValue?:number;extra?:boolean;early?:boolean;
}={}):Feed {
  const length=extra?12:11;
  const sessionDate=date(length-1);
  const fetchedAt=stamp(sessionDate,early?'15':'17');
  return {source:'VNDirect',frequency:'D1',candles:days.slice(0,length).map((day,i)=>{
    const close=i>10?1_000_000:i>5?(100+prior)*(1+current*(i-5)/500):100+prior*i/5;
    return {time:stamp(day,'08')/1_000,open:close,close,high:close,low:close,volume:1_000};
  }),sessionDate,fetchedAt,cached:false,activity:{source:'VNDirect stock_prices',fetchedAt,
    rows:days.slice(1,length).map((day,i)=>{
      const matchedValue=i>=10?1_000_000:i>=5?newValue:oldValue;
      return {date:day,matchedValue,matchedVolume:matchedValue>0?100:0,putThroughValue:1e12,putThroughVolume:1e8};
    }),
  }};
}

test('small banks can confirm a wave while their unchanged parent and large peers do not',()=>{
  const small=['SM1','SM2','SM3'],large=['LG1','LG2','LG3'],other=['O1','O2','O3','O4'];
  const universe=[...small,...large,...other];
  const feeds:Record<string,Feed>={VNINDEX:feed()};
  for (const symbol of small) feeds[symbol]=feed({current:5,newValue:140});
  for (const symbol of large) feeds[symbol]=feed({current:-1});
  for (const symbol of other) feeds[symbol]=feed({current:1});
  const wave=sectorWave(feeds,[...universe,'VNINDEX','VN30','SM1'],[
    group('bank',[...small,...large]),group('small',[...small,'SM1','ZZ'],'bank'),group('large',large,'bank'),
  ]);
  assert.deepEqual([wave.previousFrom,wave.previousTo,wave.from,wave.asOf],[date(1),date(5),date(6),date(10)]);
  assert.equal(wave.market.requested,10);
  assert.equal(wave.market.priceCovered,10);
  assert.ok(Math.abs(wave.market.currentReturnPct!-1.6)<1e-8);
  const {bank,small:mini,large:major}=wave.byGroup;
  assert.equal(mini.phase,'CONFIRMED');
  assert.equal(mini.price.advancing,3);
  assert.equal(mini.turnover.advancingAndExpanding,3);
  assert.equal(mini.symbols.length,3);
  assert.ok(Math.abs(mini.price.accelerationPp!-3.4)<1e-8);
  assert.ok(Math.abs(mini.turnover.exLeaderChangePct!-40)<1e-8);
  assert.ok(Math.abs(mini.turnover.shareChangePp!-(420/1120*100-30))<1e-8);
  assert.equal(major.phase,'WEAK');
  assert.equal(bank.symbols.length,6);
  assert.notEqual(bank.phase,'CONFIRMED');
  const partialCap=sectorWave(feeds,universe,[{...group('small',small,'bank'),capCoverage:{covered:3,total:6}}]).byGroup.small;
  assert.equal(partialCap.phase,'INSUFFICIENT');
  assert.match(partialCap.reason,/3\/6 mã ngành cha/);
});

test('a single price or cash leader does not confirm broad rotation',()=>{
  const feeds={VNINDEX:feed(),L1:feed({current:30,newValue:1_000}),L2:feed({current:-1,newValue:85}),
    L3:feed({current:-2,newValue:90}),O1:feed(),O2:feed(),O3:feed()};
  const report=sectorWave(feeds,Object.keys(feeds),[group('property',['L1','L2','L3'])]);
  const row=report.byGroup.property;
  assert.equal(row.phase,'MIXED');
  assert.equal(row.price.advancing,1);
  assert.equal(row.turnover.leaderSymbol,'L1');
  assert.ok(row.turnover.leaderSharePct!>=60);
  assert.ok(row.turnover.exLeaderChangePct!<0);
  assert.match(row.reason,/tập trung/i);
});

test('broad relative price with flat matching value is forming instead of confirmed',()=>{
  const feeds={VNINDEX:feed(),P1:feed({current:4}),P2:feed({current:3,newValue:105}),P3:feed({current:5,newValue:95}),
    O1:feed(),O2:feed(),O3:feed()};
  const row=sectorWave(feeds,Object.keys(feeds),[group('property',['P1','P2','P3'])]).byGroup.property;
  assert.equal(row.phase,'FORMING');
  assert.equal(row.price.beating,3);
  assert.equal(row.turnover.changePct,0);
  assert.equal(row.turnover.expanding,1);
});

test('missing dates, duplicates, and non-matched bases expose distinct coverage',()=>{
  const feeds={VNINDEX:feed(),A1:feed({current:4}),A2:feed({current:4}),A3:feed({current:4}),
    A4:feed({current:4}),A5:feed({current:4}),A6:feed({current:4}),O1:feed(),O2:feed(),O3:feed()};
  feeds.A2.candles.splice(4,1);
  feeds.A3.activity!.rows.push({...feeds.A3.activity!.rows[1]});
  feeds.A4.activity!.source='Bản ước lượng';
  feeds.A5.activity!.fetchedAt=stamp(date(10),'15');
  feeds.A6.activity=undefined;
  const {byGroup:{property,two}}=sectorWave(feeds,Object.keys(feeds),[
    group('property',['A1','A2','A3','A4','A5','A6']),group('two',['O1','O2']),
  ]);
  assert.equal(property.phase,'INSUFFICIENT');
  assert.equal(property.price.covered,5);
  assert.equal(property.turnover.covered,1);
  assert.match(property.reason,/GTGD/);
  assert.equal(two.phase,'INSUFFICIENT');
  assert.match(two.reason,/ít nhất 3 mã/);
});

test('VNINDEX, closed sessions and exact cutoffs prevent lookahead and inferred calendars',()=>{
  const symbols=['A1','A2','A3'];
  const groups=[group('bank',symbols)];
  const feeds={VNINDEX:feed(),A1:feed({current:7}),A2:feed({current:7}),A3:feed({current:7})};
  const later={VNINDEX:feed({extra:true}),A1:feed({current:7,extra:true}),A2:feed({current:7,extra:true}),A3:feed({current:7,extra:true})};
  const expected=sectorWave(feeds,symbols,groups);
  assert.deepEqual(sectorWave(later,symbols,groups,{through:date(10)}),expected);
  const provisional={...later,VNINDEX:feed({extra:true,early:true})};
  assert.deepEqual(sectorWave(provisional,symbols,groups),expected);
  assert.equal(sectorWave(provisional,symbols,groups,{through:date(11)}).asOf,null);
  assert.equal(sectorWave(later,symbols,groups,{through:'2026-11-15'}).byGroup.bank.phase,'INSUFFICIENT');
  const {VNINDEX,...noCalendar}=feeds;
  assert.equal(sectorWave(noCalendar,symbols,groups).asOf,null);
  assert.equal(sectorWave(noCalendar,symbols,groups).byGroup.bank.phase,'INSUFFICIENT');
});
