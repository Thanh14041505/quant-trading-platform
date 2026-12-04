import assert from 'node:assert/strict';
import test from 'node:test';
import type {Feed} from '../src/model';
import {marketCarpet} from '../src/market-map/market-carpet';

const days = Array.from({length:45},(_,i)=>new Date(Date.UTC(2026,9,20+i)))
  .filter(day=>![0,6].includes(day.getUTCDay())).map(day=>day.toISOString().slice(0,10));
const date = (index:number)=>days.at(index)!;
const banks = {id:'banks',name:'Ngân hàng'};

function feed(last:number,{omit,volume=100,source='VNDirect',fetchTime='18:00:00',cash}: {
  omit?: string; volume?: number; source?: string; fetchTime?: string; cash?: number;
}={}): Feed {
  const sessionDate = date(-1);
  const fetchedAt = Date.parse(`${sessionDate}T${fetchTime}+07:00`);
  const bars = days.filter(day=>day!==omit).map(day=>{
    const final = day===sessionDate;
    const close = final ? last : 100;
    return {time:Date.parse(day)/1_000,open:close,high:close,low:close,close,volume:final ? volume : 100};
  });
  return {source,frequency:'D1',candles:bars,fetchedAt,sessionDate,cached:false,...(cash!==undefined && {
    activity:{source:'VNDirect stock_prices',fetchedAt,rows:days.map(day=>({date:day,
      matchedVolume:cash===0 ? 0 : 100,matchedValue:cash,putThroughValue:20_000_000,putThroughVolume:10_000}))},
  })};
}

test('one vote per ticker, a fixed rổ quét median, and distinct flat and missing cells',()=>{
  const feeds = {VNINDEX:feed(99), KLB:feed(150), ACB:feed(95), MBB:feed(97), FPT:feed(100),
    CMG:feed(107,{source:'DEMO'}), NVB:feed(200,{omit:date(-2)})};
  const scope = ['VNINDEX','VN30','KLB','ACB','MBB','MBB','FPT','CMG','NVB'];
  const groups = {KLB:banks,ACB:banks,MBB:banks,NVB:banks};
  const report = marketCarpet(feeds,scope,{},20,'live');
  const byIndustry = marketCarpet(feeds,scope,groups,20,'live');
  assert.equal(report.asOf,date(-1));
  assert.equal(report.from,date(-21));
  assert.equal(report.calendarSource,'VNINDEX');
  assert.deepEqual([report.market.total,report.market.valid,report.market.up,report.market.flat,report.market.down], [6,4,1,1,2]);
  assert.ok(Math.abs(report.benchmark! + 1.5) < 1e-8);
  const bank = byIndustry.groups.find(group=>group.industry.id===banks.id)!;
  assert.equal(bank.stocks[0].symbol,'KLB');
  assert.equal(bank.stocks.at(-1)?.returnPct,null);
  assert.ok(Math.abs(bank.median! + 3) < 1e-8);
  assert.equal(bank.aboveScan,1);
  assert.equal(byIndustry.benchmark,report.benchmark);
});

test('eligibility is independent by period and the current candle requires a closed VN session',()=>{
  const feeds = {VNINDEX:feed(108,{fetchTime:'15:00:00'}), FPT:feed(250,{fetchTime:'15:07:00'}),
    PCB:feed(250,{omit:date(-11)}), NVB:feed(250,{omit:date(-12)})};
  const scope = ['FPT','PCB','NVB'];
  const one = marketCarpet(feeds,scope,{},1,'live');
  const month = marketCarpet(feeds,scope,{},20,'live');
  assert.equal(one.asOf,date(-2));
  assert.equal(month.asOf,one.asOf);
  assert.equal(one.market.flat,3);
  assert.equal(month.market.flat,1);
  assert.equal(month.market.valid,1);
  assert.equal(month.benchmark,null);
});

test('uses matched cash for concentration, and reads D1 RVOL without lookahead',()=>{
  const feeds = {VNINDEX:feed(100), FPT:feed(108,{volume:220,cash:80e9}),CMG:feed(105,{volume:60,cash:20e9}),
    ELC:feed(99,{cash:100e9}), VTP:feed(101,{cash:0})};
  const scope = ['FPT','CMG','ELC','VTP'];
  const group = marketCarpet(feeds,scope,{},5,'live').groups[0];
  assert.deepEqual(group.matchedLeader,{symbol:'FPT',share:.8});
  assert.equal(group.upVolume,1);
  assert.equal(group.upVolumeCoverage,3);
  assert.equal(group.stocks[0].volumeRatio,2.2);
  assert.equal(group.stocks.find(stock=>stock.symbol==='VTP')?.avgMatchedValue,0);

  feeds.CMG.activity!.rows.push({...feeds.CMG.activity!.rows.at(-1)!});
  const missing = marketCarpet(feeds,scope,{},5,'live').groups[0];
  assert.equal(missing.up,3);
  assert.equal(missing.matchedLeader,null);
  assert.equal(missing.stocks.find(stock=>stock.symbol==='CMG')?.avgMatchedValue,null);
});
