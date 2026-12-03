import {createHash} from 'node:crypto';
import {disclosureDocuments} from './disclosure-documents.mjs';

const INDEX_LIMIT = 1_000_000;
const PDF_LIMIT = 24_000_000;
const DAY = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const OFFICIAL_HOSTS = new Set(['novaland.com.vn','www.novaland.com.vn','kienlongbank.com','www.kienlongbank.com','hnx.vn','www.hnx.vn','owa.hnx.vn']);
const indexes = {
  NVL: [
    {id:'novaland-ir-current', label:'Novaland IR · Công bố thông tin', url:'https://www.novaland.com.vn/Default.aspx?zoneid=110', issuer:'NVL'},
    {id:'novaland-ir-p2', label:'Novaland IR · Công bố thông tin trang 2', url:'https://www.novaland.com.vn/Default.aspx?zoneid=110&pagenumber=2', issuer:'NVL'},
    {id:'novaland-ir-bonds', label:'Novaland IR · Trái phiếu niêm yết', url:'https://www.novaland.com.vn/trai-phieu-niem-yet-3', issuer:'NVL'},
  ],
  BNA: [
    {id:'hnx-listed', label:'HNX · Công bố chứng khoán niêm yết', url:'https://www.hnx.vn/co-phieu-etfs/chung-khoan-ny-thong-tin.html', issuer:'BNA'},
  ],
  KLB: [
    {id:'kienlongbank-ir-klb125016', label:'KienlongBank · Niêm yết KLB125016', access:'link-only', url:'https://kienlongbank.com/kienlongbank-nhan-duoc-quyet-dinh-cua-so-giao-dich-chung-khoan-ha-noi-ve-viec-chap-thuan-niem-yet-trai-phieu-ngan-hang-tmcp-kien-long-ma-klb125016', issuer:'KLB'},
  ],
};
const cache = new Map(), pending = new Map();

function officialUrl(value, base) {
  try {
    const url = new URL(value, base);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || !OFFICIAL_HOSTS.has(url.hostname)) return null;
    url.hash = '';
    return url;
  } catch { return null; }
}

function plain(value) {
  const entities = {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '};
  return value.replace(/<[^>]*>/g,' ').replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] !== '#') return entities[entity.toLowerCase()] ?? match;
    const code = entity[1]?.toLowerCase() === 'x' ? Number.parseInt(entity.slice(2),16) : Number(entity.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  }).replace(/\s+/g,' ').trim();
}

function normalized(value) {
  return value.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
}

function parseDay(value) {
  const match = DAY.exec(value);
  if (!match) return null;
  const day = `${match[3]}-${match[2]}-${match[1]}`;
  const stamp = Date.parse(day);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === day ? day : null;
}

function* links(html, index, dedup) {
  for (const anchor of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = /\bhref\s*=\s*(["'])([\s\S]*?)\1/i.exec(anchor[1]);
    const title = /\btitle\s*=\s*(["'])([\s\S]*?)\1/i.exec(anchor[1]);
    if (!href) continue;
    const url = officialUrl(plain(href[2]), index.url);
    const label = plain(title?.[2] ?? anchor[2]);
    if (!url || !/\.pdf$/i.test(url.pathname) || !label || dedup.has(url.href)) continue;
    yield {url:url.href,title:label.slice(0,400)};
  }
}

/** A first-party index can identify a document to read, without establishing an event. */
export function readDisclosureIndex(html, index) {
  if (typeof html !== 'string' || !officialUrl(index.url)) return [];
  const found = new Map();
  if (index.issuer === 'NVL') {
    for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const dayCell = /<td\b[^>]*>\s*(\d{2}\/\d{2}\/\d{4})\s*<\/td>/i.exec(row[1]);
      const listedDate = dayCell && parseDay(dayCell[1]);
      if (!listedDate) continue;
      for (const item of links(row[1],index,found)) {
        const title = normalized(item.title);
        if (!/\b(trai phieu|tinh trang chung khoan|dien canh bao)\b/.test(title)) continue;
        found.set(item.url,{...item,listedDate});
      }
    }
  } else {
    for (const item of links(html,index,found)) {
      if (index.issuer !== 'BNA' || /\bBNA\b/i.test(`${item.title} ${item.url}`.replaceAll('_',' '))) found.set(item.url,{...item,listedDate:null});
    }
  }
  return [...found.values()].slice(0,16);
}

async function requestOfficial(href, fetcher, accept) {
  let url = officialUrl(href);
  const signal = AbortSignal.timeout(9_000);
  for (let redirect = 0; url && redirect < 3; redirect++) {
    const response = await fetcher(url.href,{redirect:'manual',signal,headers:{accept}});
    if (response.status >= 300 && response.status < 400) {
      const target = response.headers.get('location');
      await response.body?.cancel();
      url = target ? officialUrl(target,url) : null;
      continue;
    }
    // A partial response by a CDN/proxy does not establish a complete PDF.
    if (response.status === 200) return response;
    await response.body?.cancel();
    throw Error(`HTTP ${response.status}`);
  }
  throw Error('Địa chỉ chuyển hướng nằm ngoài nguồn theo dõi.');
}

async function boundedChunks(response, maxBytes, handle) {
  if (!response.body || Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel();
    throw Error('Tệp rỗng hoặc vượt giới hạn tải.');
  }
  let length = 0;
  const reader = response.body.getReader();
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) throw Error('Tệp vượt giới hạn tải.');
      handle(value);
    }
    if (!length) throw Error('Tệp rỗng.');
  } catch (error) {
    try { await reader.cancel(); } catch { /* The upstream may already be closed. */ }
    throw error;
  } finally {
    reader.releaseLock();
  }
}

async function checkIndex(index, fetcher) {
  if (index.access === 'link-only') return {id:index.id,label:index.label,url:index.url,status:'link-only',discovered:[]};
  try {
    const response = await requestOfficial(index.url,fetcher,'text/html');
    const decoder = new TextDecoder();
    let html = '';
    await boundedChunks(response, INDEX_LIMIT, value => { html += decoder.decode(value,{stream:true}); });
    html += decoder.decode();
    const discovered = readDisclosureIndex(html,index);
    return {id:index.id,label:index.label,url:index.url,status:discovered.length?'index-read':'index-unparsed',discovered};
  } catch (error) {
    return {id:index.id,label:index.label,url:index.url,status:'unavailable',detail:error.message,discovered:[]};
  }
}

async function checkDocument(record, fetcher) {
  const {sha256,...document} = record;
  try {
    const response = await requestOfficial(document.officialUrl,fetcher,'application/pdf');
    const hash = createHash('sha256');
    let prefix = Buffer.alloc(0);
    await boundedChunks(response,PDF_LIMIT, value => {
      if (prefix.length < 5) prefix = Buffer.concat([prefix,Buffer.from(value.subarray(0,5-prefix.length))]);
      hash.update(value);
    });
    if (prefix.toString() !== '%PDF-') throw Error('Nguồn không trả về PDF.');
    const digest = hash.digest('hex');
    if (!sha256) return {...document, fileStatus:'reachable'};
    if (digest !== sha256) return {...document, verified:false, fileStatus:'changed'};
    return {...document, fileStatus:'matched'};
  } catch (error) {
    return {...document, fileStatus:'archived', fileDetail:error.message};
  }
}

export async function collectCorporateDisclosures(symbol, fetcher = fetch, now = Date.now()) {
  const indexTasks = (indexes[symbol] ?? []).map(index => checkIndex(index,fetcher));
  const documentTasks = disclosureDocuments.filter(record => record.issuer === symbol).map(record => checkDocument(record,fetcher));
  const [reports,documents] = await Promise.all([Promise.all(indexTasks),Promise.all(documentTasks)]);
  const reviewedUrls = new Set(documents.map(doc => officialUrl(doc.officialUrl)?.href));
  const discovered = new Map();
  for (const report of reports) {
    for (const item of report.discovered) if (!reviewedUrls.has(item.url)) discovered.set(item.url,item);
  }
  const sources = reports.map(({discovered,...source}) => ({...source,documentsFound:discovered.length}));
  return {
    symbol, scope:'targeted-official', checkedAt:now,
    status: !reports.length && !documents.length ? 'unsupported' : documents.some(doc => doc.verified) ? 'has-reviewed' : 'no-reviewed',
    documents, sources, discovered:[...discovered.values()].slice(0,20),
  };
}

async function load(symbol) {
  const now = Date.now();
  const existing = cache.get(symbol);
  if (existing && now < existing.expiresAt) return existing.result;
  if (pending.has(symbol)) return pending.get(symbol);
  const request = collectCorporateDisclosures(symbol).then(result => {
    if (result.status !== 'unsupported') {
      const healthy = result.sources.every(source => ['index-read','link-only'].includes(source.status)) && result.documents.every(doc => ['matched','reachable'].includes(doc.fileStatus));
      cache.set(symbol,{result,expiresAt:Date.now() + (healthy ? 3_600_000 : 180_000)});
    }
    return result;
  });
  pending.set(symbol,request);
  try { return await request; } finally { pending.delete(symbol); }
}

export async function corporateDisclosuresHandler(req,res) {
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','private, no-store');
  const fail = (status,error) => { res.statusCode = status; res.end(JSON.stringify({error})); };
  if (req.method !== 'GET') return fail(405,'Chỉ hỗ trợ GET.');
  if (process.env.MARKET_API_KEY && req.headers['x-market-key'] !== process.env.MARKET_API_KEY) return fail(401,'Cần access key trong Cài đặt.');
  const symbol = new URL(req.url,'http://localhost').searchParams.get('symbol')?.trim().toUpperCase() ?? '';
  if (!/^[A-Z][A-Z0-9]{1,7}$/.test(symbol)) return fail(400,'Mã không hợp lệ.');
  try { res.end(JSON.stringify(await load(symbol))); }
  catch { fail(502,'Chưa đọc được nguồn công bố.'); }
}
