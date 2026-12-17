import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyze,defaults,type Feed} from '../src/model';
import {makeLongTicket,ticketEntry,decide,type Playbook} from '../src/execution';
import {boardFor,estimate,limitsFor,meetsLimits,priceTicket,priceDiagnostic,roundUp,solveEntry} from '../src/entry-pricing';
import {tickSize} from '../src/quant/fills';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {prepareSignals} from '../src/recommend/engine';
import {calibration,settleTicket,type ForwardSignal} from '../src/signal-events/forward';

const s=defaults;
const rules=limitsFor('PULLBACK',s);
function ticket(sl=9700,targets=[11000],quote=10000){
 const raw=makeLongTicket({low:9991,high:10400,sl,entrySource:'test',targets:[],targetSource:'test',
  structure:{atr:240,minProfitPct:3,stopSource:'test',
   levels:targets.map(value=>({value,label:'swing',kind:'SWING',major:true,frame:'D'}))},
  projectedTarget:14000},quote,s)!;
 return priceTicket(raw,quote,s,rules);
}
const play=(t:ReturnType<typeof ticket>)=>({id:'PULLBACK',candidate:true,triggerOk:true,blockers:[],ticket:t,
 countertrend:false,evidence:[],name:'test'} as unknown as Playbook);

test('buy zone is exactly the admissible grid, including HOSE tier crossings and conservative fills',()=>{
 for(const board of ['HOSE','HNX','UPCOM'] as const){
  for(const low of [9051,9901,10001,12156,48953,49901,50123]){
   for(const slippage of [0,.1,.5]){
    const settings={...s,slippage},sl=low*.973,tp=low*1.098,atr=low*.025,high=low*1.064;
    const limits=limitsFor('PULLBACK',settings,board);
    const {zone}=solveEntry(low,high,sl,tp,atr,limits,settings);
    const allowed:number[]=[];
    for(let q=roundUp(low,board);q<=high;q+=tickSize(q,board)){
      const e=estimate(q,sl,tp,settings,board)!;
      if(meetsLimits(e,e.fill,sl,atr,limits)&&tp>=q*1.03&&tp-q>=atr)allowed.push(q);
    }
    assert.deepEqual(zone,allowed.length?{low:allowed[0],high:allowed.at(-1)}:null);
   }
  }
 }
});
test('risk and position size use the capped fill, fees and taxes once, and whole lots',()=>{
 const t=ticket(),z=ticketEntry(t)!;
 assert.equal(z.low,10000);
 assert.ok(z.high<t.high);
 const e=t.pricing!.atCap!;
 assert.equal(e.buy,e.fill*(1+s.buyFee/100));
 assert.equal(e.risk,e.buy-e.stopped*(1-(s.sellFee+s.sellTax)/100));
 assert.ok(t.loss<=s.capital*s.risk/100 && t.position<=s.capital*s.maxPosition/100);
 assert.equal(t.shares%100,0);
 assert.equal(t.loss,t.shares*e.risk);
 assert.equal(decide(play(t),10000,s).decision,'BUY_NOW');
 assert.equal(decide(play(t),z.high+50,s).decision,'WAIT_PRICE');
 assert.equal(decide(play(t),9995,s).decision,'WAIT_PRICE');
 assert.equal(decide({...play(t),blockers:['risk']},10000,s).decision,'BLOCKED');
});
test('keep the actual nearest TP and invalidation, even with a much more attractive extension',()=>{
 for(const t of [ticket(9700,[10150,13500]),ticket(7900,[15000]),ticket(9700,[])]){
  assert.equal(ticketEntry(t),null);
  assert.equal(t.shares,0);
  assert.equal(t.loss,0);
  assert.ok(!['BUY_NOW','PROBE'].includes(decide(play(t),10000,s).decision));
 }
 assert.equal(ticket(9700,[10150,13500]).tp1,10150);
 assert.equal(ticket(7900,[15000]).sl,7900);
 assert.equal(ticket(9700,[]).pricing?.binding,'PROJECTION');
});
test('strict mode can only shrink a zone and a stricter user minimum remains effective',()=>{
 const t=ticket();
 const strict=limitsFor('PULLBACK',{...s,planMode:'STRICT'});
 assert.equal(strict.rr,2);
 assert.equal(strict.minNet,5);
 assert.ok(priceTicket(t,10000,s,strict).maxBuyPrice<=t.maxBuyPrice);
 assert.equal(limitsFor('BREAKOUT',{...s,minRR:4}).rr,4);
 assert.equal(boardFor({...s,boardOverrides:'MML,UPCOM\nCEO,HNX'},'CEO'),'HNX');
 assert.equal(boardFor({...s,defaultExchange:'HNX'},'XXX'),'HNX');
});
test('a quote at the cap survives one slippage charge, a stressed fill fails the frozen risk check',()=>{
 const t=ticket(),zone=ticketEntry(t)!;
 const trade:ForwardSignal={id:'test',symbol:'AAA',session:'2026-01-01',observedAt:0,knownAt:0,
   source:'SCANNER',status:'READY',score:100,regime:'BULL',playbook:'PULLBACK',vsa:'NONE',provider:'test',
   ...zone,close:10000,stop:t.sl,target:t.tp1,minSellSessions:3,costs:s,
   limits:rules,atr:t.minMove,exchange:rules.board};
 const future=Array.from({length:5},(_,time)=>({time:1710000000+time*86400,open:zone.high,
   high:zone.high+50,low:zone.high-50,close:zone.high,volume:1e6}));
 const result=settleTicket(trade,future,5);
 assert.ok(result.state==='CLOSED');
 assert.equal(result.entry,t.pricing!.atCap!.fill);
 assert.equal(settleTicket({...trade,costs:{...s,slippage:4}},future,5).state,'NO_FILL');
 const gap=[{...future[0],open:zone.high+50},...future.slice(1)];
 const missed=settleTicket(trade,gap,5);
 assert.deepEqual(missed,{state:'NO_FILL',revisited:true});
 const [g]=calibration([{ticket:trade,result:{...result,mae:-3,mfe:2}},{ticket:trade,result:missed}],'setup');
 assert.equal(g.revisited,1);
 assert.equal(g.n,1);
 assert.ok(Math.abs(g.meanR!-result.netPct/t.pricing!.atCap!.netLossPct)<1e-9);
 assert.equal(g.meanMae,-3);
 assert.equal(g.meanMfe,2);
 assert.equal(g.winRate,null);
});

const {feeds}:{feeds:Record<string,Feed>}=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8'));
function replay(symbol:string,sessionDate:string,planMode:'BALANCED'|'CLASSIC'){
 const clock=Date.parse(sessionDate+'T16:30:00+07:00'),sub:Record<string,Feed>={};
 for(const k of [symbol,'VNINDEX']){
  const f=feeds[k],candles=f.candles.filter(b=>day(b.time)<=sessionDate).slice(-800);
  sub[k]={...f,candles,sessionDate,fetchedAt:clock};
 }
 const settings={...s,bars:800 as const,planMode};
 const a=analyze(symbol,sub[symbol],sub.VNINDEX,settings,false,false,clock);
 return {a,status:prepareSignals([a],sub,settings,'live',clock).tplusExecution.get(symbol)!.status};
}
test('NAB 12,207 → 12,416 stays a resistance observation with no executable order',()=>{
 const {a,status}=replay('NAB','2026-01-21','BALANCED');
 assert.equal(a.row.price,12207);
 assert.equal(a.ticket?.tp1,12416);
 assert.equal(a.ticket?.pricing?.floor,12200);
 assert.equal(a.ticket?.maxBuyPrice,11800);
 assert.equal(ticketEntry(a.ticket),null);
 assert.equal(a.row.entry,null);
 assert.equal(a.ticket?.shares,0);
 assert.ok(!['READY','PROBE'].includes(status));
});
test('BSR wide projected breakout cannot be promoted by Focus',()=>{
 const old=replay('BSR','2026-01-13','CLASSIC');
 assert.equal(old.status,'READY');
 assert.ok(old.a.ticket!.sl<old.a.row.price*.8);
 assert.ok(!['READY','PROBE'].includes(replay('BSR','2026-01-13','BALANCED').status));
});

test('required target is the first viable sale tick and never becomes TP1',()=>{
 const t=ticket();
 const e=priceDiagnostic(10000,t.sl,t.tp1,t.minMove!,s,rules)!;
 assert.ok(e.breakEven!>0&&e.breakEven!<100);
 const yes=estimate(10000,t.sl,e.requiredTarget,s,rules.board)!;
 const no=estimate(10000,t.sl,e.requiredTarget-50,s,rules.board)!;
 assert.ok(meetsLimits(yes,yes.fill,t.sl,t.minMove!,rules));
 assert.ok(!meetsLimits(no,no.fill,t.sl,t.minMove!,rules));
 assert.equal(t.tp1,11000);
 assert.equal(priceDiagnostic(10000,8000,15000,200,s,rules)?.tooWide,true);
 assert.equal(priceDiagnostic(10000,9950,10010,200,s,rules)?.breakEven,null);
});

test('retest requires a strict cross, respects the original cap and keeps any subsequent loss',()=>{
 const bars=Array.from({length:5},(_,i)=>({time:1720000000+86400*i,open:10000,high:10100,low:9900,close:10000,volume:1e6}));
 const t:ForwardSignal={id:'x',symbol:'AAA',session:'2026-01-01',observedAt:0,knownAt:0,source:'SCANNER',
  status:'READY',score:90,regime:'BULL',playbook:'PULLBACK',vsa:'NONE',provider:'test',low:9900,high:10000,close:10000,
  stop:9700,target:11000,minSellSessions:3,costs:s,limits:rules,atr:240,exchange:'HOSE'};
 bars[0]={...bars[0],open:10050,low:10000};
 assert.equal(settleTicket(t,bars,5,'RETEST').state,'NO_FILL');
 bars[0].low=9650;
 assert.equal(settleTicket(t,bars,5).state,'NO_FILL');
 const retest=settleTicket(t,bars,5,'RETEST');
 assert.ok(retest.state==='CLOSED'&&retest.deferred&&retest.barrier==='SL'&&retest.held===3);
 assert.equal(retest.entry,10050);
 bars[0].open=bars[0].high=10300;
 assert.equal(settleTicket(t,bars,5,'RETEST').state,'NO_FILL');
});

test('scale-out sells whole lots, ignores same-bar TP2 and activates the trailing stop next session',()=>{
 const t:ForwardSignal={id:'x',symbol:'AAA',session:'2026-01-01',observedAt:0,knownAt:0,source:'SCANNER',
  status:'READY',score:90,regime:'BULL',playbook:'PULLBACK',vsa:'NONE',provider:'test',low:9900,high:10000,close:10000,
  stop:9700,target:11000,target2:11500,minSellSessions:3,shares:300,
  costs:{buyFee:0,sellFee:0,sellTax:0,slippage:0},limits:rules,atr:240,exchange:'HOSE'};
 const bars=Array.from({length:6},(_,i)=>({time:1720000000+86400*i,open:10000,high:10100,low:9900,close:10000,volume:1e6}));
 bars[3]={...bars[3],open:10500,high:11600,low:10000,close:11100};
 bars[4]={...bars[4],open:11100,high:11550,low:11000,close:11400};
 const split=settleTicket(t,bars,6,'SPLIT');
 assert.ok(split.state==='CLOSED'&&split.held===4&&split.exit===11500);
 assert.deepEqual(split.partial,{shares:100,price:11000,index:3});
 assert.ok(Math.abs(split.netPct-40/3)<1e-9);
 const one=settleTicket({...t,shares:100},bars,6,'SPLIT');
 assert.ok(one.state==='CLOSED'&&one.held===3&&one.exit===11000&&!one.partial);
 bars[4].low=10200;
 const stopped=settleTicket(t,bars,6,'SPLIT');
 assert.ok(stopped.state==='CLOSED'&&stopped.barrier==='SL'&&stopped.exit>t.stop&&stopped.held===4);
 // An early high on the retest day must not ratchet a later stop before the fill.
 Object.assign(bars[0],{open:10050,high:11900});
 Object.assign(bars[3],{high:11100,close:11000});
 Object.assign(bars[4],{low:10400,high:11100,close:10800});
 Object.assign(bars[5],{open:10800,high:11100,low:10700,close:10900});
 const retest=settleTicket(t,bars,6,'SPLIT');
 assert.ok(retest.state==='CLOSED'&&retest.barrier==='TIME'&&retest.held===5);
});
