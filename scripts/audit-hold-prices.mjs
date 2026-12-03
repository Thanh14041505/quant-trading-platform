import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
process.env.FINFO_CACHE_DIR ||= fileURLToPath(new URL('../.cache/finfo',import.meta.url));
const {loadFinfo}=await import('../server/finfo.mjs');
const {readHoldPriceHistory}=await import('../src/hold/prices.mjs');
const symbols=(process.argv.find(x=>x.startsWith('--symbols='))?.slice(10)||'FPT,VNINDEX').split(',');
const bars=Number(process.argv.find(x=>x.startsWith('--bars='))?.slice(7)||400);
const output=process.argv.find(x=>x.startsWith('--out='))?.slice(6)||join(tmpdir(),'hold-prices-audit.json');
const report={capturedAt:new Date().toISOString(),bars,feeds:{},errors:{}};
for(const symbol of symbols){try{report.feeds[symbol]=await readHoldPriceHistory(symbol,bars,input=>loadFinfo(input),p=>console.log(`${symbol}: page ${p.page}/${p.maxPages}, ${p.received} raw rows`));console.log(JSON.stringify({symbol,received:report.feeds[symbol].receivedBars,complete:report.feeds[symbol].requestComplete,basis:report.feeds[symbol].priceBasis}));}catch(e){report.errors[symbol]=e.message;console.log(symbol,e.message);if([401,403,429].includes(e.status))break;}}
await writeFile(output,JSON.stringify(report,null,2));console.log('Audit:',output);
