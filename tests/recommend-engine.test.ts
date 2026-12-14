import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,demoFeeds,defaults} from '../src/model';
import type {Analysis,Feed} from '../src/model';
import {buildRecommendations} from '../src/recommend/engine';
import {TPLUS_WEIGHTS,HOLD_WEIGHTS,ACCUMULATE_WEIGHTS,weightsOk,confidenceLabel} from '../src/recommend/config';

// Dựng tập phân tích từ demo feeds (ngân hàng demo) để kiểm tra engine khuyến nghị.
const SYMS=['VCB','ACB','BID','CTG','MBB','STB','TCB','VPB','HDB'];
const feeds:Record<string,Feed>=demoFeeds(SYMS,400);
const analyses:Analysis[]=Object.keys(feeds).filter(s=>s!=='VNINDEX')
  .map(s=>analyze(s,feeds[s],feeds.VNINDEX,defaults,true));

test('trọng số từng nhóm cộng lại bằng 1.0',()=>{
  assert.ok(weightsOk(TPLUS_WEIGHTS),'TPLUS_WEIGHTS');
  assert.ok(weightsOk(HOLD_WEIGHTS),'HOLD_WEIGHTS');
  assert.ok(weightsOk(ACCUMULATE_WEIGHTS),'ACCUMULATE_WEIGHTS');
});

test('nhãn độ tin cậy ánh xạ theo điểm',()=>{
  assert.equal(typeof confidenceLabel(80),'string');
  assert.equal(typeof confidenceLabel(10),'string');
});

test('buildRecommendations chạy trên demo và trả đúng cấu trúc báo cáo',()=>{
  const rep=buildRecommendations(analyses,feeds,defaults,undefined,'demo');
  assert.ok(Array.isArray(rep.tplus));
  assert.ok(Array.isArray(rep.hold));
  assert.ok(Array.isArray(rep.accumulate));
  assert.ok(Array.isArray(rep.sectorFlow));
  assert.ok(Array.isArray(rep.byStrategy));
  assert.ok(typeof rep.summary.headline==='string'&&rep.summary.headline.length>0);
  assert.ok(typeof rep.regime==='string');
  // excluded không âm, và pool + excluded = tổng số mã.
  assert.ok(rep.excluded>=0&&rep.excluded<=analyses.length);
});

test('mọi pick có điểm 0–100, thanh điểm phân rã và lý do tiếng Việt',()=>{
  const rep=buildRecommendations(analyses,feeds,defaults,undefined,'demo');
  for(const p of [...rep.tplus,...rep.hold,...rep.accumulate]){
    assert.ok(p.score>=0&&p.score<=100,`score ${p.symbol}=${p.score}`);
    assert.ok(Array.isArray(p.factors)&&p.factors.length>0,`factors ${p.symbol}`);
    for(const f of p.factors){
      assert.ok(f.points>=0&&f.points<=f.max+1e-9,`factor ${p.symbol} ${f.label}`);
    }
    assert.ok(Array.isArray(p.reasons),`reasons ${p.symbol}`);
    assert.ok(typeof p.strategy==='string'&&p.strategy.length>0,`strategy ${p.symbol}`);
    assert.ok(typeof p.confidence==='string',`confidence ${p.symbol}`);
  }
});

test('tất cả pick đạt ngưỡng điểm tối thiểu của nhóm',()=>{
  const rep=buildRecommendations(analyses,feeds,defaults,undefined,'demo');
  for(const p of rep.watch)assert.ok(p.score>=55,`watch ${p.symbol}`);
  for(const p of rep.hold)assert.ok(p.score>=60,`hold ${p.symbol}`);
  for(const p of rep.accumulate)assert.ok(p.score>=55,`accumulate ${p.symbol}`);
});

test('Demo never assigns a long-term valuation or upgrades WAIT into a T+ entry',()=>{
  const candidates = analyses.map(a => ({...a, decision:'WAIT_PRICE' as const, ticket:null}));
  const rep = buildRecommendations(candidates,feeds,defaults,undefined,'demo');
  assert.equal(rep.tplus.length,0);
  assert.equal(rep.hold.length,0);
  for (const p of rep.accumulate) {
    const z = p.rangeEntry?.reference;
    assert.ok(z && z[0] <= p.price && p.price <= z[1]*1.06);
    if (p.buyZone) assert.ok(p.buyZone[0] >= z[0] && p.buyZone[1] <= z[1]);
  }
});

test('A strong base with thin reward remains visible without producing an accumulation signal',()=>{
  const a=analyses.find(candidate=>candidate.row.status==='OK')!;
  assert.ok(a);
  const candidate:Analysis={...a, row:{...a.row,symbol:'BVB',price:10400}, cmf:.47, rvol:.6,
    accumulation:{...a.accumulation,state:'BASE',extended:false,floor:10250,ceiling:10650,fib618:10570.07},
    technical:{...a.technical,bands:{...a.technical.bands,D:{...a.technical.bands.D,maLoss:false,ma50:10400}}},
  };
  const rep=buildRecommendations([candidate],{BVB:candidate.feed,VNINDEX:feeds.VNINDEX},defaults,undefined,'demo');
  assert.equal(rep.accumulate[0]?.rangeEntry?.state,'THIN_REWARD');
  assert.equal(rep.accumulate[0]?.buyZone,null);
  assert.equal(rep.accumulate[0]?.targets.length,0);
  assert.equal(rep.decisions[0].base,'Biên mỏng · không có vùng vào');
  assert.equal(rep.decisions[0].gom,null);
  assert.deepEqual(rep.summary.topAccumulate,[]);
});

test('Strong weekly/monthly trends qualify for technical Hold without financials, while the combined list requires both',t=>{
  const day='2026-11-27';
  const end=Date.parse(day+'T09:30:00Z');
  t.mock.timers.enable({apis:['Date'],now:end});
  const stream=Array.from({length:1400},(_,i)=>{
    const close=20000+20*i;
    return {time:Math.floor(end/1000)-(1399-i)*86400,open:close-5,high:close+40,low:close-50,close,volume:2e6};
  });
  const stock={candles:stream,source:'fixture',fetchedAt:end,sessionDate:day,cached:false};
  const benchmark={...stock,candles:stream.map(b=>({...b,open:1000,high:1001,low:999,close:1000}))};
  const a=analyze('MBB',stock,benchmark,defaults,false,false,end);
  const rep=buildRecommendations([a],{MBB:stock,VNINDEX:benchmark},defaults,undefined,'demo');
  assert.ok(rep.technicalHold.some(p=>p.symbol==='MBB'));
  assert.deepEqual(rep.hold,[]);
  assert.equal(rep.technicalHold[0].valueCeiling,undefined);
  const e={quality:true,day,metric:'pb',basis:'median peers',ratio:.8,multiple:.8,reference:1,valueCeiling:60000,roe:.18,roa:.015};
  const both=buildRecommendations([a],{MBB:stock,VNINDEX:benchmark},defaults,undefined,'live',{MBB:e});
  assert.equal(both.hold[0]?.symbol,'MBB');assert.equal(both.technicalHold[0]?.symbol,'MBB');
  const near=buildRecommendations([a],{MBB:stock,VNINDEX:benchmark},defaults,undefined,'live',{MBB:{...e,ratio:1.04}});
  assert.equal(near.hold.length,0);assert.equal(near.holdWatch[0]?.symbol,'MBB');
});

test('the entire fixture shares a non-mutating Scanner and T+ decision, source, ticket and blocker',async()=>{
  const {prepareSignals,scannerSignal,signalLabel,recommendationTicket}=await import('../src/recommend/engine');
  const now=Date.now(),raw=analyses.map(a=>[a.decision,a.reason,a.action]);
  const shared=prepareSignals(analyses,feeds,defaults,'demo',now);
  const r=buildRecommendations(analyses,feeds,defaults,undefined,'demo',{},now,undefined,shared);
  assert.equal(r.tplusExecution.size,analyses.length);
  for(const a of analyses){
    const x=r.tplusExecution.get(a.row.symbol)!;
    const row=scannerSignal(a,x);
    assert.ok(row.action.startsWith(signalLabel[x.status]));
    assert.ok(row.action.endsWith(x.source==='STRUCTURE'?'Cấu trúc':'Scanner'));
    assert.equal(row.reason,x.reason||a.reason);
    assert.equal(row.ticket,recommendationTicket(a,x));
    assert.equal(r.issued!.some(p=>p.symbol===a.row.symbol),['READY','PROBE'].includes(x.status));
  }
  assert.deepEqual(analyses.map(a=>[a.decision,a.reason,a.action]),raw);
});

test('same Market Map conclusion and coverage on a full, small and partially missing watchlist',async()=>{
  const {buildMarketMap,sectorConclusion}=await import('../src/market-map/engine.mjs');
  const industry=Object.fromEntries([...SYMS,'AAA','BBB'].map(s=>[s,{id:'BANK',name:'Banks'}]));
  const now=Date.now();
  for(const scope of [SYMS,SYMS.slice(0,2),[...SYMS.slice(0,3),'AAA','BBB']]){
    const map=buildMarketMap(feeds,scope,industry,{allowDemo:true});
    const report=buildRecommendations(analyses,feeds,defaults,industry,'demo',{},now,undefined,undefined,scope);
    const s=map.sectors[0],r=report.sectorFlow[0];
    assert.equal(r.note,sectorConclusion(s).note);assert.equal(r.inflow,sectorConclusion(s).inflow);
    assert.equal(r.members,s.n);assert.equal(r.coverage,s.coverage);
    if(scope===SYMS)assert.ok(s.ready);
    else {assert.ok(!r.inflow);assert.match(r.note,/70%/);}
  }
});
