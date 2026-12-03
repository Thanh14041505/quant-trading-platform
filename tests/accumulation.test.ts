import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {accumulationRead} from '../src/accumulation';
import {analyzeSmc} from '../src/quant/smc';
import {analyze,defaults,demoFeeds} from '../src/model';
import {matchesView} from '../src/views';
import {AccumulationPanel} from '../src/AccumulationPanel';
const capture=JSON.parse(readFileSync(new URL('./fixtures/accumulation-2026-10-23.json',import.meta.url),'utf8'));
test('actual ORS: strict quiet segment ends before launch, without joining older volatile candles',()=>{
 const c=capture.feeds.ORS.candles,b=accumulationRead(c),before=accumulationRead(c.filter((bar:any)=>bar.time<=b.endTime!));
 assert.equal(b.state,'RECENT_BREAKOUT');assert.equal(b.extended,true);assert.equal(b.breakoutAge,3);assert.equal(b.days,12);assert.equal(b.fibContext,'DISCOUNT');
 assert.equal(before.state,'BASE');assert.equal(before.days,b.days);assert.equal(before.endTime,b.endTime);assert.equal(before.fib618,b.fib618);
 assert.ok(b.bodyBandPct!<=4&&b.closeBandPct!<=3);
});
test('longer qualifying base is retained, but no more than120 sessions; BB squeeze and positive flow are not prerequisites',()=>{
 const c=Array.from({length:200},(_,i)=>({time:1700000000+i*86400,open:10300,close:10300+Math.sin(i)*25,high:10400,low:10200,volume:100000}));
 const smc={...analyzeSmc(c),fib500:11000,fib618:10764};
 const b=accumulationRead(c,smc),short=accumulationRead(c.slice(-70),smc);
 assert.equal(b.state,'BASE');assert.equal(b.days,120);assert.ok(short.days<b.days);assert.equal(b.breakoutAge,null);
});
test('insufficient history and a steady falling trend do not become accumulation bases',()=>{
 const c=capture.feeds.ORS.candles.slice(-100);
 assert.equal(accumulationRead(c.slice(-30)).state,'NO_DATA');
 const falling=c.map((b:any,i:number)=>({...b,close:20000-i*100,open:20010-i*100,low:19900-i*100,high:20100-i*100}));
 assert.equal(accumulationRead(falling).matched,false);
});
test('a broken recent floor excludes the pattern and cannot remain in the watch filter',()=>{
 const c=structuredClone(capture.feeds.ORS.candles);c[c.length-1]={...c.at(-1),open:13000,high:13000,low:11800,close:12000};
 const b=accumulationRead(c);assert.equal(b.state,'BROKEN');assert.equal(b.matched,false);
});
test('filter is independent of buy eligibility but excludes filtered liquidity and stale sessions; detail explains not chasing',()=>{
 const f=demoFeeds(['TEST'],400),a=analyze('TEST',f.TEST,f.VNINDEX,defaults,true,false);
 a.accumulation=accumulationRead(capture.feeds.ORS.candles);a.row.status='OK';a.row.sessionLagDays=0;a.decision='LOW_REWARD';
 assert.equal(matchesView(a,'accumulation'),true);assert.equal(matchesView(a,'buy'),false);
 a.row.status='FILTERED';assert.equal(matchesView(a,'accumulation'),false);a.row.status='OK';a.row.sessionLagDays=4;assert.equal(matchesView(a,'accumulation'),false);
 const html=renderToStaticMarkup(createElement(AccumulationPanel,{a}));assert.ok(html.includes('Vừa rời nền'));assert.ok(html.includes('tránh mua đuổi'));assert.ok(html.includes('Fibo 0.618'));
});

test('minimum six real observations: a six-session quiet discount base qualifies, missing Fib and five sessions do not',()=>{
 const c=Array.from({length:80},(_,i)=>({time:1700000000+i*86400,open:10000,close:10000,high:10100,low:9900,volume:100000}));
 c[73]={...c[73],open:12000,close:12000,high:12100,low:11900};
 const smc={...analyzeSmc(c),fib500:11000,fib618:10764};
 assert.equal(accumulationRead(c).matched,false);
 const b=accumulationRead(c,smc);assert.equal(b.state,'BASE');assert.equal(b.days,6);assert.equal(b.tier,'SHORT');assert.equal(b.fibContext,'DISCOUNT');
 c[74]={...c[73],time:c[74].time};assert.equal(accumulationRead(c,smc).matched,false);
});
test('outside-discount PET no longer passes strict base filter even if older MA9-only rule accepted it',()=>{
 const feed=JSON.parse(readFileSync(new URL('./fixtures/pet-base-2026-10-23.json',import.meta.url),'utf8'));
 assert.equal(accumulationRead(feed.candles).matched,false);assert.equal(accumulationRead(feed.candles.slice(0,-2)).matched,false);
});
test('REE actual screenshot dates: seven quiet sessions Oct9–19, frozen before launch; not47 sessions',()=>{
 const c=JSON.parse(readFileSync(new URL('./fixtures/ree-base-2026-10-23.json',import.meta.url),'utf8')).candles;
 const end=1792368000,before=accumulationRead(c.filter((b:any)=>b.time<=end)),now=accumulationRead(c);
 assert.equal(before.state,'BASE');assert.equal(before.days,7);assert.equal(before.startTime,1791504000);assert.equal(before.endTime,end);
 assert.equal(now.state,'RECENT_BREAKOUT');assert.equal(now.days,7);assert.equal(now.endTime,before.endTime);assert.equal(now.fib618,before.fib618);assert.equal(now.breakoutAge,3);
 assert.ok(now.bodyBandPct!<2&&now.closeBandPct!<2);assert.equal(now.zoneRatio,1);
});
test('volatile bodies, wicks, alternating prices, and gaps cannot hide inside a long sideways hit ratio',()=>{
 const quiet=Array.from({length:100},(_,i)=>({time:1700000000+i*86400,open:10000,close:10000+(i%2)*30,high:10100,low:9900,volume:100000}));
 const smc={...analyzeSmc(quiet),fib500:11000,fib618:10764};assert.equal(accumulationRead(quiet,smc).matched,true);
 for(const patch of [{open:9600,high:10100},{low:9000},{open:11000,high:11100}]){
  const c=structuredClone(quiet);Object.assign(c[c.length-4],patch);assert.equal(accumulationRead(c,smc).matched,false);
 }
 const oscillating=quiet.map((b,i)=>({...b,open:i%2?10400:9800,close:i%2?10400:9800,high:i%2?10500:9900,low:i%2?10300:9700}));assert.equal(accumulationRead(oscillating,smc).matched,false);
});
