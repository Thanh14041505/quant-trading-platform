import {CLOSE_HOUR_ICT} from '../src/session-clock.mjs';
import {createInstitutionalRateGate,InstitutionalRateLimitError} from './institutional-rate.mjs';

const sources = {f:'VNDirect',p:'CafeF',check:'CafeF đối chiếu'};
const CRT_SOURCE = 'CRQuant';
const CRT_PROPRIETARY = 'https://crtrading.io.vn/api/institutional-flow';
const DEFAULT_SESSIONS = 60;
const MAX_SESSIONS = 250;
const MAX_PAGES = 12;
const MAX_CHECK_PAGES = 5;
const CHECK_PAGE_SIZE = 30;
const MAX_CACHE_ITEMS = 1_000;
const DAY_MS = 86_400_000;
const VIETNAM_OFFSET = 7 * 3_600_000;
const VALID_SYMBOL = /^[A-Z][A-Z0-9]{1,7}$/;
/**
 * @typedef {'f'|'p'} Actor
 * @typedef {'VNDirect'|'CafeF'|'CRQuant'|'CafeF + CRQuant'} ActorSource
 * @typedef {'complete'|'partial'|'unavailable'} CoverageStatus
 * @typedef {{source:ActorSource,status:CoverageStatus,requested:number,rows:number,from:string|null,to:string|null,
 *  fetchedAt:number|null,pages:number,reportedTotal:number|null,exhausted:boolean}} ActorCoverage
 * @typedef {{source:ActorSource,fetchedAt:number,publishedAt:null}} Observation
 * @typedef {{symbol:string,date:string,f:number|null,p:number|null,v:null,fSource?:Observation,pSource?:Observation}} InstitutionalRow
 * @typedef {{through?:string,sessions?:number}} LoadOptions
 * @typedef {{fetcher?:(url:URL,init:RequestInit)=>Promise<Response>,clock?:()=>number,
 *  proprietaryProvider?:'CafeF'|'CRQuant',crtGate?:ReturnType<typeof createInstitutionalRateGate>}} LoaderDependencies
 */
/** @type {readonly Actor[]} */
const SIDES = ['f','p'];
const CAFEF_PROPRIETARY = 'https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/GDTuDoanh.ashx';
const CAFEF_FOREIGN = 'https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/GDKhoiNgoai.ashx';
const VNDIRECT_FOREIGN = 'https://api-finfo.vndirect.com.vn/v4/foreigns';
const INCONSISTENT = Symbol('inconsistent-value');
const isoDate = time => new Date(time).toISOString().slice(0,10);
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;
function integerVnd(value, allowRoundoff) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = allowRoundoff ? Math.round(value) : value;
  return Number.isSafeInteger(rounded) && Math.abs(value-rounded) <= .01 ? rounded : null;
}

function isIsoDate(date) {
  return typeof date === 'string' && /^(?:19|20)\d\d-\d{2}-\d{2}$/.test(date)
    && Number.isFinite(Date.parse(date)) && isoDate(Date.parse(date)) === date;
}
function rowDate(value) {
  const match = typeof value === 'string' && /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const date = [match[3],match[2],match[1]].join('-');
  return isIsoDate(date) ? date : null;
}
function sourceQueryDate(date) {
  const [year,month,day] = date.split('-');
  return [month,day,year].join('/');
}

/** Without an exchange calendar, this is an upper date bound, not proof a session traded. */
export function latestClosedInstitutionalDay(now) {
  const local = now + VIETNAM_OFFSET;
  return isoDate(new Date(local).getUTCHours() < CLOSE_HOUR_ICT ? local - DAY_MS : local);
}

function sideValue(row, side) {
  const foreign = side === 'f';
  const rawBuy = foreign ? row.buyVal : row.GtMua, rawSell = foreign ? row.sellVal : row.GtBan;
  const buy = integerVnd(rawBuy,foreign), sell = integerVnd(rawSell,foreign);
  if (rawBuy<0 || rawSell<0 || ![buy,sell].every(nonnegative)) return null;
  const volumes = foreign ? [row.buyVol,row.sellVol] : side === 'check' ? [row.KLMua,row.KLBan]
    : [row.KLcpMua,row.KlcpBan ?? row.KLcpBan];
  // An explicitly reported no-trade zero is evidence; traded shares and zero gross value conflict.
  if ([buy,sell].some((value,i)=>nonnegative(volumes[i]) && (value === 0) !== (volumes[i] === 0))) return INCONSISTENT;
  const net = buy - sell;
  const reportedNet = foreign ? row.netVal : side === 'check' ? row.GTDGRong : null;
  if (reportedNet != null) {
    const observed = integerVnd(reportedNet,foreign);
    if (observed == null) return null;
    if (observed !== net) return INCONSISTENT;
  }
  const grossZero = buy === 0 && sell === 0;
  if (side === 'check' && grossZero && !volumes.every(value=>value === 0)) return null;
  return {net,grossZero};
}

function readPage(payload, symbol, side, from, through, page) {
  const foreign = side === 'f';
  const property = payload?.Data;
  const list = foreign ? payload?.data : side === 'check' ? property?.Data : property?.Data?.ListDataTudoanh;
  if (!Array.isArray(list) || (!foreign && payload?.Success !== true)) {
    throw Error(sources[side]+' trả sai cấu trúc dữ liệu.');
  }
  if (foreign && page != null && Number(payload.currentPage) !== page) {
    throw Error('VNDirect trả sai trang dữ liệu.');
  }
  const declaredTotal = foreign ? payload.totalElements : property.TotalCount;
  const rows = new Map(), conflicts = new Set(), contradictions = new Set();
  let rejected = 0;
  for (const row of list) {
    const date = foreign ? row?.tradingDate : rowDate(side === 'check' ? row?.Ngay : row?.Date);
    const code = foreign ? row?.code : row?.Symbol;
    const value = code === symbol ? sideValue(row,side) : null;
    if (!isIsoDate(date) || (from && date < from) || (through && date > through) || value == null) {
      rejected++;
      continue;
    }
    if (value === INCONSISTENT) {
      rejected++;
      contradictions.add(date);
      rows.delete(date);
      continue;
    }
    if (conflicts.has(date) || contradictions.has(date)) continue;
    const previous = rows.get(date);
    if (previous && (previous.net !== value.net || previous.grossZero !== value.grossZero)) {
      conflicts.add(date);
      rows.delete(date);
      continue;
    }
    rows.set(date,value);
  }
  return {rows,conflicts,contradictions,rejected,received:list.length,total:nonnegative(declaredTotal)?declaredTotal:null};
}

/** The stand-alone parser validates dates and VND values without any clock assumption. */
export function readRows(payload, symbol, side) {
  const page = readPage(payload,symbol,side);
  if (page.conflicts.size) throw Error('Số liệu trùng phiên khác giá trị.');
  if (page.received && !page.rows.size) throw Error('Thiếu dòng đúng mã hoặc sai đơn vị/ngày.');
  return new Map([...page.rows].map(([date,value])=>[date,value.net]));
}

/** @returns {ActorCoverage} */
function coverage({source,status,requested,dates=[],fetchedAt=null,pages=0,reportedTotal=null,exhausted=false}) {
  return {
    source,status,requested,rows:dates.length,from:dates[0]??null,to:dates.at(-1)??null,
    fetchedAt,pages,reportedTotal,exhausted,
  };
}

/** Validate the provider's gross and net money and shares as one observation. */
function readCrtHistory(payload,symbol,limit) {
  if (payload?.code !== symbol || !Array.isArray(payload.days) || payload.days.length > limit) {
    throw Error('CRQuant trả sai mã, cấu trúc hoặc giới hạn dòng.');
  }
  const rows=new Map(), invalid=new Set();
  let undated=0;
  for (const row of payload.days) {
    const day=row?.date;
    if (!isIsoDate(day)) {undated++;continue;}
    if (invalid.has(day)) continue;
    const {buyValue,sellValue,netValue,buyVol,sellVol,netVol}=row;
    const fields=[buyValue,sellValue,buyVol,sellVol,netValue,netVol];
    const consistent=fields.slice(0,4).every(nonnegative)&&Number.isSafeInteger(netValue)&&Number.isSafeInteger(netVol)
      && buyValue-sellValue===netValue && buyVol-sellVol===netVol
      && (buyValue===0)===(buyVol===0) && (sellValue===0)===(sellVol===0);
    const known=rows.get(day);
    if (!consistent || known && fields.some((value,i)=>value!==known[i])) {
      invalid.add(day);rows.delete(day);continue;
    }
    rows.set(day,fields);
  }
  return {rows,invalid,undated,received:payload.days.length};
}

function crtWindow(raw,through,requested,limit) {
  const dates=[...raw.rows.keys()].filter(day=>day<=through).sort().slice(-requested);
  const invalidDays=[...raw.invalid].filter(day=>day<=through).sort();
  const problems=invalidDays.length+raw.undated;
  const status=!dates.length?'unavailable':dates.length<requested||problems?'partial':'complete';
  return {
    rows:new Map(dates.map(day=>[day,raw.rows.get(day)[4]])),invalidDays,
    grossZero:new Set(dates.filter(day=>raw.rows.get(day)[0]===0&&raw.rows.get(day)[1]===0)),
    error:problems?`${problems} dòng CRQuant bị loại vì ngày hoặc số mua/bán mâu thuẫn.`:null,
    coverage:coverage({source:CRT_SOURCE,status,requested,dates,fetchedAt:raw.fetchedAt,pages:1,
      reportedTotal:raw.received,exhausted:raw.received<limit}),
  };
}

function combineProprietary(cafe,crt,requested) {
  const invalid=new Set([...cafe.invalidDays,...crt.invalidDays]);
  const rows=new Map(), observations=new Map(), disagreements=[], agreedDays=[];
  for(const day of new Set([...cafe.rows.keys(),...crt.rows.keys()])){
    const old=cafe.rows.get(day), extra=crt.rows.get(day);
    if(old!==undefined && extra!==undefined && old!==extra){
      disagreements.push(day);invalid.add(day);continue;
    }
    if(old!==undefined && extra!==undefined)agreedDays.push(day);
    if(old===undefined && crt.grossZero.has(day))continue;
    const record=old===undefined ? crt : cafe;
    rows.set(day,old??extra);invalid.delete(day);
    observations.set(day,{source:record.coverage.source,fetchedAt:record.coverage.fetchedAt,publishedAt:null});
  }
  const dates=[...rows.keys()].sort().slice(-requested);
  const crtAdded=dates.filter(day=>observations.get(day).source===CRT_SOURCE).length;
  const source=crtAdded===0?'CafeF':crtAdded===dates.length?CRT_SOURCE:'CafeF + CRQuant';
  const error=[cafe.error,crt.error,disagreements.length?`${disagreements.length} phiên tự doanh hai nguồn lệch giá trị, đã để trống: ${disagreements.sort().join(', ')}.`:null].filter(Boolean).join(' ')||null;
  const fetchedAt=Math.max(cafe.coverage.fetchedAt??0,crt.coverage.fetchedAt??0)||null;
  return {rows:new Map(dates.map(day=>[day,rows.get(day)])),observations,error,invalidDays:[...invalid].sort(),
    coverage:{...coverage({source,status:!dates.length?'unavailable':dates.length<requested||error?'partial':'complete',requested,dates,fetchedAt,
      pages:cafe.coverage.pages+crt.coverage.pages,exhausted:cafe.coverage.exhausted&&crt.coverage.exhausted}),
      crtCheckedAt:crt.coverage.fetchedAt,crtAdded,disputedDays:disagreements,agreedDays},
  };
}

async function requestPage(fetcher, symbol, side, from, through, pageSize, page, signal) {
  const foreign = side === 'f';
  const url = new URL(foreign ? VNDIRECT_FOREIGN : side === 'check' ? CAFEF_FOREIGN : CAFEF_PROPRIETARY);
  url.search = new URLSearchParams(foreign ? {
    q:'code:'+symbol+'~tradingDate:gte:'+from+'~tradingDate:lte:'+through,sort:'tradingDate:desc',
    page:String(page),size:String(pageSize),
  } : {
    Symbol:symbol,StartDate:sourceQueryDate(from),EndDate:sourceQueryDate(through),
    PageIndex:String(page),PageSize:String(pageSize),
  });
  const res = await fetcher(url,{signal,headers:{Accept:'application/json'}});
  if (!res.ok) throw Error(sources[side]+' HTTP '+res.status);
  return readPage(await res.json(),symbol,side,from,through,page);
}

/** CafeF can contradict an empty VNDirect report. Its values are never returned as foreign flow. */
async function verifyForeignZeros(fetcher,symbol,dates,signal) {
  const candidates = new Set(dates), verified = new Map();
  let error = null;
  if (!dates.length) return {verified,error};
  for (let page = 1; page <= MAX_CHECK_PAGES; page++) {
    let result;
    try {
      result = await requestPage(fetcher,symbol,'check',dates[0],dates.at(-1),CHECK_PAGE_SIZE,page,signal);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
      break;
    }
    for (const [date,observation] of result.rows) {
      if (!candidates.has(date)) continue;
      const previous = verified.get(date);
      verified.set(date,previous !== undefined && previous !== observation.grossZero ? null : observation.grossZero);
    }
    for (const date of [...result.conflicts,...result.contradictions]) if (candidates.has(date)) verified.set(date,null);
    if (verified.size === dates.length || result.received < CHECK_PAGE_SIZE
      || (result.total != null && page * CHECK_PAGE_SIZE >= result.total)) break;
  }
  return {verified,error};
}

async function fetchSide(fetcher, clock, symbol, side, from, through, requested) {
  const source = sources[side], pageSize = requested;
  const signal = AbortSignal.timeout(12_000);
  const rows = new Map(), conflicts = new Set(), contradictions = new Set();
  let reportedTotal = null, pages = 0, received = 0, rejected = 0, repeated = 0, exhausted = false, error = null;
  for (let page = 1; page <= MAX_PAGES && rows.size < requested && !exhausted; page++) {
    let material;
    try {
      material = await requestPage(fetcher,symbol,side,from,through,pageSize,page,signal);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
      break;
    }
    pages++;
    received += material.received;
    rejected += material.rejected;
    if (reportedTotal == null) reportedTotal = material.total;
    else if (material.total != null && material.total !== reportedTotal) {
      error = 'Tổng dòng '+source+' thay đổi trong khi phân trang.';
    }
    let fresh = 0;
    for (const date of material.conflicts) conflicts.add(date);
    for (const date of material.contradictions) contradictions.add(date);
    for (const [date,value] of material.rows) {
      if (rows.has(date)) {
        repeated++;
        const previous = rows.get(date);
        if (previous.net !== value.net || previous.grossZero !== value.grossZero) conflicts.add(date);
      } else if (!conflicts.has(date) && !contradictions.has(date)) {
        fresh++;
      }
      if (!conflicts.has(date) && !contradictions.has(date)) rows.set(date,value);
    }
    for (const date of conflicts) rows.delete(date);
    for (const date of contradictions) rows.delete(date);
    exhausted = material.received === 0 || (reportedTotal != null && received >= reportedTotal)
      || (reportedTotal == null && material.received < pageSize);
    if (material.received === 0 && reportedTotal != null && received < reportedTotal) {
      error ??= source+' kết thúc trang trước tổng dòng đã báo.';
    }
    if (page > 1 && repeated && !fresh && material.received > 0) {
      error ??= 'Trang '+source+' lặp lại hoặc không có thêm phiên hợp lệ.';
      exhausted = false;
      break;
    }
  }
  if (!exhausted && rows.size < requested && !error) error = 'Đã đạt giới hạn phân trang '+source+'.';
  if (rejected || conflicts.size || repeated) {
    error = [error,rejected ? String(rejected)+' dòng bị loại vì ngày, mã hoặc giá trị không hợp lệ.' : null,
      conflicts.size ? String(conflicts.size)+' phiên có số liệu mâu thuẫn.' : null,
      repeated ? String(repeated)+' dòng trùng giữa các trang.' : null].filter(Boolean).join(' ');
  }
  let dates = [...rows.keys()].sort().slice(-requested);
  if (side === 'f') {
    const emptyReports = dates.filter(date=>rows.get(date).grossZero);
    const check = await verifyForeignZeros(fetcher,symbol,emptyReports,signal);
    const inconsistent = emptyReports.filter(date=>check.verified.get(date) === false);
    const unverified = emptyReports.filter(date=>check.verified.get(date) == null);
    for (const date of inconsistent) contradictions.add(date);
    const withheld = new Set([...inconsistent,...unverified]);
    dates = dates.filter(date=>!withheld.has(date));
    if (withheld.size) {
      error = [error,inconsistent.length?String(inconsistent.length)+' phiên VNDirect báo toàn 0 nhưng CafeF có giao dịch.':null,
        unverified.length?String(unverified.length)+' phiên báo toàn 0 chưa đối chiếu được.':null,check.error].filter(Boolean).join(' ');
    }
  }
  const fetchedAt = pages ? clock() : null;
  const status = !dates.length ? 'unavailable' : error || dates.length < requested ? 'partial' : 'complete';
  return {
    rows:new Map(dates.map(date=>[date,rows.get(date).net])),error,
    invalidDays:[...new Set([...conflicts,...contradictions])].sort(),
    coverage:coverage({source,status,requested,dates,fetchedAt,pages,reportedTotal,exhausted}),
  };
}

/** @param {LoaderDependencies} [dependencies] */
export function createInstitutionalLoader({fetcher=fetch,clock=Date.now,proprietaryProvider=CRT_SOURCE,crtGate=createInstitutionalRateGate()}={}) {
  const cache = new Map(), pending = new Map(), crtCache=new Map(), crtPending=new Map();
  async function crtHistory(symbol,limit) {
    const cached=crtCache.get(symbol);
    if(cached?.limit>=limit && clock()-cached.data.fetchedAt < (cached.data.received ? 15 : 5)*60_000) return cached.data;
    const key=[symbol,limit].join(':');
    if (crtPending.has(key)) return crtPending.get(key);
    const url=new URL(CRT_PROPRIETARY);
    url.search=new URLSearchParams({code:symbol,sessions:String(limit)});
    const task=crtGate(signal=>fetcher(url,{signal,headers:{Accept:'application/json'}}),{consume:async response=>{
      if (!response.ok) throw Error(`CRQuant HTTP ${response.status}`);
      return {...readCrtHistory(await response.json(),symbol,limit),fetchedAt:clock()};
    }}).then(data=>{
      const previous=crtCache.get(symbol);
      if(!previous||previous.limit<=limit||clock()-previous.data.fetchedAt>=15*60_000){
        crtCache.delete(symbol);
        if(crtCache.size>=MAX_CACHE_ITEMS)crtCache.delete(crtCache.keys().next().value);
        crtCache.set(symbol,{limit,data});
      }
      return data;
    });
    crtPending.set(key,task);
    try { return await task; } finally { crtPending.delete(key); }
  }
  async function proprietaryAt(symbol,from,through,sessions,cutoff) {
    const historicalSessions=Math.ceil((Date.parse(cutoff)-Date.parse(through))/DAY_MS*5/7);
    const needed=sessions+historicalSessions;
    const limit=[DEFAULT_SESSIONS,120,MAX_SESSIONS].find(cap=>cap>=needed)??MAX_SESSIONS;
    const cafeRequest=sideAt(symbol,'p',from,through,sessions,cutoff,true);
    try {
      const data=await crtHistory(symbol,limit);
      return combineProprietary(await cafeRequest,crtWindow(data,through,sessions,limit),sessions);
    } catch (cause) {
      const cafe=await cafeRequest;
      if (cause instanceof InstitutionalRateLimitError) {
        return {...cafe,retryAt:cause.retryAt,coverage:{...cafe.coverage,crtCheckedAt:null},
          error:[cafe.error,'CRQuant đang giới hạn lượt tải. Dữ liệu CafeF đã có thể xem.'].filter(Boolean).join(' ')};
      }
      const notice=cause instanceof Error?cause.message:String(cause);
      return {...cafe,coverage:{...cafe.coverage,crtCheckedAt:null},
        error:[cafe.error,notice,'Tự doanh đang hiển thị phần CafeF đã kiểm tra.'].filter(Boolean).join(' ')};
    }
  }
  async function sideAt(symbol,side,from,through,sessions,cutoff,useLegacy=false) {
    const useCrt = side==='p' && !useLegacy && proprietaryProvider===CRT_SOURCE;
    const key = [symbol,useCrt?CRT_SOURCE:sources[side],through,sessions,cutoff].join(':');
    const saved = cache.get(key);
    const cacheMinutes = saved?.error ? 3 : saved?.rows.size ? 15 : 5;
    if (saved && clock() - saved.coverage.fetchedAt < cacheMinutes * 60_000) return saved;
    if (pending.has(key)) return pending.get(key);
    const origin = useCrt?proprietaryAt(symbol,from,through,sessions,cutoff):fetchSide(fetcher,clock,symbol,side,from,through,sessions);
    const task = origin.then(out=>{
      if (!out.retryAt && out.coverage.fetchedAt != null && (!out.error || out.rows.size || out.invalidDays.length)) {
        cache.delete(key);
        if (cache.size >= MAX_CACHE_ITEMS) cache.delete(cache.keys().next().value);
        cache.set(key,out);
      }
      return out;
    });
    pending.set(key,task);
    try { return await task; } finally { pending.delete(key); }
  }
  /**
   * @param {string} symbol
   * @param {LoadOptions} [options]
   */
  return async function load(symbol,{through:requestThrough,sessions=DEFAULT_SESSIONS}={}) {
    const cutoff = latestClosedInstitutionalDay(clock());
    const through = requestThrough && requestThrough < cutoff ? requestThrough : cutoff;
    const from = isoDate(Date.parse(through)-365*DAY_MS);
    const values = await Promise.all(SIDES.map(side=>sideAt(symbol,side,from,through,sessions,cutoff)));
    /** @type {Map<string,InstitutionalRow>} */
    const dates = new Map();
    /** @type {Partial<Record<Actor,string>>} */
    const errors = {};
    /** @type {Partial<Record<Actor,string[]>>} */
    const invalidDays = {};
    const quality = {f:values[0].coverage,p:values[1].coverage};
    for (const [i,side] of SIDES.entries()) {
      const material = values[i], fetchedAt = material.coverage.fetchedAt;
      if (material.error) errors[side] = material.error;
      if (material.invalidDays.length) invalidDays[side] = material.invalidDays;
      if (fetchedAt == null) continue;
      const observed = {source:material.coverage.source,fetchedAt,publishedAt:null};
      for (const [date,net] of material.rows) {
        const row = dates.get(date) ?? {symbol,date,f:null,p:null,v:null};
        row[side] = net;
        row[side+'Source'] = material.observations?.get(date)??observed;
        dates.set(date,row);
      }
    }
    const fetchedAt = Math.max(...values.map(value=>value.coverage.fetchedAt??0)) || null;
    const newerHistory=quality.p.from;
    const retryAt=values[1].retryAt;
    return {symbol,source:[quality.f.source,quality.p.source].join(' · '),unit:'VND',fetchedAt,checkedAt:clock(),through,
      windowFrom:newerHistory && newerHistory<from?newerHistory:from,requested:sessions,...(retryAt?{retryAt}:{}),
      errors,coverage:quality,invalidDays,rows:[...dates.values()].sort((a,b)=>a.date.localeCompare(b.date))};
  };
}

const load = createInstitutionalLoader();
export async function institutionalHandler(req,res) {
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  const fail=(status,error)=>{res.statusCode=status;res.end(JSON.stringify({error}));};
  if(req.method!=='GET') return fail(405,'Chỉ hỗ trợ GET.');
  if(process.env.MARKET_API_KEY && req.headers['x-market-key']!==process.env.MARKET_API_KEY) return fail(401,'Cần access key trong Cài đặt.');
  const query=new URL(req.url,'http://localhost').searchParams;
  const symbol=query.get('symbol')?.trim().toUpperCase();
  if(!VALID_SYMBOL.test(symbol||'')) return fail(400,'Mã không hợp lệ.');
  const through=query.get('through') ?? undefined;
  if(through!=null&&!isIsoDate(through)) return fail(400,'Ngày cuối phải theo dạng YYYY-MM-DD.');
  const rawSessions=query.get('sessions');
  const sessions=rawSessions==null?DEFAULT_SESSIONS:Number(rawSessions);
  if((rawSessions!=null&&!/^\d{1,3}$/.test(rawSessions))||!Number.isInteger(sessions)||sessions<1||sessions>MAX_SESSIONS) {
    return fail(400,'Cửa sổ phải từ 1 đến 250 phiên.');
  }
  try {
    const result=await load(symbol,{through,sessions});
    if(result.retryAt){
      res.setHeader('Retry-After',String(Math.max(1,Math.ceil((result.retryAt-Date.now())/1_000))));
      if(!result.rows.length)res.statusCode=429;
      return res.end(JSON.stringify(result));
    }
    if (!result.rows.length&&SIDES.every(side=>result.errors[side]&&result.coverage[side].pages===0)) {
      res.statusCode=502;
      return res.end(JSON.stringify({...result,error:Object.values(result.errors).join(' · ')}));
    }
    res.end(JSON.stringify(result));
  } catch(error) { fail(502,error instanceof Error ? error.message : String(error)); }
}
