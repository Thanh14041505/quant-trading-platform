import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import type {Candle} from '../src/quant/types';
import {defaults,type Feed,type Analysis} from '../src/model';
import type {RecommendReport} from '../src/recommend/engine';
import {settingsKey} from '../src/desk/settings-key';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {backtestDefaults,simulate} from '../src/backtest';
import {fillPrice,tickSize,lockedSide} from '../src/quant/fills';
import {captureForward,settleTicket,scoreForward,calibration,type ForwardSignal} from '../src/signal-events/forward';
import {TicketResults} from '../src/signal-events/ForwardBook';
import {InfoKind} from '../src/recommend/InfoKind';

const bar=(i:number,close=20000,spread=100):Candle=>({time:1704099600+i*86400,open:close,high:close+spread,low:close-spread,close,volume:1e6});
const clock=(session:string)=>Date.parse(session+'T16:15:00+07:00');
const session=day(bar(0).time),now=clock(session);
const costs={buyFee:0,sellFee:0,sellTax:0,slippage:0};
const t:ForwardSignal={id:session+'/AAA',symbol:'AAA',provider:'VNDirect',session,observedAt:now,knownAt:now,
 source:'SCANNER',status:'READY',score:78,playbook:'PULLBACK',vsa:'NONE',regime:'BULL',close:20000,
 low:19800,high:20200,stop:18800,target:22000,costs,minSellSessions:3};
const buy={ready:true,buy:true,sell:false,reason:'fixture',anchor:t.close,stop:t.stop};
const simulateTicket=(bars:Candle[])=>simulate([bar(0),...bars],new Map([[0,buy]]),
 {...backtestDefaults(defaults),...costs,stopPct:6,takeProfitPct:10,trailingPct:0,minSellSessions:3});
function feeds(n:number):Record<string,Feed>{
 const candles=Array.from({length:n+1},(_,i)=>bar(i));
 const sessionDate=day(candles[n].time);
 const f={source:'VNDirect',fetchedAt:clock(sessionDate),sessionDate,cached:false};
 return {AAA:{...f,priceBasis:'ADJUSTED_OHLC',unit:'VND',candles},
  VNINDEX:{...f,priceBasis:'INDEX_RAW',unit:'INDEX_POINTS',candles:candles.map(b=>({...b}))}};
}

test('statutory ticks round against execution on both sides of price boundaries and each exchange',()=>{
 for(const exchange of ['HOSE','HNX','UPCOM',undefined] as const){
  for(const price of [5011,9999,10000,10045,49999,50000,50145]){
   for(const side of ['BUY','SELL'] as const){
    const fill=fillPrice(price,side,.001,exchange);
    assert.equal(fill%tickSize(fill,exchange),0);
    assert.ok(side==='BUY'?fill>=price*1.001:fill<=price*.999);
   }
  }
 }
 assert.deepEqual([9999,10000,50000].map(p=>tickSize(p)),[10,50,100]);
 assert.equal(lockedSide(bar(1,21400,0),20000,undefined,'BUY'),true);
 assert.equal(lockedSide(bar(1,21400,0),20000,'HNX','BUY'),false);
 assert.equal(lockedSide(bar(1,23000,0),20000,'UPCOM','BUY'),true);
});

test('three floor locks including T+3 force a real loss beyond SL in both replay and backtest',()=>{
 const bars=[bar(1),bar(2,18600,0),bar(3,17300,0),bar(4,16100,0),bar(5,16000)];
 assert.equal(settleTicket(t,bars.slice(0,4),4).state,'LOCKED');
 assert.equal(simulateTicket(bars.slice(0,4)).trades.length,0);
 const out=settleTicket(t,bars,4),trade=simulateTicket(bars).trades[0];
 assert.ok(out.state==='CLOSED'&&out.barrier==='SL'&&out.deferred);
 assert.equal(out.entry,trade.entry);assert.equal(out.exit,trade.exit);assert.equal(out.exit,16000);
 assert.ok(Math.abs(out.netPct+20)<1e-10);
 assert.equal(trade.exitTime,bars[4].time);
 const ceiling=[bar(1,21400,0),...bars.slice(1)];
 assert.equal(simulateTicket(ceiling).trades.length,0);
 assert.equal(settleTicket({...t,high:21500},ceiling,5).state,'NO_FILL');
});

test('barrier priority, delayed exits, invalid prices, zero volume, no entry retries',()=>{
 const bars=[bar(1),bar(2),bar(3),bar(4),bar(5)];
 const settle=(b:Candle[])=>settleTicket(t,b,5);
 const closed=settle(bars);
 assert.ok(closed.state==='CLOSED'&&closed.barrier==='TIME'&&!closed.deferred);
 const amb=[...bars.slice(0,3),bar(4,20000,3000),bar(5)];
 const first=settle(amb);
 assert.ok(first.state==='CLOSED'&&first.barrier==='SL'&&first.exit===simulateTicket(amb).trades[0].exit);
 const tp=settle([bar(1),bar(2,22000),bar(3),bar(4,21000),bar(5)]);
 assert.deepEqual(tp,closed);
 const reversal=settle([bar(1),bar(2,22000),bar(3,18000),bar(4,19000),bar(5)]);
 assert.ok(reversal.state==='CLOSED'&&reversal.barrier==='SL'&&reversal.deferred&&reversal.exit===19000);
 const reachable=settle([...bars.slice(0,3),bar(4,22000),bar(5)]);
 assert.ok(reachable.state==='CLOSED'&&reachable.barrier==='TP1'&&!reachable.deferred);
 const suspended=[bar(1),{...bar(2),high:23000,volume:0},...bars.slice(2)];
 assert.deepEqual(settle(suspended),closed);
 assert.equal(simulateTicket(suspended).trades.length,0);
 const protectedExit=[...bars.slice(0,3),{...bar(4,20000,3000),volume:0},bar(5,18500)];
 const delayed=settle(protectedExit);
 assert.ok(delayed.state==='CLOSED'&&delayed.barrier==='SL'&&delayed.deferred&&delayed.exit===18500);
 const trade=simulateTicket(protectedExit).trades[0];
 assert.equal(trade.exitTime,protectedExit[4].time);assert.equal(trade.exit,delayed.exit);
 assert.equal(settle([{...bar(1),volume:0},...bars.slice(1)]).state,'NO_FILL');
 assert.equal(settle([{...bar(1),open:NaN},...bars.slice(1)]).state,'MISSING');
 assert.equal(settleTicket({...t,stop:t.close},bars,5).state,'MISSING');
 assert.equal(settle([bar(1,20400),...bars.slice(1)]).state,'NO_FILL');
 assert.equal(settle(bars.slice(0,-1)).state,'PENDING');
});

test('first observation is copied, live only, aligned to prices and known settings at issue',()=>{
 const f=feeds(0);
 const p={symbol:'AAA',price:t.close,buyZone:[t.low,t.high],stop:t.stop,targets:[t.target],score:t.score};
 const a={row:{symbol:'AAA'},feed:f.AAA,analysisSettingsKey:settingsKey(defaults),vsa:'NONE',primaryId:'PULLBACK'} as Analysis;
 const report={asOf:session,regime:'BULL',issued:[p],tplusExecution:new Map([['AAA',{source:'SCANNER',status:'READY'}]])} as unknown as RecommendReport;
 const read=(mode='live',at=now)=>captureForward(report,[a],f,defaults,mode,at);
 const first=read();assert.equal(first.length,1);assert.deepEqual(first,read());
 assert.equal(first[0].id,t.id);assert.equal(first[0].knownAt,now);
 assert.equal(first[0].decision,undefined);
 const revision='1234567890abcdef';
 report.decisionRun={id:revision,snapshot:{mode:'live',asOf:session,settingsKey:settingsKey(defaults)},records:[
  {runId:revision,symbol:'AAA',finalStatus:'READY',source:'SCANNER',selectedId:'selected',
   candidates:[{id:'selected',setupId:'RULE:RETEST',signalAt:session,confirmedAt:session}]},
 ]} as unknown as NonNullable<RecommendReport['decisionRun']>;
 const tagged=read()[0];
 assert.equal(tagged.id,first[0].id);
 assert.match(tagged.decision?.settingsId??'',/^[a-f0-9]{16}$/);
 assert.deepEqual(tagged.decision,{revision,setup:'RULE:RETEST',signalAt:session,confirmedAt:session,settingsId:tagged.decision!.settingsId});
 report.decisionRun.records[0].finalStatus='WAIT';
 assert.equal(read()[0].decision,undefined);
 assert.deepEqual(read('demo'),[]);assert.deepEqual(read('live',now-1),[]);assert.deepEqual(read('live',now+864e5),[]);
 assert.deepEqual(captureForward(report,[a],f,{...defaults,buyFee:1},'live',now),[]);
 p.targets[0]=24000;p.buyZone[0]=19000;
 assert.equal(first[0].target,t.target);assert.equal(first[0].low,t.low);
 f.AAA.priceBasis='RAW_OHLC';assert.deepEqual(read(),[]);
});

test('30-session replay never shifts an observation across gaps or consults outcomes past a closed horizon',()=>{
 assert.equal(scoreForward(t,feeds(4),5).state,'PENDING');
 for(const h of [5,10,20]){
  const full=feeds(30),expected=scoreForward(t,feeds(h),h);
  assert.equal(expected.state,'CLOSED');
  full.AAA.candles[h+1].close=NaN;
  assert.deepEqual(scoreForward(t,full,h),expected);
  full.AAA.candles.splice(2,1);
  assert.equal(scoreForward(t,full,h).state,'MISSING');
 }
 const revised=feeds(30);revised.AAA.candles[0].close+=10;
 assert.equal(scoreForward(t,revised,5).state,'MISSING');
});

test('calibration by playbook/regime, status and VSA hides rates until 30 closed trades',()=>{
 const result=settleTicket(t,[bar(1),bar(2),bar(3),bar(4),bar(5,20100)],5);
 const records=Array.from({length:29},()=>({ticket:t,result}));
 records.push({ticket:t,result:{state:'NO_FILL'}});
 for(const by of ['regime','score','vsa'] as const){
  assert.equal(calibration(records,by)[0].winRate,null);
  assert.equal(calibration([...records,records[0]],by)[0].winRate,100);
 }
 const html=renderToStaticMarkup(<TicketResults rows={records}/>);
 assert.match(html,/Chưa đủ dữ liệu/);assert.doesNotMatch(html,/tin cậy/i);
 const labels=renderToStaticMarkup(<><InfoKind of="price"/><InfoKind of="score"/><InfoKind of="economics"/><InfoKind of="levels"/></>);
 assert.match(labels,/Quan sát.*Suy ra.*Ước lượng.*Giả thuyết/);
});
