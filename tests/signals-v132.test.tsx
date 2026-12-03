import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaults,analyze} from '../src/model';
import type {Candle} from '../src/quant/types';
import {prepareFrame,ruleAt,FAMILIES} from '../src/research';
import {BASE_FAMILIES,SMART_PRESETS,smartMatches} from '../src/smart-filters';
import type {SmartId} from '../src/smart-filters';
import {createRuleContext,signalTiming,ruleMembershipAt,buildSmartSnapshot} from '../src/strategy-lab/rules';
import {backtestDefaults,backtestLabDefaults,simulate} from '../src/backtest';
import {strategyDefaults} from '../src/strategy-lab/backtest';
import {SignalHistory} from '../src/SignalHistory';
import fs from 'node:fs';
import {runStrategySymbol} from '../src/strategy-lab/backtest';
const series=(n=330):Candle[]=>{const out:Candle[]=[];let d=Date.parse('2025-01-01T00:00:00Z');while(out.length<n){if(![0,6].includes(new Date(d).getUTCDay())){const close=10000+out.length*2;out.push({time:d/1000,close,open:close-1,high:close+10,low:close-50,volume:1e6});}d+=86400000;}return out;};
const feed=(candles:Candle[])=>({candles,source:'TEST SYNTHETIC',fetchedAt:(candles.at(-1)!.time+17*3600)*1000,sessionDate:new Date(candles.at(-1)!.time*1000).toISOString().slice(0,10),cached:false});
test('Backtest Lab defaults match screenshot without changing exact-rule Strategy Lab defaults',()=>{
 const c=backtestLabDefaults(defaults);assert.equal(c.exitPolicy,'ADAPTIVE');assert.equal(c.minHoldBars,5);assert.equal(c.extendTrend,true);assert.equal(c.stopPct,4);assert.equal(c.takeProfitPct,12);assert.equal(c.trailingPct,0);assert.equal(c.maxHold,25);assert.equal(c.riskPct,1);assert.equal(c.maxPositionPct,20);assert.equal(c.buyFee,.15);assert.equal(c.sellFee,.15);assert.equal(c.sellTax,.1);assert.equal(c.slippage,.1);assert.equal(c.minSellSessions,3);assert.equal(c.cashSettlementSessions,2);assert.equal(c.participationPct,5);assert.equal(c.minTrades,20);assert.equal(c.splitPct,70);
 assert.equal(strategyDefaults(defaults).config.exitPolicy,'LEGACY');assert.equal(strategyDefaults(defaults).config.stopPolicy,'SIGNAL');
});
test('every Backtest Lab family has an explicit unique Smart wrapper with identical D/W rule and tolerance',()=>{
 assert.deepEqual(Object.values(BASE_FAMILIES).sort(),[...FAMILIES].sort());
 const c=series(800),s={...defaults,dgTolerance:1.5,tenkanPeriod:11},ctx=createRuleContext(c,c,s);
 for(const frame of ['D','W'] as const)for(const [id,family]of Object.entries(BASE_FAMILIES)){
  assert.ok(SMART_PRESETS.some(p=>p.id===id));
  for(const i of [299,499,799]){const pack=frame==='D'?ctx.d:ctx.w,j=frame==='D'?i:ctx.wIndex[i];assert.deepEqual(ruleMembershipAt(ctx,i,id as SmartId,frame),ruleAt(pack,j,family,s,1.5));}
 }
});
test('MFI/MACD/RSI/CMF wrappers trigger on confirmed date, never backdate to pivot or continue forever',()=>{
 const c=series(),p=prepareFrame(c,'D',defaults),ctx=createRuleContext(c,c,defaults,{D:p,W:prepareFrame([],'W',defaults),M:prepareFrame([],'M',defaults)}),i=320;
 for(const [id,family]of Object.entries(BASE_FAMILIES).filter(([,f])=>['RSI','MACD','MFI','CMF'].includes(f))){
  p.divergences=[{frame:'D',indicator:family as 'RSI',kind:'bull_reg',a:i-12,b:i-3,confirmedAt:i,aTime:c[i-12].time,bTime:c[i-3].time,confirmationTime:c[i].time,aPrice:10000,bPrice:9900,oscA:25,oscB:30}];
  assert.equal(ruleMembershipAt(ctx,i-3,id as SmartId,'D').buy,false);assert.equal(ruleMembershipAt(ctx,i,id as SmartId,'D').buy,true);assert.equal(ruleMembershipAt(ctx,i+1,id as SmartId,'D').buy,false);
 }
});
test('technical dates distinguish repeated current qualification from first continuous activation',()=>{
 const c=series(),ctx=createRuleContext(c,c,defaults),i=c.length-1,t=signalTiming(ctx,i,'MA_FAST','D');
 assert.equal(t.signalDate,feed(c).sessionDate);assert.equal(t.signalAge,0);assert.equal(t.signalClose,c[i].close);assert.equal(t.changePct,0);assert.equal(t.newSignal,false);assert.ok(t.episodeAge!>0);assert.ok(t.episodeChangePct!>0);assert.equal(t.episodeTruncated,true);
 const start=22,first=signalTiming(ctx,start,'MA_FAST','D');assert.equal(first.newSignal,true);assert.equal(first.episodeAge,0);
});
test('new/recent signal filter suppresses old continuous triggers while all keeps active conditions',()=>{
 const c=series(),f=feed(c),a=analyze('TEST',f,f,defaults,true,false);a.row.status='OK';a.row.sessionLagDays=0;assert.equal(smartMatches(a,'MA_FAST','D','all'),true);assert.equal(smartMatches(a,'MA_FAST','D','new'),false);assert.equal(smartMatches(a,'MA_FAST','D','recent'),false);
});
test('three-session freshness includes ages0/1/2 and excludes age3',()=>{
 const c=series(),f=feed(c),a=analyze('TEST',f,f,defaults,true,false);a.row.status='OK';a.row.sessionLagDays=0;
 const t=a.smartSnapshot!.reads.D.MA_FAST.timing;
 t.episodeAge=2;assert.equal(smartMatches(a,'MA_FAST','D','recent'),true);
 t.episodeAge=3;assert.equal(smartMatches(a,'MA_FAST','D','recent'),false);
});
test('weekly timing uses first availability date, not repeating Friday activation on Monday',()=>{
 const c=series(800),ctx=createRuleContext(c,c,defaults);let found=false;
 for(let i=300;i<c.length-1;i++){if(ctx.wIndex[i]<0||ctx.wIndex[i]===ctx.wIndex[i-1]||ctx.wIndex[i+1]!==ctx.wIndex[i])continue;const t=signalTiming(ctx,i+1,'MA_FAST','W');if(t.signalDate){assert.ok(t.signalAge!>=1);assert.equal(t.newSignal,false);assert.notEqual(t.signalDate,new Date(c[i+1].time*1000).toISOString().slice(0,10));found=true;break;}}
 assert.ok(found);
});
test('timeline is prefix causal and ignores later mutated candles',()=>{
 const c=series(),i=300,ctx=createRuleContext(c,c,defaults),prefix=createRuleContext(c.slice(0,i+1),c.slice(0,i+1),defaults);assert.deepEqual(signalTiming(ctx,i,'MA_FAST','D'),signalTiming(prefix,i,'MA_FAST','D'));
 const changed=c.map((b,k)=>k>i?{...b,close:b.close*2,high:b.high*3,volume:b.volume*100}:b);assert.deepEqual(signalTiming(ctx,i,'MA_FAST','D'),signalTiming(createRuleContext(changed,changed,defaults),i,'MA_FAST','D'));
});
test('partial daily source keeps dates on last closed candle and compares separately with raw snapshot price',()=>{
 const c=series(),i=c.length-1,snap=buildSmartSnapshot(c,c,defaults,undefined,c[i].time*1000+5*3600000,c[i].time*1000+5*3600000),r=snap.reads.D.MA_FAST;
 assert.equal(r.provisional,true);assert.notEqual(r.timing.signalDate,feed(c).sessionDate);assert.equal(r.timing.signalClose,c[i-1].close);assert.equal(r.timing.changePct,(c[i].close/c[i-1].close-1)*100);
});
test('terminal technical trigger remains visible without inventing next-open fill or closed trade',()=>{
 const c=series(10),signal={ready:true,buy:true,sell:false,anchor:9900,stop:9500,reason:'TEST'},r=simulate(c,new Map([[9,signal]]),{...backtestDefaults(defaults),stopPolicy:'SIGNAL',trailingPct:0});
 assert.equal(r.trades.length,0);assert.equal(r.openPosition,null);assert.equal(r.signalLog?.[0].status,'WAIT_NEXT_SESSION');assert.equal(r.signalLog?.[0].close,c[9].close);
 const html=renderToStaticMarkup(<SignalHistory rows={r.signalLog} currentPrice={c[9].close}/>);assert.match(html,/Chưa có phiên kế tiếp/);
});
test('signal audit distinguishes held-repeat, open position, closed fill and skipped gap without altering execution',()=>{
 const c=series(12),signal={ready:true,buy:true,sell:false,anchor:9900,stop:9500,reason:'TEST'},cfg={...backtestDefaults(defaults),stopPolicy:'SIGNAL' as const,trailingPct:0,maxHold:3};
 const r=simulate(c,new Map([[1,signal],[2,signal],[9,signal]]),cfg);assert.equal(r.signalLog?.find(x=>x.signalTime===c[1].time)?.status,'FILLED_CLOSED');assert.equal(r.signalLog?.find(x=>x.signalTime===c[2].time)?.status,'POSITION_OPEN');assert.equal(r.signalLog?.find(x=>x.signalTime===c[9].time)?.status,'FILLED_OPEN');assert.ok(r.trades[0].entryTime>r.trades[0].signalTime);
 const gap=structuredClone(c);gap[2]={...gap[2],open:9400,high:9450,low:9300,close:9350};const g=simulate(gap,new Map([[1,signal]]),cfg);assert.equal(g.signalLog?.[0].status,'SKIPPED');assert.equal(g.trades.length,0);
});
test('actual BSR snapshot has distinct 19 and 26 October activations; last signal waits for next session',()=>{
 const saved=JSON.parse(fs.readFileSync('docs/signals/provider-bsr.json','utf8')),f=saved.feeds.BSR,bm=saved.feeds.VNINDEX;
 const snapshot=buildSmartSnapshot(f.candles,bm.candles,defaults,undefined,f.fetchedAt,bm.fetchedAt),r=snapshot.reads.D.MA_SLOW;
 assert.equal(r.trigger,true);assert.equal(r.timing.signalDate,'2026-10-26');assert.equal(r.timing.newSignal,true);assert.equal(r.timing.signalClose,29400);
 const result=runStrategySymbol('BSR',f,bm,defaults,{...strategyDefaults(defaults),ids:['MA_SLOW']})[0];
 assert.ok(result.full.trades.some(t=>new Date(t.signalTime*1000).toISOString().slice(0,10)==='2026-10-19'));
 const last=result.test.signalLog?.at(-1)!;assert.equal(new Date(last.signalTime*1000).toISOString().slice(0,10),'2026-10-26');assert.equal(last.status,'WAIT_NEXT_SESSION');
});
test('research-family filters do not silently add new Scanner execution tickets',()=>{
 const c=series(),f=feed(c),a=analyze('TEST',f,f,defaults,true,false);
 assert.ok(a.playbooks.every(p=>!p.ruleId?.startsWith('BASE_')));
});
