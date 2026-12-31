import {hasRequestedHistory,readHoldPriceHistory} from './prices.mjs';
export {hasRequestedHistory} from './prices.mjs';
import {isIsoDay,METRICS,today} from './catalog.mjs';
import {cleanHistory,readValuationHistory} from './history.mjs';
import {readRecord,writeRecord} from './storage.mjs';
/**
 * @param {Record<string,string>} input
 * @param {{signal?: AbortSignal, apiKey?: string, persist?: boolean, retryRateLimit?: boolean}} [options]
 */
export async function resource(input,{signal,apiKey='',persist=true,retryRateLimit=false}={}){
 signal?.throwIfAborted();const q=new URLSearchParams(Object.entries(input).sort(([a],[b])=>a.localeCompare(b))),key=(input.action==='fundamentals'&&['quarter','longquarter'].includes(input.group)?'raw:fiscal2:':'raw:')+q;
 const hit=persist?await readRecord(key):null;if(hit?.schema===1&&hit.expiresAt>Date.now()&&hit.fetchedAt<=Date.now())return {...hit,clientCached:true};
 for(let attempt=0;;attempt++){
  signal?.throwIfAborted();
  const res=await fetch('/api/finfo?'+q,{headers:apiKey?{'x-market-key':apiKey}:{},signal:signal?AbortSignal.any([signal,AbortSignal.timeout(24000)]):AbortSignal.timeout(24000)});
  const data=await res.json().catch(()=>null);
  if(!res.ok||data?.unavailable){
   const retryAfter=data?.retryAfter??res.headers.get('retry-after');
   if(res.status===429&&retryRateLimit&&attempt<2){
    const {rateLimitWait,waitRateLimit}=await import('./rate-limit.mjs');
    const delay=rateLimitWait(retryAfter);if(delay!==null){await waitRateLimit(delay,signal);continue;}
   }
   throw Object.assign(Error(data?.error||`Finfo HTTP ${res.status}`),{status:res.status,retryAfter});
  }
  if(data?.schema!==1||!Array.isArray(data.data))throw Error('Schema API không hợp lệ.');
  if(persist)await writeRecord(key,data);
  return data;
 }
}
export async function pages(input,options={},maxPages=3,until){
 const out=[],responses=[];let truncated=false;for(let page=1;page<=maxPages;page++){
  const data=await resource({...input,page:String(page)},options);out.push(...data.data);responses.push(data);if(until?.(out)||data.complete)return {rows:out,responses,truncated:false};truncated=page===maxPages;
 }return {rows:out,responses,truncated};
}
const latest=(rows,code,ratio)=>{const sorted=rows.filter(r=>r.code===code&&(!ratio||r.ratioCode===ratio)).sort((a,b)=>(b.reportDate||b.date||'').localeCompare(a.reportDate||a.date||'')),first=sorted[0];if(!first)return null;if(ratio&&new Set(sorted.filter(r=>r.reportDate===first.reportDate).map(r=>r.value)).size>1)return null;return first;};
export const evidence=(responses,symbol)=>responses.map(r=>({source:r.source,sourceUrl:r.sourceUrl,fetchedAt:r.fetchedAt,cached:r.cached||r.clientCached||false,currentPage:r.currentPage,totalElements:r.totalElements,totalPages:r.totalPages,rejected:r.rejected,scopeSubset:true,usedRows:r.data.filter(x=>x.code===symbol)}));
const ratioFields=['pe','pb','eps','bvps','roe','roa'];
import {publicationOf} from './publication.mjs';
const returnFields=['roe','roa'];
export function ratioRead(result,symbol,metric){
 const [ratioCode,,unit]=METRICS[metric];
 const rows=result.rows.filter(r=>r.code===symbol&&r.ratioCode===ratioCode&&isIsoDay(r.reportDate)&&Number.isFinite(r.value));
 const date=rows.reduce((most,r)=>r.reportDate>most?r.reportDate:most,'');
 const recent=rows.filter(r=>r.reportDate===date);
 const state=new Set(recent.map(r=>r.value)).size>1?'conflict':recent.length?'found':result.error?'error':result.truncated?'incomplete':'missing';
 const item=state==='found'?{value:recent[0].value,date,ratioCode,unit,raw:recent[0],source:'VNDirect Finfo',publicationDate:publicationOf(recent)}:null;
 return {item,audit:{state,ratioCode,date:date||null,pages:result.responses.length,error:result.error??null}};
}
export async function loadUniverse(options){const result=await pages({action:'universe'},options,8);if(result.truncated)throw Error('Danh sách toàn thị trường bị giới hạn trang, chưa đủ để công bố universe đầy đủ.');const symbols=[...new Set(result.rows.map(r=>r.code))].sort(),reported=result.responses.find(r=>r.totalElements!=null)?.totalElements,rejected=result.responses.reduce((s,r)=>s+r.rejected,0);if(symbols.length!==result.rows.length||(reported!=null&&symbols.length!==reported-rejected))throw Error('Universe thiếu mã/trùng trang; không công bố toàn thị trường đã đầy đủ.');return {...result,symbols};}
export async function loadIndustries(options){const result=await pages({action:'industries'},options,2);if(result.truncated)throw Error('Phân ngành chưa đủ trang.');return result;}
/** @param {(done:number,total:number,data:Record<string,any>)=>void} [onProgress] */
export async function syncFundamentals(symbols,existing,options,onProgress=()=>{}){
 const output={...existing};let done=0;
 for(let offset=0;offset<symbols.length;offset+=10){
  options.signal?.throwIfAborted();const chunk=symbols.slice(offset,offset+10),issues=[];const daily={};let profiles,quotes;
  async function get(input,requested=chunk,maxPages=3){
   const rows=[],responses=[];
   try{
    for(let page=1;page<=maxPages;page++){
     const response=await resource({...input,symbols:requested.join(','),page:String(page)},options);
     rows.push(...response.data);responses.push(response);
     if(response.complete||(!input.date&&requested.every(s=>rows.some(r=>r.code===s))))return {rows,responses,truncated:false};
    }
   }catch(e){
    if(options.signal?.aborted||[429,401,403].includes(e.status))throw e;
    if(!input.date)issues.push(`${input.metric||input.action} · ${e.message}`);
    return {rows,responses,truncated:true,error:e.message};
   }
   return {rows,responses,truncated:true};
  }
  for(const metric of ratioFields)daily[metric]=await get({action:'ratios',metric});
  const alternatives={};
  for(const field of returnFields){
   const targets=chunk.filter(symbol=>{
    const preferred=ratioRead(daily[field],symbol,field).item;
    const eps=ratioRead(daily.eps,symbol,'eps').item;
    return !preferred || (eps && preferred.date<eps.date);
   });
   if(targets.length)alternatives[field]={targets,result:await get({action:'ratios',metric:field+'4'},targets)};
  }
  profiles=await get({action:'profiles'});quotes=await get({action:'quote'});
  for(const symbol of chunk){
   options.signal?.throwIfAborted();const warnings=[...issues],ratios={},ratioAudit={};
   for(const key of ratioFields){const read=ratioRead(daily[key],symbol,key);ratios[key]=read.item;ratioAudit[key]={state:read.audit.state,attempts:[read.audit]};}
   const rawQuote=latest(quotes.rows,symbol),profile=profiles.rows.find(r=>r.code===symbol)||null;
   const bundle={schema:1,symbol,ratios,ratioAudit,quote:rawQuote?{price:rawQuote.close*1000,date:rawQuote.date,unit:'VND',basis:'UNADJUSTED_CLOSE',raw:rawQuote}:null,profile,fiscalDate:null,fetchedAt:Date.now(),asOf:today(),warnings,provenance:{daily:Object.fromEntries(Object.entries(daily).map(([k,r])=>[k,evidence(r.responses,symbol)])),quarter:[],quote:evidence(quotes.responses,symbol),profile:evidence(profiles.responses,symbol),seed:[]},pointInTime:false};
   const previous=existing[symbol]??await readRecord('company:'+symbol);
   for(const [field,result] of Object.entries({...daily,quote:quotes,profile:profiles})){
    if(result.rows.some(r=>r.code===symbol))continue;
    if(!result.truncated)continue;
    const isRatio=field in daily;
    const old=isRatio?previous?.ratios?.[field]:previous?.[field];
    if(old){
     if(isRatio){bundle.ratios[field]=old;ratioAudit[field].state='retained';bundle.provenance.daily[field]=previous.provenance?.daily?.[field]??[];}
     else{bundle[field]=old;bundle.provenance[field]=previous.provenance?.[field]??[];}
    }
    bundle.warnings.push(`${METRICS[field]?.[1]||field} · chưa tải đủ trang cho ${symbol}. ${old?'Giữ bản đã lưu.':'Chưa có dữ liệu đã lưu.'}`);
   }
   for(const [field,{targets,result}] of Object.entries(alternatives)){
    if(!targets.includes(symbol))continue;
    const {item:alt,audit}=ratioRead(result,symbol,field+'4'),current=bundle.ratios[field];
    const trace=ratioAudit[field];trace.attempts.push(audit);
    if(alt&&(!current||alt.date>current.date||(alt.date===current.date&&trace.state==='retained'))){
     bundle.ratios[field]=alt;trace.state='found';
     bundle.provenance.daily[field]=evidence(result.responses,symbol);
    }
   }
   const exactDate=['eps','roe','roa'].map(field=>ratioAudit[field].state==='found'?bundle.ratios[field]?.date:null).filter(Boolean).sort().at(-1);
   const unresolved=returnFields.filter(field=>!bundle.ratios[field]||bundle.ratios[field].date<exactDate||ratioAudit[field].state==='retained');
   if(exactDate&&unresolved.length){
    const exact=await get({action:'ratios',date:exactDate},[symbol],3);
    bundle.provenance.quarter=evidence(exact.responses,symbol);
    for(const field of unresolved){
     const checks=[field,field+'4'].map(metric=>ratioRead(exact,symbol,metric));
     ratioAudit[field].attempts.push(...checks.map(c=>({...c.audit,requestedDate:exactDate})));
     if(exact.truncated)continue;
     const observed=checks.find(c=>c.item?.date===exactDate)?.item;
     if(observed){bundle.ratios[field]=observed;ratioAudit[field].state='found';bundle.provenance.daily[field]=bundle.provenance.quarter;}
    }
   }
   for(const field of returnFields){
    const trace=ratioAudit[field];
    if(trace.state==='found'||trace.state==='retained')continue;
    trace.state=['conflict','error','incomplete'].find(state=>trace.attempts.some(a=>a.state===state))??'missing';
    if(['error','incomplete'].includes(trace.state)&&previous?.ratios?.[field]){
     bundle.ratios[field]=previous.ratios[field];trace.state='retained';
     bundle.provenance.daily[field]=previous.provenance?.daily?.[field]??[];
    }
   }
   const seedField=['eps','roe','roa'].reduce((best,field)=>(bundle.ratios[field]?.date??'')>(bundle.ratios[best]?.date??'')?field:best,'eps');
   bundle.fiscalDate=bundle.ratios[seedField]?.date??null;
   bundle.provenance.seed=bundle.provenance.daily[seedField];
   if(previous?.fiscalDetails)bundle.fiscalDetails=previous.fiscalDetails;
   if(previous?.history)bundle.history=previous.history;if(previous?.statementForm)bundle.statementForm=previous.statementForm;
   try{await (await import('./point-in-time.mjs')).archiveFiscal(bundle);}catch(error){bundle.warnings.push('Chưa lưu được revision cơ bản PIT: '+String(error));}
   output[symbol]=bundle;await writeRecord('company:'+symbol,bundle);done++;onProgress(done,symbols.length,{...output});
  }
 }
 return output;
}
export async function hydrateCompanies(symbols){const rows=await Promise.all(symbols.map(s=>readRecord('company:'+s)));return Object.fromEntries(rows.filter(Boolean).map(x=>[x.symbol,x]));}
export async function valuationHistory(bundle,options,onProgress=()=>{},metrics=['pe','pb','eps','roe'],onUpdate=()=>{}){
 const history={...bundle.history};
 for(const metric of metrics){
  onProgress(metric);
  try{
   const daily=metric==='pe'||metric==='pb',date=bundle.ratios?.[metric]?.date;
   if(daily){
    const asOf=isIsoDay(date)&&date<=today()?date:today();
    const next=await readValuationHistory(bundle.symbol,metric,asOf,input=>resource(input,options),options.signal,10,options.historyFrom);
    const old=history[metric],code=METRICS[metric][0];
    const count=rows=>cleanHistory(rows,bundle.symbol,code).rows.length;
    if(old?.rows&&(next.truncated||!next.rows.length)&&count(old.rows)>count(next.rows)){
     history[metric]={...old,error:next.error,attempt:{asOf,completion:next.completion,fetchedAt:next.fetchedAt,pages:next.responses.length,received:next.rows.length}};
    }else if(options.historyFrom&&old?.rows&&next.rows.length){
     const older=old.rows.filter(r=>r.reportDate<options.historyFrom);
     history[metric]={...next,rows:[...next.rows,...older.filter(r=>!next.rows.some(n=>n.reportDate===r.reportDate))]};
    }else history[metric]=next;
   }else{
    const r=await pages({action:'ratios',symbols:bundle.symbol,metric},options,1);
    history[metric]={rows:r.rows,responses:r.responses,truncated:r.truncated,fetchedAt:r.responses[0]?.fetchedAt??null};
   }
  }catch(e){
   if(options.signal?.aborted||[401,403,429].includes(e.status))throw e;
   history[metric]={...history[metric],error:e.message};
  }
  await writeRecord('company:'+bundle.symbol,{...bundle,history});
  onUpdate({...bundle,history:{...history}});
 }
 return {...bundle,history};
}
export async function loadStatement(symbol,options){const result=await pages({action:'statements',symbols:symbol,reportType:'QUARTER'},options,2,rows=>rows.length>0&&rows.some(r=>r.fiscalDate<rows[0].fiscalDate));const latestDate=result.rows[0]?.fiscalDate;const rows=result.rows.filter(r=>r.fiscalDate===latestDate);const models={};for(const type of [...new Set(rows.map(r=>r.modelType))]){const r=await pages({action:'models',modelType:String(type)},options,2);for(const m of r.rows)models[`${m.modelType}:${m.itemCode}`]=m;}
 return {...result,latestDate,rows:rows.map(r=>({...r,model:models[`${r.modelType}:${r.itemCode}`]||null,publicationDate:null})),publicationVerified:false,companyForms:[...new Set(rows.map(r=>models[`${r.modelType}:${r.itemCode}`]?.companyForm).filter(Boolean))]};}
export async function hydrateHoldFeeds(symbols){const out={};for(let i=0;i<symbols.length;i+=8){const rows=await Promise.all(symbols.slice(i,i+8).map(s=>readRecord('holdprice:'+s)));for(const r of rows)if(r&&Date.now()-r.feed.fetchedAt<6*3600000&&!/DEMO/i.test(r.feed.source))out[r.symbol]=r.feed;}return out;}

export async function loadHoldFeeds(symbols,bars,options,onProgress=()=>{}){
 const all={},errors={};let done=0;
 for(const symbol of [...new Set(symbols)]){
  options.signal?.throwIfAborted();const cached=await hydrateHoldFeeds([symbol]);
  const inherited=options.feeds?.[symbol];
  if(hasRequestedHistory(inherited,bars)&&inherited.priceBasis===(['VNINDEX','VN30'].includes(symbol)?'INDEX_RAW':'ADJUSTED_OHLC')&&
     (!hasRequestedHistory(cached[symbol],bars)||inherited.fetchedAt>=cached[symbol].fetchedAt))cached[symbol]=inherited;
  if(hasRequestedHistory(cached[symbol],bars)){all[symbol]=cached[symbol];done++;onProgress(done,symbols.length,{...all},{...errors});continue;}
  try{
   const feed=await readHoldPriceHistory(symbol,bars,input=>resource(input,{...options,persist:false}),detail=>onProgress(done,symbols.length,{...all},{...errors},detail),options.signal);
   all[symbol]=feed;await writeRecord('holdprice:'+symbol,{symbol,feed});if(feed.historyError)errors[symbol]=feed.historyError;
  }catch(e){if(options.signal?.aborted||[401,403,429].includes(e.status))throw e;errors[symbol]=e.message;}
  done++;onProgress(done,symbols.length,{...all},{...errors});
 }
 return all;
}

export const fiscalFields=['operatingEbitda','equity','shares','netCashEquity','epsGrowth','inventoryTurnover','cfoTTM','nim','npl','llr','roic','ebitdaGrowth','revenue','profit','revenueGrowth','profitGrowth','margin','debtEquity','cfo','cfoSales'];
export async function loadFiscalDetails(bundle,options){
 if(!bundle.fiscalDate)throw Error('Chưa có ngày kỳ tài chính để đối chiếu.');
 const result=await pages({action:'ratios',symbols:bundle.symbol,date:bundle.fiscalDate},options,8);
 if(result.truncated)throw Error('Catalog chỉ tiêu kỳ này chưa đủ trang.');
 const values={},conflicts=[];
 for(const field of fiscalFields){
  const hits=result.rows.filter(r=>r.code===bundle.symbol&&r.reportDate===bundle.fiscalDate&&r.ratioCode===METRICS[field][0]);
  if(new Set(hits.map(r=>r.value)).size>1)conflicts.push(field);
  else if(hits.length)values[field]=hits[0].value;
 }
 const fiscalDetails={schema:2,date:bundle.fiscalDate,values,conflicts,publicationDate:publicationOf(result.rows),provenance:evidence(result.responses,bundle.symbol)};
 const next={...bundle,fiscalDetails};
 await writeRecord('company:'+bundle.symbol,next);
 return next;
}

// Fiscal observations are latest provider revisions. Never feed these dates into the PIT simulator.
export async function sectorHistory(symbol,profile,options={}){
 const keys=[...new Set([...profile.rules.map(r=>r.field),...profile.momentum])];
 const start='2020-01-01',end=today(),periods=new Map(),issues=[];
 for(const key of keys){
  const variants=['roe','roa'].includes(key)?[key,key+'4']:[key];
  const conflictDates=new Set();
  for(const variant of variants){
   options.signal?.throwIfAborted();
   const result=await pages({action:'ratios',symbols:symbol,metric:variant},options,8,all=>all.some(r=>r.reportDate<start));
   const clean=cleanHistory(result.rows,symbol,METRICS[variant][0]);
   if(result.truncated)issues.push(key+' · giới hạn trang');
   for(const d of clean.conflictDates)if(d>=start&&d<=end){conflictDates.add(d);issues.push(key+' · xung đột '+d);}
   for(const row of clean.rows){
    const d=row.reportDate;if(d<start||d>end||conflictDates.has(d))continue;
    const item=periods.get(d)||{date:d,values:{},codes:{}};
    if(item.values[key]==null){item.values[key]=row.value;item.codes[key]=row.ratioCode;}
    periods.set(d,item);
   }
  }
 }
 const history={symbol,profile:profile.id,start,end,issues,keys,rows:[...periods.values()].sort((a,b)=>b.date.localeCompare(a.date)),fetchedAt:Date.now()};
 await writeRecord('cycle-history:'+symbol+':'+profile.id,history);return history;
}
