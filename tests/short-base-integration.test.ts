import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {analyze, defaults, type Feed} from '../src/model';
import {replayClock, replayPrefix, replaySymbol} from '../src/replay/engine';
import {vnDateFromUnix} from '../src/quant/dates';
import {matchesView} from '../src/views';

const {feeds} = JSON.parse(readFileSync(new URL('../docs/examples/oil-short-base-2026-11-27.json', import.meta.url),'utf8')) as {feeds:Record<string,Feed>};

test('Replay shows the first November coil, invalidates it on a closed breakdown and keeps the later ticket independent',()=>{
 for(const [symbol,floor,ceiling,breakDate] of [
  ['BSR',25200,26000,'2026-11-17'],
  ['PVD',16100,16900,'2026-11-18'],
  ['PVS',27800,28900,'2026-11-18'],
 ] as const){
  const active=replaySymbol(symbol,feeds[symbol],feeds.VNINDEX,defaults,'2026-11-16',false);
  assert.equal(active.shortBase?.state,'PREPARE',symbol);
  assert.equal(active.shortBase?.form,'BELOW_MA9',symbol);
  assert.equal(active.shortBase?.knownAt,active.feed.candles.at(-1)?.time,symbol);
  assert.equal(Math.round(active.shortBase?.floor??0),floor,symbol);
  assert.equal(Math.round(active.shortBase?.ceiling??0),ceiling,symbol);
  assert.equal(matchesView(active,'baseWatch'),true,symbol);
  assert.equal(matchesView(active,'baseFib'),false,symbol);
  const failed=replaySymbol(symbol,feeds[symbol],feeds.VNINDEX,defaults,breakDate,false);
  assert.equal(failed.shortBase?.state,'FAILED',symbol);
  assert.equal(failed.shortBase?.ceiling,active.shortBase?.ceiling,symbol);
  assert.equal(failed.shortBase?.evidenceAt,failed.feed.candles.at(-1)?.time,symbol);
  assert.equal(matchesView(failed,'baseWatch'),false,symbol);
  assert.equal(matchesView(failed,'baseFailed'),true,symbol);
 }
 for(const symbol of ['BSR','PVD','PVS']){
  const friday=replaySymbol(symbol,feeds[symbol],feeds.VNINDEX,defaults,'2026-11-27',false);
  assert.equal(matchesView(friday,'baseWatch'),false,symbol);
  assert.equal(matchesView(friday,'baseExit'),false,symbol);
  assert.equal(friday.decision,'BLOCKED',symbol);
  assert.equal(friday.primaryId,'RELIEF',symbol);
 }
});

test('an archived 14:00 bar cannot create a new Scanner accumulation window when reopened after 16:00',()=>{
 const day='2026-11-16';
 const beforeClose=Date.parse(day+'T14:00:00+07:00'), afterClose=replayClock(day);
 const archive=replayPrefix(feeds.BSR,day), benchmark=replayPrefix(feeds.VNINDEX,day);
 const live=analyze('BSR',{...archive,fetchedAt:beforeClose},benchmark,defaults,false,false,afterClose);
 assert.equal(live.priceBasis?.provisional,true);
 assert.equal(vnDateFromUnix(live.shortBase?.asOfTime??0),live.priceBasis?.lastClosedSession);
 assert.notEqual(live.shortBase?.knownAt,archive.candles.at(-1)!.time);
 assert.equal(live.decision,'BLOCKED');
});
