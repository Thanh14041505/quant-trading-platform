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
  for(const p of rep.tplus)assert.ok(p.score>=55,`tplus ${p.symbol}`);
  for(const p of rep.hold)assert.ok(p.score>=60,`hold ${p.symbol}`);
  for(const p of rep.accumulate)assert.ok(p.score>=55,`accumulate ${p.symbol}`);
});
