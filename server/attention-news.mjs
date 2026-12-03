import {mkdir, readFile, rename, stat, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const ATTENTION_FEEDS = [
  {id:'cafef-securities',label:'CafeF · Chứng khoán',url:'https://cafef.vn/thi-truong-chung-khoan.rss',channel:'/thi-truong-chung-khoan.chn'},
  {id:'cafef-companies',label:'CafeF · Doanh nghiệp',url:'https://cafef.vn/doanh-nghiep.rss',channel:'/doanh-nghiep.chn'},
];
const ONE_MINUTE = 60_000;
const POLL_INTERVAL = 20 * ONE_MINUTE;
const MAX_GAP = 90 * ONE_MINUTE;
const RETENTION = 90 * 24 * 60 * ONE_MINUTE;
const MAX_ITEMS = 9000;
const MAX_INTERVALS = 2000;
const MAX_RSS_BYTES = 600_000;
const ARCHIVE_FILE = 'cafef-rss-v1.json';
const SOURCE = 'CafeF RSS';
const TERMS = 'https://cafef.vn/index.rss';
const SOURCE_IDS = new Set(ATTENTION_FEEDS.map(feed => feed.id));
const viDay = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'});

// A bounded issuer catalog. Bare tickers, ambiguous names and unsupported
// aliases do not establish that the tested ticker was absent from the feed.
const ISSUERS = {
  ACB:['HOSE','Ngân hàng Á Châu','Asia Commercial Bank'],
  CTG:['HOSE','VietinBank','Ngân hàng Công Thương Việt Nam'],
  DGC:['HOSE','Hóa chất Đức Giang'],
  FPT:['HOSE','Tập đoàn FPT','Công ty Cổ phần FPT'],
  GAS:['HOSE','PV Gas','Tổng công ty Khí Việt Nam'],
  HDB:['HOSE','HDBank','Ngân hàng Phát triển Thành phố Hồ Chí Minh'],
  HPG:['HOSE','Tập đoàn Hòa Phát','Thép Hòa Phát'],
  MBB:['HOSE','MB Bank','Ngân hàng Quân đội'],
  MSN:['HOSE','Tập đoàn Masan','Masan Group'],
  MWG:['HOSE','Thế Giới Di Động','Mobile World Group'],
  PNJ:['HOSE','Vàng bạc Đá quý Phú Nhuận','Vàng bạc PNJ'],
  SSI:['HOSE','Chứng khoán SSI'],
  STB:['HOSE','Sacombank','Ngân hàng Sài Gòn Thương Tín'],
  TCB:['HOSE','Techcombank','Ngân hàng Kỹ Thương Việt Nam'],
  VCB:['HOSE','Vietcombank','Ngân hàng Ngoại thương Việt Nam'],
  VHM:['HOSE','Vinhomes'],
  VIC:['HOSE','Vingroup'],
  VNM:['HOSE','Vinamilk','Công ty Cổ phần Sữa Việt Nam'],
  VPB:['HOSE','VPBank','Ngân hàng Việt Nam Thịnh Vượng'],
  VRE:['HOSE','Vincom Retail'],
  CMG:['HOSE','Tập đoàn Công nghệ CMC','Tập đoàn CMC','CMC Corporation'],
  ELC:['HOSE','Công nghệ Viễn thông Elcom','Công ty Elcom','Tập đoàn Elcom','Cổ phiếu Elcom'],
  // KLB completed its transfer from UPCoM to HOSE on 2026-01-15.
  KLB:['HOSE','KienlongBank','Ngân hàng Kiên Long','Ngân hàng TMCP Kiên Long'],
  NVB:['HNX','Ngân hàng Quốc Dân','Ngân hàng NCB','National Citizen Bank'],
  NVL:['HOSE','Novaland','Tập đoàn Địa ốc No Va'],
  PCB:['UPCOM','PVcomBank','Ngân hàng Đại Chúng Việt Nam','Ngân hàng TMCP Đại Chúng Việt Nam'],
  VTP:['HOSE','Viettel Post','Bưu chính Viettel'],
};

const fold = text => text.normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[đĐ]/g,letter=>letter==='Đ'?'D':'d');
const words = text => fold(text).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const issuerPhrases = new Map(Object.entries(ISSUERS).map(([symbol,[, ...aliases]]) => [
  symbol, aliases.map(text => ({text,key:' '+words(text)+' '})),
]));
const stockCode = symbol => /^[A-Z][A-Z0-9]{1,7}$/.test(symbol) && !['VNINDEX','VN30'].includes(symbol);

export function matchAttentionHeadline(title, symbols) {
  const allowed = symbols instanceof Set ? symbols : new Set(symbols);
  const sample = ' '+words(title)+' ';
  const marketContext = fold(title);
  const matches = new Map();
  for (const [symbol,phrases] of issuerPhrases) {
    if (!allowed.has(symbol)) continue;
    const issuer = phrases.find(phrase => sample.includes(phrase.key));
    if (issuer) matches.set(symbol,{symbol,method:'alias',evidence:issuer.text});
  }
  const explicit = /(?:\b(?:[Cc]o phieu|CO PHIEU|[Mm]a chung khoan|MA CHUNG KHOAN|[Mm]a co phieu|MA CO PHIEU)\s*[:–-]?\s*|\b(HOSE|HSX|HNX|UPCoM|UPCOM)\s*[:–-]\s*)([A-Z][A-Z0-9]{1,7})(?=$|[^A-Za-z0-9])/g;
  for (const [cue,venue,symbol] of marketContext.matchAll(explicit)) {
    if (!allowed.has(symbol) || matches.has(symbol) || !stockCode(symbol)) continue;
    const issuerVenue = ISSUERS[symbol]?.[0];
    if (venue && issuerVenue && (venue==='HSX'?'HOSE':venue.toUpperCase())!==issuerVenue) continue;
    // For PCB a technical product code can also appear beside words like
    // 'mã'. Match explicit trading context only, and reject PCB-board context.
    if (symbol==='PCB' && /\b(?:bo mach|mach in|printed circuit board|pcb board)\b/i.test(marketContext)) continue;
    matches.set(symbol,{symbol,method:'explicit',evidence:cue});
  }
  return [...matches.values()];
}

const xmlEntities = {amp:'&',lt:'<',gt:'>',apos:"'",quot:'"',nbsp:' '};
function xmlText(value) {
  return value.trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/,'$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(entity,code)=>{
      if (!code.startsWith('#')) return xmlEntities[code.toLowerCase()] ?? entity;
      const cp = /^#x/i.test(code) ? Number.parseInt(code.slice(2),16) : Number(code.slice(1));
      return Number.isInteger(cp) && cp>0 && cp<=0x10FFFF && !(cp>=0xD800 && cp<=0xDFFF) ? String.fromCodePoint(cp) : '';
    })
    .replace(/<[^>]*>/g,' ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();
}
const element = (text,tag) => xmlText(new RegExp('<'+tag+'(?:\\s[^>]*?)?>([\\s\\S]*?)<\\/'+tag+'\\s*>','i').exec(text)?.[1] ?? '');

function validDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===day;
}

const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pad = value => String(value).padStart(2,'0');
function publishTime(text, observedAt) {
  const unknown = {publishedAt:null,publishedDate:null,timePrecision:'unknown'};
  if (validDay(text)) return text<=viDay.format(observedAt) ? {...unknown,publishedDate:text,timePrecision:'day'} : unknown;
  const rfc = /^(?:[A-Z][a-z]{2},\s*)?(\d{1,2}) ([A-Z][a-z]{2}) (\d{2}|\d{4}) (\d{2}):(\d{2})(?::(\d{2}))? (GMT|UTC|[+-]\d{4})$/.exec(text);
  let iso = text;
  if (rfc) {
    const [,day,month,year,hour,minute,second='00',zone] = rfc;
    const y = year.length===2 ? 2000 + Number(year) : Number(year);
    const offset = zone==='GMT'||zone==='UTC' ? 'Z' : zone.slice(0,3)+':'+zone.slice(3);
    iso = `${y}-${pad(months.indexOf(month)+1)}-${pad(day)}T${hour}:${minute}:${second}${offset}`;
  }
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d{2}:[0-5]\d)$/.test(iso)
      || !validDay(iso.slice(0,10))) return unknown;
  const timestamp = Date.parse(iso);
  return Number.isFinite(timestamp) && timestamp<=observedAt
    ? {publishedAt:timestamp,publishedDate:viDay.format(timestamp),timePrecision:'time'} : unknown;
}

function articleLink(raw) {
  try {
    const url = new URL(raw);
    if (!['https:','http:'].includes(url.protocol) || !['cafef.vn','www.cafef.vn'].includes(url.hostname)
        || url.port || url.username || url.password || !/^\/(?!du-lieu\/)[A-Za-z0-9/_-]+-\d{12,24}\.chn$/.test(url.pathname)) return null;
    const articleId = /-(\d+)\.chn$/.exec(url.pathname)[1];
    return {id:'cafef:'+articleId,url:'https://cafef.vn'+url.pathname};
  } catch { return null; }
}

/** Read the fixed public RSS channels, without parsing DTDs or following article URLs. */
export function readAttentionRss(xml, feed, observedAt) {
  if (typeof xml!=='string' || Buffer.byteLength(xml)>MAX_RSS_BYTES || /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)
      || !/<rss(?:\s[^>]*)?>[\s\S]*<\/rss\s*>\s*$/i.test(xml)) throw Error('Phản hồi không phải RSS CafeF hợp lệ.');
  const channel = /<channel(?:\s[^>]*)?>([\s\S]*?)<\/channel\s*>/i.exec(xml)?.[1] ?? '';
  const head = channel.split(/<item(?:\s|>)/i,1)[0];
  let channelUrl;
  try { channelUrl = new URL(element(head,'link')); } catch {}
  if (!channelUrl || channelUrl.port || channelUrl.username || channelUrl.password || !['https:','http:'].includes(channelUrl.protocol)
      || !['cafef.vn','www.cafef.vn'].includes(channelUrl.hostname) || channelUrl.pathname!==feed.channel) {
    throw Error('Namespace kênh CafeF khác kênh đã xác minh.');
  }
  const raw = [...channel.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)].map(match=>match[1]);
  const sanitizedChannel = channel.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g,'');
  const itemCount = [...sanitizedChannel.matchAll(/<item(?:\s|>)/gi)].length;
  if (itemCount>100) throw Error('RSS vượt giới hạn số bản ghi của kênh.');
  const items = new Map();
  let rejected = itemCount===raw.length ? 0 : Math.max(1,itemCount-raw.length);
  for (const block of raw) {
    const link = articleLink(element(block,'link'));
    const guid = element(block,'guid');
    const guidLink = guid ? articleLink(guid) : null;
    const title = element(block,'title');
    if (!link || !title || title.length>350 || guid && guidLink?.id!==link.id) {rejected++;continue;}
    const time = publishTime(element(block,'pubDate'),observedAt);
    const item = {...link,title,...time};
    if (time.timePrecision!=='time') rejected++;
    const before = items.get(link.id);
    if (before && (before.title!==title || before.publishedAt!==time.publishedAt)) {rejected++;continue;}
    if (!before) items.set(link.id,item);
  }
  const rows = [...items.values()].sort((a,b)=>(b.publishedAt ?? -1)-(a.publishedAt ?? -1)||a.id.localeCompare(b.id));
  return {rows,rejected,itemCount};
}

async function rssBody(response) {
  if (/^(?:[345]\d\d)$/.test(String(response.status))) throw Error(
    response.status>=300 && response.status<400 ? `RSS chuyển hướng HTTP ${response.status}; chưa xác minh đích.` : `RSS trả HTTP ${response.status}.`);
  if (!response.ok || !/xml/i.test(response.headers.get('content-type') ?? '') || !response.body) {
    throw Error('Phản hồi CafeF không phải luồng XML.');
  }
  if (Number(response.headers.get('content-length'))>MAX_RSS_BYTES) throw Error('RSS vượt giới hạn kích thước.');
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let bytes = 0, text = '';
  while (true) {
    const next = await reader.read();
    if (next.done) return text+decoder.decode();
    bytes += next.value.byteLength;
    if (bytes>MAX_RSS_BYTES) {
      await reader.cancel().catch(()=>{});
      throw Error('RSS vượt giới hạn kích thước.');
    }
    text += decoder.decode(next.value,{stream:true});
  }
}

const emptyState = () => ({schema:1,lastAttempt:null,discardedThrough:null,items:[],observations:{}});
const freshFeed = () => ({status:'error',observedAt:null,itemCount:0,rejected:0,error:'Chưa quan sát được kênh RSS.',coverage:[],tail:null});

function appendInterval(intervals,from,to) {
  const last = intervals.at(-1);
  return last?.to===from ? [...intervals.slice(0,-1),{from:last.from,to}] : [...intervals,{from,to}];
}

function mergeFeed(state, feed, result, observedAt) {
  const previous = state.observations[feed.id] ?? freshFeed();
  if (result.status==='rejected') {
    state.observations[feed.id] = {...previous,status:'error',observedAt,itemCount:0,rejected:0,tail:null,
      error:result.reason instanceof Error ? result.reason.message.slice(0,240) : 'Không đọc được RSS.'};
    return;
  }
  const {rows,itemCount,rejected} = result.value;
  const clean = rejected===0 && rows.length>0;
  let coverage = previous.coverage;
  const frontier = rows[0];
  // An earlier HTTP 200 cannot backfill history. Join observed polls only when
  // the old frontier is still in today's bounded RSS feed and neither poll was partial.
  if (clean && previous.tail && observedAt>previous.tail.at && observedAt-previous.tail.at<=MAX_GAP
      && rows.some(row=>row.id===previous.tail.id && row.publishedAt===previous.tail.publishedAt)
      && rows.at(-1).publishedAt<=previous.tail.at) {
    coverage = appendInterval(coverage,previous.tail.at,observedAt);
  }
  state.observations[feed.id] = {
    status:clean?'ok':'partial',observedAt,itemCount,rejected,coverage,
    error:clean ? null : rows.length ? 'Một số bản ghi RSS không có giờ hoặc liên kết xác minh được.' : 'RSS chưa có bản ghi dùng được.',
    tail:clean ? {at:observedAt,id:frontier.id,publishedAt:frontier.publishedAt} : null,
  };
}

function mergeItems(state, feedId, rows, observedAt) {
  const articles = new Map(state.items.map(item=>[item.id,item]));
  for (const row of rows) {
    const before = articles.get(row.id);
    const changed = before && (before.title!==row.title || before.publishedAt!==row.publishedAt || before.publishedDate!==row.publishedDate);
    articles.set(row.id,{
      ...row,url:before?.url ?? row.url,firstSeenAt:Math.min(before?.firstSeenAt ?? observedAt,observedAt),
      correctionAt:changed?observedAt:before?.correctionAt ?? null,
      sourceIds:[...new Set([...(before?.sourceIds ?? []),feedId])].sort(),
    });
  }
  state.items = [...articles.values()];
}

function reconcileFeeds(results) {
  const byId = new Map();
  const conflicts = new Set();
  for (const result of results) {
    if (result.status!=='fulfilled') continue;
    for (const row of result.value.rows) {
      const before = byId.get(row.id);
      if (before && (before.title!==row.title || before.publishedAt!==row.publishedAt || before.publishedDate!==row.publishedDate)) conflicts.add(row.id);
      byId.set(row.id,row);
    }
  }
  if (!conflicts.size) return;
  for (const result of results) {
    if (result.status!=='fulfilled') continue;
    const before = result.value.rows.length;
    result.value.rows = result.value.rows.filter(row=>!conflicts.has(row.id));
    result.value.rejected += before-result.value.rows.length;
  }
}

function trim(state, observedAt) {
  const earliest = observedAt - RETENTION;
  // A cutoff on discarded articles also limits the range that can prove absence.
  const timestamp = item => Math.max(item.firstSeenAt,item.publishedAt ?? 0);
  const sorted = state.items.sort((a,b)=>timestamp(b)-timestamp(a)||a.id.localeCompare(b.id));
  state.items = sorted.slice(0,MAX_ITEMS).filter(item=>timestamp(item)>=earliest);
  if (sorted.length>state.items.length) {
    const discarded = sorted[state.items.length];
    state.discardedThrough = Math.max(state.discardedThrough ?? 0,timestamp(discarded));
  }
  const cutoff = Math.max(earliest,(state.discardedThrough ?? 0)+1);
  for (const value of Object.values(state.observations)) {
    value.coverage = value.coverage.filter(segment=>segment.to>cutoff).slice(-MAX_INTERVALS)
      .map(segment=>({from:Math.max(segment.from,cutoff),to:segment.to}));
  }
}

function itemsFor(state,symbols) {
  const output = new Map();
  const allowed = new Set(symbols);
  for (const article of [...state.items].sort((a,b)=>a.firstSeenAt-b.firstSeenAt||a.id.localeCompare(b.id))) {
    const tickerMatches = matchAttentionHeadline(article.title,allowed);
    if (!tickerMatches.length) continue;
    // Keep stable site IDs. Collapse exact copied headlines only if the exact
    // dated timestamp also agrees. Similar headlines can be distinct articles.
    const copyKey = article.publishedAt!=null
      ? JSON.stringify([words(article.title),article.publishedAt]) : article.id;
    const before = output.get(copyKey);
    if (before) {
      before.sourceIds = [...new Set([...before.sourceIds,...article.sourceIds])].sort();
      continue;
    }
    output.set(copyKey,{...article,eventId:article.id,tickerMatches});
  }
  return [...output.values()].sort((a,b)=>(b.publishedAt ?? b.firstSeenAt)-(a.publishedAt ?? a.firstSeenAt));
}

async function loadState(cacheDir) {
  if (!cacheDir) return emptyState();
  try {
    const pathname = join(cacheDir,ARCHIVE_FILE);
    if ((await stat(pathname)).size>8_000_000) return emptyState();
    const state = JSON.parse(await readFile(pathname,'utf8'));
    if (state?.schema!==1 || !Array.isArray(state.items) || !state.observations || typeof state.observations!=='object') return emptyState();
    state.items = state.items.filter(item=>item && articleLink(item.url)?.id===item.id && typeof item.title==='string' &&
      item.title.length<=350 && Number.isFinite(item.firstSeenAt) && Array.isArray(item.sourceIds) && item.sourceIds.every(id=>SOURCE_IDS.has(id))).slice(0,MAX_ITEMS);
    for (const feed of ATTENTION_FEEDS) {
      const prior = state.observations[feed.id];
      if (!prior || !Array.isArray(prior.coverage)) {delete state.observations[feed.id];continue;}
      prior.coverage = prior.coverage.filter(part=>part && Number.isFinite(part.from) && Number.isFinite(part.to) && part.from<part.to).slice(-MAX_INTERVALS);
    }
    return state;
  } catch { return emptyState(); }
}

/** @param {{fetcher?:(url:string,init:RequestInit)=>Promise<Response>,now?:()=>number,cacheDir?:string|null}} [options] */
export function createAttentionCollector({fetcher=fetch, now=Date.now, cacheDir=null} = {}) {
  let statePromise, inFlight, polling, persisted = !!cacheDir;
  const readState = () => statePromise ??= loadState(cacheDir);
  async function update() {
    if (inFlight) return inFlight;
    inFlight = (async()=>{
      const state = await readState();
      const at = now();
      if (Number.isFinite(state.lastAttempt) && state.lastAttempt<=at && at-state.lastAttempt<POLL_INTERVAL) return state;
      state.lastAttempt = at;
      const results = await Promise.allSettled(ATTENTION_FEEDS.map(async feed=>{
        const response = await fetcher(feed.url,{
          redirect:'manual',signal:AbortSignal.timeout(8000),
          headers:{Accept:'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8','User-Agent':'Finlens/1.77 (public CafeF RSS reader)'},
        });
        const xml = await rssBody(response);
        const receivedAt = now();
        return {...readAttentionRss(xml,feed,receivedAt),receivedAt};
      }));
      const observedAt = now();
      reconcileFeeds(results);
      const observations = ATTENTION_FEEDS.map((feed,index)=>{
        const result = results[index];
        const receivedAt = result.status==='fulfilled' ? result.value.receivedAt : observedAt;
        return {feed,result,receivedAt};
      }).sort((a,b)=>a.receivedAt-b.receivedAt);
      for (const {feed,result,receivedAt} of observations) {
        if (result.status==='fulfilled') mergeItems(state,feed.id,result.value.rows,receivedAt);
        mergeFeed(state,feed,result,receivedAt);
      }
      trim(state,observedAt);
      if (cacheDir) {
        try {
          await mkdir(cacheDir,{recursive:true});
          const tmp = join(cacheDir,ARCHIVE_FILE+'.'+process.pid+'.tmp');
          await writeFile(tmp,JSON.stringify(state),'utf8');
          await rename(tmp,join(cacheDir,ARCHIVE_FILE));
          persisted = true;
        } catch { persisted = false; }
      }
      return state;
    })();
    try {return await inFlight;} finally {inFlight = null;}
  }
  async function read(symbols = Object.keys(ISSUERS)) {
    const state = await update();
    const supportedSymbols = [...new Set(symbols)].filter(symbol=>issuerPhrases.has(symbol)).sort();
    return {
      schema:1, source:SOURCE, attribution:'Theo CafeF', termsUrl:TERMS,
      observedAt:Math.max(0,...ATTENTION_FEEDS.map(feed=>state.observations[feed.id]?.observedAt ?? 0))||null,
      persistence:persisted?'disk':'memory',
      supportedSymbols, exchanges:Object.fromEntries(supportedSymbols.map(symbol=>[symbol,ISSUERS[symbol][0]])),
      feeds:ATTENTION_FEEDS.map(({id,label,url})=>{
        const {tail:_tail,...data} = state.observations[id] ?? freshFeed();
        return {id,label,url,...data};
      }),
      items:itemsFor(state,symbols),
    };
  }
  function start() {
    if (polling) return;
    const run = {};
    polling = run;
    const tick = async()=>{
      const state = await update().catch(()=>null);
      if (polling!==run) return;
      const delay = Math.max(1_000,(state?.lastAttempt ?? now())+POLL_INTERVAL-now());
      run.timer = setTimeout(tick,delay);
      run.timer.unref();
    };
    void tick();
  }
  function stop() {
    if (polling?.timer) clearTimeout(polling.timer);
    polling = null;
  }
  return {read,start,stop};
}

let singleton;
const service = () => singleton ??= createAttentionCollector({cacheDir:process.env.ATTENTION_NEWS_CACHE_DIR || null});
export function startAttentionNews() {
  service().start();
  return ()=>service().stop();
}

export async function attentionNewsHandler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  const fail = (status,error)=>{res.statusCode=status;res.end(JSON.stringify({error}));};
  if (req.method!=='GET') {res.setHeader('Allow','GET');return fail(405,'Chỉ hỗ trợ GET.');}
  if (process.env.MARKET_API_KEY && req.headers['x-market-key']!==process.env.MARKET_API_KEY) return fail(401,'Cần access key trong Cài đặt.');
  const raw = new URL(req.url,'http://localhost').searchParams.get('symbols');
  if (raw!=null && raw.length>9000) return fail(400,'Danh sách mã quá dài.');
  const symbols = raw ? [...new Set(raw.trim().toUpperCase().split(/[,;\s]+/).filter(Boolean))] : undefined;
  if (symbols && (symbols.length>1000 || symbols.some(symbol=>!stockCode(symbol)))) return fail(400,'Danh sách mã không hợp lệ.');
  try {res.end(JSON.stringify(await service().read(symbols)));}
  catch {return fail(502,'Không đọc được bộ quan sát CafeF RSS.');}
}
