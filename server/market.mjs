import {normalizeProviderPrices} from '../src/provider-prices.mjs';
import {priceCacheValid,readPriceCache,writePriceCache} from './price-cache.mjs';
// Price/volume only. No fundamentals, no SDK, no API key sent upstream.

const cache = new Map();
const inflight = new Map();
let active = 0;
const waiters = [];
const cooldown = new Map();
const MAX_ACTIVE = 4;
const index = s => s === 'VNINDEX' || s === 'VN30';
const vnDate = time => new Date(time * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
export function symbolsFrom(input) {
  if (typeof input !== 'string' || input.length > 500) throw new Error('Invalid symbols');
  const symbols = [...new Set(input.toUpperCase().split(/[\s,;]+/).filter(Boolean))];
  if (!symbols.length || symbols.length > 6 || symbols.some(s => !/^(?:[A-Z][A-Z0-9]{1,7})$/.test(s))) throw new Error('Use 1–6 valid symbols per request');
  return symbols;
}
export function normalize(symbol, rows) {
  const days = new Map();
  for (const c of rows) {
    if (![c.time, c.open, c.high, c.low, c.close, c.volume].every(Number.isFinite) || c.time <= 0 || c.volume < 0 || c.low <= 0 || c.high < Math.max(c.open,c.close,c.low) || c.low > Math.min(c.open,c.close)) continue;
    if (c.time > Date.now()/1000 + 86400) continue;
    const factor = index(symbol) ? 1 : 1000;
    const date=vnDate(c.time);
    const previous=days.get(date);
    if (previous && (previous.volume!==c.volume || ['open','high','low','close'].some(k=>previous[k]!==c[k]*factor)))
      throw Error('OHLCV xung đột tại '+date);
    days.set(date, {...c, open:c.open*factor, high:c.high*factor, low:c.low*factor, close:c.close*factor});
  }
  const candles = [...days.values()].sort((a,b)=>a.time-b.time);
  if (candles.length < 60) throw new Error('Insufficient valid OHLCV (<60 bars)');
  if (Date.now()/1000 - candles.at(-1).time > 7*86400) throw new Error(`Stale feed: ${vnDate(candles.at(-1).time)}`);
  return candles;
}
async function getJson(url, provider, fetcher, timeout=10_000) {
  if ((cooldown.get(provider) || 0) > Date.now()) throw new Error(`${provider} cooling down after rate limit`);
  const response = await fetcher(url, {headers:{Accept:'application/json','User-Agent':'TPlusLab/1.0'}, signal:AbortSignal.timeout(timeout)});
  if (response.status === 429) {
    const seconds = Math.min(300, Math.max(60, Number(response.headers.get('retry-after')) || 60));
    cooldown.set(provider, Date.now()+seconds*1000);
    throw new Error(`${provider} rate limited; retry after ${seconds}s`);
  }
  if (!response.ok) throw new Error(`${provider} HTTP ${response.status}`);
  return response.json();
}
export async function fromVndirect(symbol, bars, fetcher=fetch, observe=null) {
  const path = index(symbol) ? 'vnmarket_prices' : 'stock_prices';
  const all=[],size=Math.min(bars,1000),deadline=Date.now()+16_000;
  for(let page=1;page<=Math.ceil(bars/size);page++){
    try {
      const data=await getJson(`https://api-finfo.vndirect.com.vn/v4/${path}?q=${encodeURIComponent('code:'+symbol)}&sort=date:desc&size=${size}&page=${page}`,'VNDirect',fetcher,Math.max(1,Math.min(8000,deadline-Date.now())));
      if(!Array.isArray(data.data))throw new Error('Invalid VNDirect response');
      if(data.data.some(row=>row?.code!=null&&row.code!==symbol))throw Object.assign(Error('VNDirect trả sai mã so với yêu cầu '+symbol),{wrongSymbol:true});
      all.push(...data.data);if(data.data.length<size)break;
      if(Date.now()>=deadline)break;
    }catch(e){if(e.wrongSymbol||!all.length)throw e;break;}
  }
  const normalized=normalizeProviderPrices(symbol, all.map(r=>({...r,code:r.code??symbol})),
    vnDate(Date.now()/1000), {allowRaw:true,maxAge:7});
  if(observe)observe(all,normalized.priceBasis);
  return normalized.candles.slice(-bars);
}
export async function fromVps(symbol,bars,fetcher=fetch) {
  const to=Math.floor(Date.now()/1000), from=to-Math.ceil(bars*1.8)*86400;
  const d=await getJson(`https://histdatafeed.vps.com.vn/tradingview/history?symbol=${encodeURIComponent(symbol)}&resolution=D&from=${from}&to=${to}`,'VPS',fetcher,8000);
  if (d.s!=='ok' || !Array.isArray(d.t)) throw new Error('Invalid VPS response');
  return normalize(symbol,d.t.map((time,i)=>({time,open:d.o?.[i],high:d.h?.[i],low:d.l?.[i],close:d.c?.[i],volume:d.v?.[i]}))).slice(-bars);
}
async function limited(fn) {
  // A released permit is handed directly to the oldest waiter.
  if (active>=MAX_ACTIVE) await new Promise(resolve=>waiters.push(resolve)); else active++;
  try { return await fn(); } finally {const next=waiters.shift(); if(next) next(); else active--;}
}
export async function loadOne(symbol,bars=800) {
  const key=`${symbol}:${bars}`, hit=cache.get(key);
  if(hit && priceCacheValid(hit)) return {...hit, cached:true};
  if(inflight.has(key)) return inflight.get(key);
  const task=limited(async()=>{
    const disk=await readPriceCache(process.env.MARKET_CACHE_DIR,symbol,bars);
    if(disk?.priceBasis){cache.set(key,disk);return disk;}
    const failures=[];
    for(const [source,loader] of [['VNDirect',fromVndirect],['VPS',fromVps]]) {
      try {
        const fetchedAt=Date.now();
        let activity,priceBasis=index(symbol)?'INDEX_RAW':'UNVERIFIED';
        const candles=await loader(symbol,bars,fetch,(rows,basis)=>{priceBasis=basis;const numeric=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;activity={source:'VNDirect stock_prices',fetchedAt:Date.now(),rows:rows.filter(r=>r.code===symbol&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)).slice(0,60).map(r=>({date:r.date,time:r.time,matchedVolume:numeric(r.nmVolume),matchedValue:numeric(r.nmValue),putThroughVolume:numeric(r.ptVolume),putThroughValue:numeric(r.ptValue)}))};});
        const jumps=index(symbol)?[]:candles.filter((c,i)=>i>0&&Math.abs(c.close/candles[i-1].close-1)>.20).map(c=>vnDate(c.time));
        const result={candles,source,priceBasis,unit:index(symbol)?'INDEX_POINTS':'VND',jumps,...(activity?{activity}:{}),fetchedAt,sessionDate:vnDate(candles.at(-1).time),cached:false,frequency:'D1',requestedBars:bars,receivedBars:candles.length,historyPartial:candles.length<bars,quoteType:'latest available daily bar',fallbackReason:failures.join('; ') || null};
        if(cache.size>=1000) cache.delete(cache.keys().next().value);
        cache.set(key,result); await writePriceCache(process.env.MARKET_CACHE_DIR,symbol,bars,result); return result;
      } catch(e) { failures.push(String(e.message)); }
    }
    throw new Error(failures.join('; '));
  });
  inflight.set(key,task);
  try{return await task;}finally{inflight.delete(key);}
}
export async function marketHandler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  if(req.method!=='GET') {res.statusCode=405;res.setHeader('Allow','GET');return res.end(JSON.stringify({error:'Method not allowed'}));}
  if(process.env.MARKET_API_KEY && req.headers['x-market-key']!==process.env.MARKET_API_KEY) {res.statusCode=401;return res.end(JSON.stringify({error:'API key required. Enter the access key in Settings for this session.'}));}
  const url=new URL(req.url,'http://localhost');
  let symbols,bars;
  try { symbols=symbolsFrom(url.searchParams.get('symbols')); bars=Number(url.searchParams.get('bars') || 800); if(![400,800,1000,2000,3000].includes(bars)) throw new Error('bars must be 400, 800, 1000, 2000 or 3000'); }
  catch(e){res.statusCode=400;return res.end(JSON.stringify({error:e.message}));}
  const series={},errors={};
  await Promise.all(symbols.map(async symbol=>{try{series[symbol]=await loadOne(symbol,bars);}catch(e){errors[symbol]=e.message;}}));
  res.statusCode=Object.keys(series).length ? 200 : 502;
  res.end(JSON.stringify({series,errors,fetchedAt:Date.now()}));
}
