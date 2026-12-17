import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {replaySymbol,replayPrefix,replayClock} from '../src/replay/engine';
import {captureRun,validateLedgerBackup} from '../src/desk/engine';
import {reviewNext} from '../src/desk/next-session';
import {NextSessionBoard} from '../src/workspace/NextSessionBoard';
import {defaults,type Feed} from '../src/model';

const load=(s:string):Feed=>JSON.parse(readFileSync('docs/entry-v143/'+s+'.json','utf8'));
const date='2025-07-22', next='2025-07-23', settings={...defaults,planMode:"CLASSIC" as const,minProfitPct:6};
const stock=load('VND'), market=load('VNINDEX');
const analysis=replaySymbol('VND',stock,market,settings,date,false);
const originFeeds={VND:analysis.feed,VNINDEX:replayPrefix(market,date)};
const run=captureRun([analysis],originFeeds,settings,['VND'],'live',replayClock(date))!;
const row=run.rows[0], feeds={VND:replayPrefix(stock,next),VNINDEX:replayPrefix(market,next)};
function withBar(low:number,high:number,close:number,hour=17,open=close) {
  const f=structuredClone(feeds.VND);
  Object.assign(f.candles.at(-1)!,{low,high,close,open});
  f.fetchedAt=Date.parse(next+'T'+hour+':15:00+07:00');
  return f;
}
const cap=Math.min(row.maxBuy!,row.entryHigh!);
const observedAtClose=(close:number,primaryTrigger:boolean)=>({...row,session:next,fetchedAt:replayClock(next),
  price:close,frozen:{...row.frozen!,recordedDate:next},primaryTrigger});
test('closed Scanner observation survives journal round trip and renders the VND plan with original prices',()=>{
  const saved=validateLedgerBackup(JSON.parse(JSON.stringify({schema:1,runs:[run]})),replayClock(next));
  assert.ok(saved[0].rows[0].frozen?.key.startsWith('CONT-1'));
  const r=reviewNext(row,feeds.VND,feeds.VNINDEX);
  assert.equal(r.session,next);
  assert.match(renderToStaticMarkup(<NextSessionBoard runs={saved} feeds={feeds} mode="live" onOpen={()=>{}}/>),/CONT-1/);
  assert.equal(saved[0].rows[0].entryLow,analysis.ticket?.low);
});
test('forming, stale and demo-mixed captures never become live evening plans',()=>{
  const early=structuredClone(analysis);
  early.feed.fetchedAt=Date.parse(date+'T14:00:00+07:00');
  for(const [a,mode,at] of [[early,'live',early.feed.fetchedAt],[analysis,'demo',replayClock(date)],[analysis,'live',replayClock(next)]] as const) {
    assert.equal(captureRun([a],originFeeds,settings,['VND'],mode,at)?.rows[0].frozen,undefined);
  }
});
test('same bar retains touch, stop and target with no inferred ordering or recovery',()=>{
  const f=withBar(row.stop!,row.target!,row.price);
  const r=reviewNext(row,f,feeds.VNINDEX);
  assert.equal(r.touched,true);assert.equal(r.held,false);assert.equal(r.target,true);assert.equal(r.stop,true);
  assert.equal(r.ambiguous,true);
  assert.match(r.label,/cùng nến.*Chưa rõ thứ tự/);
});
test('expiration, changed basis, missing exact next session and weekends are explicit',()=>{
  assert.match(reviewNext({...row,frozen:{...row.frozen!,remaining:0}},feeds.VND,feeds.VNINDEX).label,/hết hạn/);
  assert.match(reviewNext({...row,price:row.price+1},feeds.VND,feeds.VNINDEX).label,/thay đổi/);
  assert.match(reviewNext(row,{...feeds.VND,source:'OTHER'},feeds.VNINDEX).label,/nguồn/);
  assert.match(reviewNext(row,originFeeds.VND,feeds.VNINDEX).label,/Thiếu giá đúng/);
  assert.match(reviewNext({...row,frozen:{...row.frozen!,recordedDate:next}},feeds.VND,feeds.VNINDEX).label,/sau khi/);
  assert.equal(reviewNext({...row,frozen:undefined},feeds.VND,feeds.VNINDEX).rawTouched,undefined);
  assert.match(reviewNext(row,feeds.VND,{...feeds.VNINDEX,source:'DEMO giả lập'}).label,/khác chế độ/);
});
test('intraday touch is provisional; exact close confirmation cannot transfer from a moved plan',()=>{
  const pending={...row,primaryTrigger:false},observed=observedAtClose(cap,true);
  const f=withBar(row.entryLow!,cap+1,cap);
  assert.equal(reviewNext(pending,f,feeds.VNINDEX,observed).aboveBeforeConfirm,true);
  assert.equal(reviewNext(pending,f,feeds.VNINDEX,{...observed,stop:row.stop!+1}).confirmed,false);
  const intraday=reviewNext(pending,withBar(row.entryLow!,cap+1,cap,14),feeds.VNINDEX,observed);
  assert.equal(intraday.held,false);assert.equal(intraday.closed,false);assert.equal(intraday.confirmed,false);
  assert.equal(intraday.confirmation,'WAIT_CLOSE');
  const benchmarkIntraday={...feeds.VNINDEX,fetchedAt:Date.parse(next+'T14:00:00+07:00')};
  assert.equal(reviewNext(pending,f,benchmarkIntraday,observed).confirmation,'WAIT_CLOSE');
});
test('an opening gap, a high above cap and the capped entry overlap are independent',()=>{
  assert.ok(cap<row.entryHigh!);
  const raw=reviewNext(row,withBar(cap+1,row.entryHigh!,cap+10),feeds.VNINDEX);
  assert.equal(raw.rawTouched,true);assert.equal(raw.touched,false);
  assert.equal(raw.openOverCap,true);assert.match(raw.label,/entry gốc/);
  const wick=reviewNext(row,withBar(row.entryLow!,cap+1,cap,17,cap),feeds.VNINDEX);
  assert.equal(wick.rawTouched,true);assert.equal(wick.touched,true);
  assert.equal(wick.openOverCap,false);assert.equal(wick.above,true);
  const revisit=reviewNext(row,withBar(row.entryLow!,cap+10,cap,17,cap+10),feeds.VNINDEX);
  assert.equal(revisit.openOverCap,true);assert.equal(revisit.touched,true);
  assert.deepEqual(revisit.bar,{open:cap+10,high:cap+10,low:row.entryLow,close:cap});
});
test('a comparable journal can explicitly report no trigger or conflicting evidence',()=>{
  const f=withBar(row.entryLow!,cap+10,cap+4,17,cap+10);
  const wait={...row,primaryTrigger:false};
  const yes=observedAtClose(cap+4,true), no=observedAtClose(cap+4,false);
  assert.equal(reviewNext(wait,f,feeds.VNINDEX).confirmation,'NO_COMPARABLE_LOG');
  assert.equal(reviewNext(wait,f,feeds.VNINDEX,[no]).confirmation,'NOT_TRIGGERED');
  const mismatches=[{...yes,symbol:'VIX'}, {...yes,price:cap+3}, {...yes,frozen:{...yes.frozen,name:'Khác biến thể'}},
    {...yes,fetchedAt:Date.parse(next+'T14:00:00+07:00')}, {...yes,frozen:{...yes.frozen,recordedDate:date}}];
  assert.equal(reviewNext(wait,f,feeds.VNINDEX,mismatches).confirmation,'NO_COMPARABLE_LOG');
  assert.equal(reviewNext(wait,f,feeds.VNINDEX,[yes,no]).confirmation,'CONFLICT');
  assert.equal(reviewNext(wait,f,feeds.VNINDEX,[...mismatches,no,yes]).confirmed,false);
  const confirm=reviewNext(wait,f,feeds.VNINDEX,[...mismatches,yes]);
  assert.equal(confirm.confirmation,'TRIGGERED');
  assert.equal(confirm.aboveBeforeConfirm,true);
  const noOrder=reviewNext(wait,withBar(row.entryLow!,cap+10,cap+4,17,cap),feeds.VNINDEX,yes);
  assert.equal(noOrder.confirmed,true);assert.equal(noOrder.aboveBeforeConfirm,false);
});
test('malformed and zero-volume next-session prices cannot establish a touch',()=>{
  const noTrades=withBar(row.entryLow!,cap+10,cap);
  noTrades.candles.at(-1)!.volume=0;
  const inconsistent=withBar(row.entryLow!,cap+10,cap,17,cap+11);
  for(const feed of [noTrades,inconsistent]) {
    const review=reviewNext(row,feed,feeds.VNINDEX);
    assert.match(review.label,/OHLCV.*không hợp lệ/);
    assert.equal(review.touched,undefined);
    assert.equal(review.confirmation,undefined);
  }
});
