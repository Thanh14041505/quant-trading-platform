import {profileTrials} from '../src/strategy-lab/profiles';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {defaults,type Feed} from '../src/model';
import {replayPrefix,replaySymbol} from '../src/replay/engine';
import {replayRuleProfile} from '../src/replay/rule-profile';
import {vnDateFromUnix as day} from '../src/quant/dates';
const {feeds}=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8')) as {feeds:Record<string,Feed>};
const date='2026-10-23',bm=feeds.VNINDEX,stock=feeds.PAN;
test('replaying PAN excludes future stock and index bars from rule selection and trigger',()=>{
  const distort=(f:Feed)=>({...f,candles:f.candles.map(b=>day(b.time)>date?
    {...b,open:b.open*2,high:b.high*2,low:b.low*2,close:b.close*2,volume:b.volume*3}:b)});
  const run=(f:Feed,b:Feed)=>replayRuleProfile(replaySymbol('PAN',f,b,defaults,date),b,defaults,date);
  const result=run(stock,bm);
  assert.equal(result.cut,'2026-10-22');assert.equal(result.trials,profileTrials);assert.ok(result.row);
  assert.equal(result.row.id,'BASE_ICHIMOKU');assert.ok(result.row.firstTest<date);
  assert.deepEqual(run(distort(stock),distort(bm)),result);
});
test('missing replay session and insufficient history report separate failures',()=>{
  const short=(f:Feed)=>({...f,candles:f.candles.slice(-130)});
  const a=replaySymbol('PAN',short(stock),short(bm),defaults,date);
  assert.throws(()=>replayRuleProfile(a,replayPrefix(bm,'2026-10-22'),defaults,date),/đúng phiên/);
  assert.throws(()=>replayRuleProfile(a,short(bm),defaults,date),/180/);
});
