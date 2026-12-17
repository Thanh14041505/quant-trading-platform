import test from 'node:test';
import assert from 'node:assert/strict';
import {exposure,exposurePath} from '../src/alpha/exposure';
import {applyExposure,isLeader} from '../src/alpha/position-limit';
import type {Ticket,Feed} from '../src/model';

test('EXPOSURE-1 · xác nhận hai phiên, vượt biên và hiệu lực bật lại',()=>{
 const read=exposurePath([44,46,44,46,47,52,80].map(score=>({score,breadth:null})));
 assert.deepEqual(read.map(x=>x.level),[25,25,25,25,50,50,100]);
 const path=exposurePath(Array.from({length:23},(_,i)=>({score:20,breadth:i===0?30:i===1?55:40})));
 assert.equal(path[1].level,50);
 assert.equal(path[20].thrust,true);
 assert.equal(path[21].level,0);
});
test('EXPOSURE-1 · giới hạn tỷ trọng, lô và điều kiện leader',()=>{
 const ticket={shares:1100,riskMultiplier:.5,position:11000,loss:1100} as Ticket;
 assert.equal(applyExposure(ticket,0,true).ticket.shares,0);
 assert.equal(applyExposure(ticket,25,false).ticket.shares,0);
 assert.equal(applyExposure(ticket,25,true).ticket.shares,200);
 assert.equal(applyExposure(ticket,50,false).ticket.riskMultiplier,.25);
 assert.deepEqual(applyExposure(ticket,100,false).ticket,ticket);
 assert.equal(isLeader(90,'EARLY','B','PULLBACK','UPTREND'),true);
 assert.equal(isLeader(90,'WATCH','B','PULLBACK','UPTREND'),false);
 assert.equal(isLeader(null,'EARLY','A','UPTREND','UPTREND'),false);
});
test('EXPOSURE-1 · tính lại theo phiên, thiếu độ rộng và cắt lịch sử',()=>{
 const bars=Array.from({length:350},(_,i)=>({time:1600000000+i*86400,open:20000+i,close:20001+i,high:20200+i,low:19800+i,volume:1e6}));
 const clock=bars[335].time*1000;
 const feed={candles:bars,fetchedAt:clock,source:'VNDirect'} as Feed;
 const observed=exposure({VNINDEX:feed,AAA:feed},['AAA'],clock)!;
 assert.equal(observed.coverage,1);
 assert.match(observed.reasons[0],/Thiếu/);
 const cut={...feed,candles:bars.slice(0,336)};
 assert.deepEqual(exposure({VNINDEX:cut,AAA:cut},['AAA'],clock),observed);
});

import {readFileSync} from 'node:fs';
import {analyze,defaults} from '../src/model';
import {vnDateFromUnix} from '../src/quant/dates';
import {prepareSignals,recommendationTicket,scannerSignal} from '../src/recommend/engine';
import {freezeDecision,type ScannerOptions} from '../src/portfolio/scanner';

test('EXPOSURE-1 · đồng nhất Focus, Scanner và T+ sau khi áp dụng tỷ trọng',()=>{
 const {feeds}:{feeds:Record<string,Feed>}=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8'));
 const sessionDate='2026-01-13',clock=Date.parse(sessionDate+'T16:30:00+07:00');
 const sub:Record<string,Feed>={};
 for(const k of ['BSR','VNINDEX']){
  const f=feeds[k],candles=f.candles.filter(b=>vnDateFromUnix(b.time)<=sessionDate).slice(-800);
  sub[k]={...f,candles,sessionDate,fetchedAt:clock};
 }
 const settings={...defaults,bars:800 as const,planMode:'CLASSIC' as const,alphaExposure:true,capital:1e9};
 const a=analyze('BSR',sub.BSR,sub.VNINDEX,settings,false,false,clock);
 const raw=a.ticket!.shares;
 assert.ok(raw>=200);
 for(const level of [0,25,50,100] as const){
  const market={asOf:sessionDate,level,score:level,thrust:false,coverage:0,reasons:[]};
  const signals=prepareSignals([a],sub,settings,'live',clock,{market,sectors:new Map(),flow:new Map()});
  const x=signals.tplusExecution.get('BSR')!;
  const status=level<50?'WAIT':'READY';
  const shares=level<50?0:Math.floor(raw*level/10000)*100;
  assert.equal(x.status,status);
  assert.equal(signals.focus.shortlist[0].buy,status);
  assert.equal(signals.focus.ready,Number(level>=50));
  assert.equal(recommendationTicket(a,x)!.shares,shares);
  assert.equal(scannerSignal(a,x).ticket!.shares,shares);
  for(const source of ['TPLUS','SCANNER'] as const){
   const frozen=freezeDecision(a,x,{source} as ScannerOptions,settings);
   assert.equal(frozen.ticket?.shares??0,shares);
  }
  assert.equal(a.ticket!.shares,raw);
 }
});

test('EXPOSURE-1 · đủ 100 mã mới tính độ rộng, loại mã trống một phiên chung',()=>{
 const bars=Array.from({length:340},(_,i)=>({time:1600000000+i*86400,open:20000+i,close:20001+i,high:20200+i,low:19800+i,volume:1e6}));
 const clock=bars.at(-1)!.time*1000;
 const feed={candles:bars,fetchedAt:clock,source:'VNDirect'} as Feed;
 const scope=Array.from({length:100},(_,i)=>'S'+i);
 const feeds:Record<string,Feed>=Object.fromEntries([...scope,'VNINDEX'].map(k=>[k,feed]));
 const base=exposure(feeds,[],clock)!;
 const full=exposure(feeds,scope,clock)!;
 assert.equal(full.coverage,100);
 assert.equal(full.score,base.score*.4+60);
 feeds.S2={...feed,candles:bars.filter((_,i)=>i!==120)};
 const partial=exposure(feeds,[...scope,'S3'],clock)!;
 assert.equal(partial.coverage,99);
 assert.equal(partial.score,base.score);
 assert.ok(partial.level<=base.level);
});
