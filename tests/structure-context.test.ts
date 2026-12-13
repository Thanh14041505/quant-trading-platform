import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareFrame} from '../src/research';
import {DEFAULT_ICHI} from '../src/quant/ichimoku';
import {vnDateFromUnix} from '../src/quant/dates';
import type {Feed} from '../src/model';
import type {Candle} from '../src/quant/types';
import {inspect} from '../src/structure/engine.mjs';
import {technicalContext} from '../src/structure/technical-context';
import {patternHistory,patternAdvice} from '../src/recommend/pattern-history';
import {effortAt} from '../src/effort-result';

const seq=(a:number,b:number,n:number)=>Array.from({length:n},(_,i)=>a+(b-a)*(i+1)/n);
function feed(candles:Candle[]):Feed{
  const sessionDate=vnDateFromUnix(candles.at(-1)!.time);
  return {candles,sessionDate,fetchedAt:Date.parse(sessionDate+'T17:00:00+07:00'),source:'VNDirect',cached:false};
}
function reversal(bull:boolean,triple:boolean){
  const input=[...Array(255).fill(133),...seq(133,100,19),...seq(100,112,8),...seq(112,98,9),
    ...(triple?[...seq(98,112,8),...seq(112,97,8)]:[]),...seq(triple?97:98,114,6)];
  return input.map((p,i)=>{
    const close=bull?p:215-p;
    return {time:Date.UTC(2024,0,1)/1000+i*86400,open:close,high:close+.5,low:close-.5,close,volume:i===input.length-1?180:100};
  });
}

for(const bull of [true,false])for(const triple of [true,false]){
  test((triple?'three':'two')+(bull?' bottoms':' tops')+' match the same strict divergences in the structure worker and recommendation',()=>{
    const c=reversal(bull,triple),f=feed(c),h=patternHistory(f);
    const shape=inspect(f,'D','MEDIUM')!.patterns.find(p=>p.family===(triple?'TRIPLE':'DOUBLE'))!;
    assert.equal(h.D?.name,shape.name);
    assert.equal(h.D?.sign,bull?'tăng':'giảm');
    assert.equal(h.D?.atSignal.matched,true);
    assert.deepEqual(h.D?.atSignal,shape.context);
    assert.match(shape.context.divergences[0],bull?/PK dương RSI/:/PK âm RSI/);
    const pack=prepareFrame(c,'D',DEFAULT_ICHI);
    const foreign=technicalContext(pack,c.length-1,{...shape,anchors:shape.anchors.slice(-1)});
    assert.equal(foreign.divergences.length,0);
    assert.equal(foreign.matched,false);
    const later=[...c,{...c.at(-1)!,time:c.at(-1)!.time+86400}];
    const updated=patternHistory(feed(later)).D!;
    assert.deepEqual(updated.atSignal,h.D?.atSignal);
    assert.equal(updated.current.matched,false);
    assert.equal(updated.current.divergences.length>0,true);
    assert.equal(updated.age,1);
    const provisional=patternHistory({...feed(later),fetchedAt:Date.parse(vnDateFromUnix(later.at(-1)!.time)+'T15:00:00+07:00')});
    assert.deepEqual(provisional.D,h.D);
  });
}

test('cloud uses configured displacement, BB expansion and direction must agree, and future data cannot change them',()=>{
  const c=reversal(true,false).map((b,i)=>({...b,open:99+i,high:101+i,low:98+i,close:100+i}));
  const last=c.at(-1)!;
  last.close+=5;last.high=last.close+1;
  const pack=prepareFrame(c,'D',DEFAULT_ICHI),i=c.length-1;
  const signal=technicalContext(pack,i,{sign:'tăng'});
  assert.equal(signal.trend,1);
  assert.ok(signal.aligned&&signal.expanding);
  assert.equal(technicalContext(pack,i,{sign:'giảm'}).conflict,true);
  assert.equal(technicalContext(pack,20).cloud,null);
  const before=technicalContext(pack,i-1);
  assert.deepEqual(before,technicalContext(prepareFrame(c.slice(0,-1),'D',DEFAULT_ICHI),i-1));
  assert.equal(technicalContext(prepareFrame(c,'D',{...DEFAULT_ICHI,displacement:400}),i).trend,0);
  const f=feed(reversal(true,false));
  const other=patternHistory(f,{...DEFAULT_ICHI,displacement:400});
  assert.equal(other.D?.current.cloud,null);
  assert.notEqual(patternHistory(f).D?.current.cloud,null);
});

test('contradiction blocks a long reading even with a valid ticket, and fresh PK alone does not authorize a buy',()=>{
  const c=reversal(true,false),h=patternHistory(feed(c)),d=h.D!;
  const e={...effortAt(c),mid:.20,long:.22,supportive:true,caution:false};
  const t={status:'READY' as const,gates:[]};
  assert.equal(patternAdvice(h,e,t,false).short,'Xét mua theo ticket');
  assert.equal(patternAdvice(h,e,{...t,status:'WAIT'},false).short,'Theo dõi phân kỳ tại đáy');
  assert.equal(patternAdvice({...h,D:{...d,current:{...d.current,conflict:true}}},e,t,false).short,'Chờ hết xung đột kỹ thuật');
  assert.equal(patternAdvice({...h,D:{...d,lost:true}},e,t,false).short,'Chờ lấy lại mốc');
});
