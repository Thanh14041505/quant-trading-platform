import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm,writeFile} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
import {priceCacheValid,readPriceCache,writePriceCache} from '../server/price-cache.mjs';
const at=(date:string,hour:number)=>Date.parse(`${date}T${String(hour).padStart(2,'0')}:00:00+07:00`);
test('local price cache keeps close snapshots overnight, expires before next market open, never extends an intraday bar',()=>{const close={fetchedAt:at('2026-10-26',17),sessionDate:'2026-10-26'};assert.ok(priceCacheValid(close,at('2026-10-26',21)));assert.ok(priceCacheValid(close,at('2026-10-27',8)));assert.equal(priceCacheValid(close,at('2026-10-27',9)),false);assert.equal(priceCacheValid({...close,fetchedAt:at('2026-10-26',14)},at('2026-10-26',15)),false);assert.equal(priceCacheValid({...close,sessionDate:'2026-10-23'},at('2026-10-26',21)),false);assert.equal(priceCacheValid(close,close.fetchedAt-1),false);});
test('disk round trip preserves actual timestamps and units, corrupt cache falls back instead of fabricating price',async()=>{const dir=await mkdtemp(path.join(os.tmpdir(),'tplus-price-cache-'));try{const feed={source:'FIXTURE',fetchedAt:at('2026-10-26',17),sessionDate:'2026-10-26',candles:Array.from({length:60},(_,i)=>({time:100000+i*86400,open:10000,close:10500,high:11000,low:9900,volume:12345}))};await writePriceCache(dir,'AAA',400,feed);const out=await readPriceCache(dir,'AAA',400,at('2026-10-26',18));assert.equal(out.fetchedAt,feed.fetchedAt);assert.equal(out.candles[0].close,10500);assert.ok(out.cached);await writeFile(path.join(dir,'AAA-400.json'),'{broken');assert.equal(await readPriceCache(dir,'AAA',400,at('2026-10-26',18)),null);assert.equal(await readPriceCache(dir,'../../BAD',400),null);}finally{await rm(dir,{recursive:true,force:true});}});

test('15:00 ICT loại cache trước mốc kể cả khi mới tải 1 ms, giữ dữ liệu tải đúng mốc',()=>{
 const sessionDate='2026-12-29',close=at(sessionDate,15);
 assert.equal(priceCacheValid({sessionDate,fetchedAt:close-1},close),false);
 assert.equal(priceCacheValid({sessionDate,fetchedAt:close},close+120_000),true);
});
