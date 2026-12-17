import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,analyze,demoFeeds,confirmedPivots} from '../src/model';
import {makeLongTicket,decide,ticketPolicy,buildPlaybooks,netRewardRisk} from '../src/execution';
import type {Playbook} from '../src/execution';
import {buildContext} from '../src/quant/context';
import {DEFAULT_CONFIG} from '../src/quant/config';
import {buildTechnicalMap} from '../src/technical';
import {hasRecentBull,hasBullishDivergence} from '../src/divergence-filter';
import {matchesView} from '../src/views';
import type {DivEvent} from '../src/research';
import {focusRead} from '../src/focus';
import {closedFrameSeries} from '../src/hold/technical.mjs';

function support(overrides:Partial<Playbook>={}):Playbook {
 const ticket=makeLongTicket({low:9900,high:10100,sl:9500,targets:[10600,11200],entrySource:'support',targetSource:'nearest resistance'},9950,defaults)!;
 return {id:'PULLBACK',setup:'PULLBACK_UPTREND',name:'Support',sources:[],thesis:'test',trigger:'reclaim support',candidate:true,countertrend:false,earlySupportEligible:true,triggerOk:true,
  evidence:[{label:'support held',ok:true,role:'lead',source:'test',weight:3},{label:'demand',ok:true,role:'confirm',source:'test',weight:2}],score:100,ticket,blockers:[],decision:'WAIT_SETUP',reason:'',...overrides};
}
test('lower-half support with net RR between 1 and 1.3 gets reduced-risk probe without moving SL/TP',()=>{
 const p=support(),rr=netRewardRisk(9950,p.ticket!.sl,p.ticket!.tp1,defaults);
 assert.ok(rr>=1&&rr<1.3);assert.equal(decide(p,9950,defaults).probeKind,'EARLY_SUPPORT');
 assert.equal(decide(p,9950,{...defaults,allowEarlyProbe:false}).decision,'LOW_RR');
 const t=ticketPolicy(p.ticket!,defaults,1,.5);
 assert.equal(t.tp1,p.ticket!.tp1);assert.equal(t.sl,p.ticket!.sl);assert.equal(t.low,p.ticket!.low);assert.equal(t.high,p.ticket!.high);
 assert.ok(t.shares>=100);assert.ok(t.loss<=defaults.capital*defaults.risk/100*.5);
 assert.ok(t.maxBuyPrice>p.ticket!.maxBuyPrice);assert.ok(Math.abs(netRewardRisk(t.maxBuyPrice,t.sl,t.tp1,defaults)-1)<1e-10);
 assert.equal(t.requiredRR,1);assert.equal(t.riskMultiplier,.5);
});
test('probe never rescues RR below floor, upper-zone chase, a missing leading rule or a hard veto',()=>{
 let p=support();p.ticket=makeLongTicket({...{low:9900,high:10100,sl:9500,entrySource:'support',targetSource:'c'},targets:[10400]},9950,defaults);
 assert.equal(decide(p,9950,defaults).decision,'LOW_RR');
 p=support();assert.notEqual(decide(p,10050,defaults).decision,'PROBE');
 p=support();p.evidence[0].ok=false;assert.notEqual(decide(p,9950,defaults).decision,'PROBE');
 assert.equal(decide(support({blockers:['distribution']}),9950,defaults).decision,'BLOCKED');
 assert.notEqual(decide(support({id:'BREAKOUT'}),9950,defaults).decision,'PROBE');
 assert.notEqual(decide(support({triggerOk:false}),9950,defaults).decision,'PROBE');
 assert.equal(decide(support(),9950,{...defaults,probeMinRR:1.2}).decision,'LOW_RR');
});
test('early support can omit one confirmation but not the support/early trigger; full confirmation retains BUY_NOW',()=>{
 const p=support({triggerOk:false,earlyTriggerOk:true});p.evidence[1].ok=false;
 assert.equal(decide(p,9950,defaults).probeKind,'EARLY_SUPPORT');
 assert.notEqual(decide({...p,earlyTriggerOk:false},9950,defaults).decision,'PROBE');
 p.evidence.push({...p.evidence[1],label:'second missing'});assert.notEqual(decide(p,9950,defaults).decision,'PROBE');
 const full=support();full.ticket=makeLongTicket({low:9900,high:10100,sl:9500,targets:[12000],entrySource:'s',targetSource:'c'},9950,defaults);
 assert.equal(decide(full,9950,defaults).decision,'BUY_NOW');
 assert.equal(decide(support({countertrend:true}),9950,defaults).decision,'COUNTERTREND_OFF');
 assert.notEqual(decide(support({countertrend:true}),9950,{...defaults,allowCountertrend:true}).decision,'PROBE');
 const tiny={...defaults,capital:10000};assert.equal(decide(support(),9950,tiny).decision,'NO_PLAN');
});
test('builder applies the early policy to the actual MA9 BB ticket and strong bear blocks all playbooks',()=>{
 const feeds=demoFeeds(['FPT'],400),c=feeds.FPT.candles,p=c.at(-1)!.close;
 c[c.length-1]={...c.at(-1)!,open:p*.995,high:p*1.005,low:p*.99,volume:1e6};
 const ctx=buildContext('FPT',c,feeds.VNINDEX.candles,'BULL',70,DEFAULT_CONFIG);
 Object.assign(ctx.snap,{aboveMa50:true,ma50Slope:.01,cmf20:-.01});
 Object.assign(ctx.divergence,{confirmed:false});ctx.vsa='NONE' as any;
 const tech=buildTechnicalMap(c,defaults);Object.assign(tech.bands.D,{ma9:p/.99,maBase:true,squeeze:true,maLoss:false});
 tech.levels=[{id:'test',label:'MA50 D',frame:'D',value:p*1.13,strength:1,kind:'MA',distancePct:-13,role:'RESISTANCE',near:false,broken:false,tested:false}];
 // Remove unrelated closer targets to isolate this support execution branch.
 ctx.ichi.d.kijun=ctx.ichi.d.cloudTop=ctx.ichi.w.kijun=ctx.ichi.w.cloudTop=null;ctx.vp.vah=0;ctx.smc.swingHigh=null;
 const plans=buildPlaybooks(ctx,[],defaults,[],tech),ma=plans.find(x=>x.id==='MA_BB')!;
 assert.equal(ma.candidate,true);
 assert.equal(ma.triggerOk,false);assert.equal(ma.earlyTriggerOk,true);assert.equal(ma.decision,'PROBE');assert.equal(ma.probeKind,'EARLY_SUPPORT');assert.equal(ma.ticket!.riskMultiplier,.5);assert.equal(ma.ticket!.requiredRR,1.5);
 ctx.regime='STRONG_BEAR';
 for(const plan of buildPlaybooks(ctx,confirmedPivots(c),{...defaults,allowCountertrend:true},[],tech))if(plan.candidate)assert.equal(plan.decision,'BLOCKED');
});

const event=(indicator:DivEvent['indicator'],kind:DivEvent['kind'],at:number,time=at):DivEvent=>({indicator,kind,frame:'D',a:at-10,b:at-3,confirmedAt:at,aTime:at-10,bTime:at-3,confirmationTime:time,aPrice:100,bPrice:99,oscA:20,oscB:30});
test('bull filter groups oscillators, supports hidden divergence, suppresses older opposite events and expires by frame bars',()=>{
 assert.ok(hasRecentBull([event('MFI','bull_hid',98)],100,100));
 assert.ok(!hasRecentBull([event('MFI','bull_reg',98),event('MFI','bear_reg',98)],100,100));
 assert.ok(hasRecentBull([event('MFI','bear_reg',98),event('MACD','bull_reg',97)],100,100));
 assert.ok(!hasRecentBull([event('RSI','bull_reg',89)],100,100));
 assert.ok(!hasRecentBull([event('RSI','bull_reg',101)],100,100));
 assert.ok(!hasRecentBull([event('RSI','bull_reg',98,101)],100,100));
 assert.ok(!hasRecentBull([event('RSI','bull_reg',98),event('RSI','bear_hid',98)],100,100));
});
test('D W M filter buttons use their own confirmed frame, and reject pending W/M confirmation',(ctx)=>{
 ctx.mock.timers.enable({apis:['Date'],now:new Date('2026-10-25T10:00:00Z').getTime()});
 const feeds=demoFeeds(['FPT'],1000),a=analyze('FPT',feeds.FPT,feeds.VNINDEX,defaults,true);
 for(const tf of ['D','W','M'] as const)a.research.frames[tf].divergences=[];
 const t=a.feed.candles.at(-1)!.time,n=a.research.frames.D.bars-1;
 a.research.frames.D.divergences=[event('CMF','bull_reg',n-1,t-86400)];
 assert.equal(matchesView(a,'bullD'),true);assert.equal(matchesView(a,'bullW'),false);assert.equal(matchesView(a,'bullM'),false);
 const copy=structuredClone(a),w=copy.research.frames.W;
 // A pivot confirmation beyond available closed weekly bars must never pass.
 w.divergences=[{...event('MFI','bull_reg',w.bars,t+86400),frame:'W'}];
 assert.equal(hasBullishDivergence(copy,'W'),false);
 for(const tf of ['W','M'] as const){const b=structuredClone(a),series=closedFrameSeries(b.feed.candles,tf).bars,at=series.length-2;b.research.frames[tf].divergences=[{...event('MACD','bull_hid',at,series[at].time),frame:tf}];assert.equal(matchesView(b,tf==='W'?'bullW':'bullM'),true);}
});
test('focus honors early probe threshold without enabling countertrend and never upgrades it to full buy',()=>{
 const feeds=demoFeeds(['FPT'],400),a=analyze('FPT',feeds.FPT,feeds.VNINDEX,defaults,true),last=a.feed.candles.at(-1)!.time;
 const candles=Array.from({length:400},(_,i)=>({time:last-(399-i)*86400,open:9000+i*2.4,high:9050+i*2.4,low:8950+i*2.4,close:9000+i*2.4,volume:1e6}));
 candles[candles.length-1]={time:last,open:9930,high:10000,low:9900,close:9950,volume:1e6};
 const session=new Date(last*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}),bm={...a.feed,sessionDate:session,candles:candles.map((x,i)=>({...x,close:1000+i*.01}))};
 a.feed={...a.feed,sessionDate:session,candles};a.row.price=9950;a.row.status='OK';a.row.regime='BULL';a.cmf=.1;a.hasBenchmark=true;
 Object.assign(a.technical.bands.D,{ma9:9950,ma20:9900,maBase:true,squeeze:true,maLoss:false,percentile:10});a.technical.dgBroken=[];a.research.frames.D.divergences=[];
 const p=support();Object.assign(p,decide(p,9950,defaults));p.ticket=ticketPolicy(p.ticket!,defaults,1,.5);
 a.playbooks=[p];a.primaryId=p.id;a.ticket=p.ticket;a.decision='PROBE';
 const result=focusRead(a,bm,defaults,session,'BULL');assert.equal(result.eligible,true);assert.equal(result.buy,'PROBE');
 assert.equal(focusRead(a,bm,{...defaults,allowEarlyProbe:false},session,'BULL').buy,'WAIT');
 assert.equal(focusRead(a,bm,defaults,session,'BEAR').buy,'WAIT');
});

test('DG support probe permits a small confirmed reclaim above its center, without allowing upper-zone chasing',()=>{
 const p=support({id:'DG_RETEST'});p.ticket=makeLongTicket({low:9800,high:10200,sl:9500,targets:[10800],entrySource:'DG10000',targetSource:'resistance'},10040,defaults);
 assert.equal(decide(p,10040,defaults).probeKind,'EARLY_SUPPORT');
 assert.notEqual(decide(p,10100,defaults).decision,'PROBE');
});
