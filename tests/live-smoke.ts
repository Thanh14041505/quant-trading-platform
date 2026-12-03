// Optional real-network check. Not run by npm test (deterministic tests stay offline).
import { loadOne } from '../server/market.mjs';
import { analyze, defaults } from '../src/model';
const started=Date.now();
const feeds=Object.fromEntries(await Promise.all(['VNINDEX','FPT','HPG'].map(async symbol=>[symbol,await loadOne(symbol,1000)])));
for(const symbol of ['FPT','HPG']) {const a=analyze(symbol,feeds[symbol],feeds.VNINDEX,defaults);console.log(JSON.stringify({symbol,source:a.feed.source,session:a.feed.sessionDate,bars:a.feed.candles.length,price:a.row.price,score:a.score,setup:a.setup,action:a.action,strategies:a.row.strategies.length,pivots:a.pivots.length,majorSwings:a.row.smc?.zigzag.length,rr:a.ticket?.rr,netRR:a.ticket?.netRR}));}
const hit=await loadOne('FPT',1000);if(!hit.cached)throw Error('Expected cache hit');
console.log(JSON.stringify({elapsedMs:Date.now()-started,cacheHit:hit.cached}));
