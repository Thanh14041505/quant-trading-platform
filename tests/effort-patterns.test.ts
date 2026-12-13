import test from 'node:test';
import assert from 'node:assert/strict';
import {effortAt} from '../src/effort-result';
import {priceVolumeAt} from '../src/price-volume';
import {patternAdvice,patternHistory} from '../src/recommend/pattern-history';
import {vnDateFromUnix} from '../src/quant/dates';
import type {Feed} from '../src/model';
import type {Candle} from '../src/quant/types';

const make=(n:number):Candle[]=>Array.from({length:n},(_,i)=>({
  time:Date.UTC(2024,0,1)/1000+i*86400,close:100,open:100,high:101,low:99,volume:100
}));
function point(b:Candle,close:number,volume:number){
  Object.assign(b,{open:close,close,low:close-1,high:close+1,volume});
}
function feed(candles:Candle[],hour=17):Feed{
  const sessionDate=vnDateFromUnix(candles.at(-1)!.time);
  return {candles,sessionDate,source:'VNDirect',cached:false,priceBasis:'ADJUSTED_OHLC',
    fetchedAt:Date.parse(sessionDate+'T'+hour+':00:00+07:00')};
}

test('effort windows exclude their whole sample from the reference, and never read a later candle',()=>{
  const c=make(300);
  for(let i=280;i<300;i++)point(c[i],101+i-280,200);
  const e=effortAt(c);
  assert.deepEqual(e.windows.map(w=>w.sessions),[1,5,10,20]);
  assert.equal(e.windows.at(-1)!.relativeVolume,2);
  assert.equal(e.windows.at(-1)!.reading,'DEMAND');
  assert.equal(e.windows.at(-1)!.efficiency,1);
  assert.equal(e.supportive,true);
  assert.deepEqual(priceVolumeAt(c).effort,e);
  point(c[299],45,1300);
  assert.deepEqual(effortAt(c,298),effortAt(c.slice(0,299)));
  assert.equal(effortAt(c,298).long,effortAt(c.slice(0,299)).long);
});

test('the same high volume stall is read differently near a low, a high or on insufficient history',()=>{
  const c=make(300);
  for(const b of c.slice(-5))b.volume=220;
  point(c[260],135,100);
  assert.equal(effortAt(c).windows[1].reading,'ABSORPTION');
  point(c[260],65,100);
  assert.equal(effortAt(c).windows[1].reading,'OVERHEAD');
  assert.equal(effortAt(c).caution,true);
  assert.equal(effortAt(c.slice(-100)).windows[1].reading,'STALL');
  assert.equal(effortAt(c.slice(-100)).long,null);
  c.at(-1)!.volume=0;
  assert.deepEqual(effortAt(c).windows,[]);
  assert.deepEqual(effortAt(make(20)).windows,[]);
});

test('the day of confirmation is not the day of the pivot and bear returns retain their price sign',()=>{
  const c=make(300);
  point(c[297],96,150);
  point(c[298],94,100);
  point(c[299],93,100);
  const signal=patternHistory(feed(c)).D!;
  assert.equal(signal.name,'Nền giá thủng xuống');
  assert.equal(signal.date,vnDateFromUnix(c[297].time));
  assert.equal(signal.close,96);
  assert.equal(signal.age,2);
  assert.equal(signal.changePct,-3.125);
  assert.equal(signal.lost,false);
  const first=patternHistory(feed(c.slice(0,298))).D!;
  assert.equal(first.changePct,0);
  assert.equal(first.age,0);
  point(c[299],102,105);
  assert.equal(patternHistory(feed(c)).D!.lost,true);
  assert.equal(patternHistory(feed(c,13)).D!.age,1);
  assert.equal(patternHistory(feed(c,13)).D!.lost,false);
});

test('never promote an open bar, a thin break, an old confirmation, or a failed buy gate',()=>{
  const c=make(300);
  point(c[299],105,105);
  assert.equal(patternHistory(feed(c)).D,null);
  point(c[299],105,160);
  assert.equal(patternHistory(feed(c,14)).D,null);
  const h=patternHistory(feed(c)),e={...effortAt(c),long:.6,mid:.6,supportive:true,caution:false};
  assert.equal(h.D?.sign,'tăng');
  assert.equal(patternAdvice(h,e,{status:'WAIT',gates:[]},false).short,'Theo dõi xác nhận');
  assert.equal(patternAdvice(h,e,{status:'READY',gates:[]},false).short,'Xét mua theo ticket');
  assert.equal(patternAdvice(h,{...e,caution:true},{status:'READY',gates:[]},false).short,'Chờ lấy lại mốc');
  assert.equal(patternAdvice(h,{...e,long:.95},{status:'READY',gates:[]},false).short,'Không mua đuổi');
  const older=make(310);
  point(older[299],105,160);
  assert.equal(patternHistory(feed(older)).D,null);
});

test('weekly confirmation respects holidays, next-session availability and actual daily close',()=>{
  const c=make(175).filter(b=>![0,6].includes(new Date(b.time*1000).getUTCDay()));
  // Last Friday missing. The prior week only becomes knowable at Monday's close.
  const fri=c.pop()!;
  for(const b of c.slice(-4))point(b,105,300);
  assert.equal(patternHistory(feed(c)).W,null);
  c.push({...fri,time:fri.time+3*86400,close:106,high:107,open:105,low:104});
  const s=patternHistory(feed(c)).W!;
  assert.equal(s.date,vnDateFromUnix(c.at(-1)!.time));
  assert.equal(s.close,106);
  assert.equal(s.changePct,0);
  assert.equal(patternHistory(feed(c,13)).W,null);
});

test('long and medium guidance respect valuation gates and invalidate on confirmed weakness',()=>{
  const c=make(300);
  point(c[299],105,160);
  const snap=patternHistory(feed(c));
  const W={...snap.D!,frame:'W' as const};
  const h={...snap,week:true,month:true,W};
  const e={...effortAt(c),long:.6,mid:.6,supportive:true,caution:false};
  const t={status:'WAIT' as const,gates:[]};
  const held=patternAdvice(h,e,t,true);
  assert.equal(held.medium,'Xét mua vùng Hold');
  assert.equal(held.long,'Xét mua từng phần');
  assert.equal(held.short,'Theo dõi xác nhận');
  assert.notEqual(patternAdvice(h,e,t,false).long,held.long);
  assert.notEqual(patternAdvice(h,{...e,caution:true},t,true).long,held.long);
  const declining=patternAdvice({...h,week:false,month:false,W:{...W,sign:'giảm'},M:{...W,frame:'M',sign:'giảm'}},e,t,true);
  assert.equal(declining.medium,'Cân nhắc hạ tỷ trọng');
  assert.equal(declining.long,'Xem xét giảm vị thế');
});
