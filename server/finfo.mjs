import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {DAILY_FIELDS,FISCAL_FIELDS,METRICS,RATIO_CODES,validSymbols,isIsoDay,today} from '../src/hold/catalog.mjs';
const BASE='https://api-finfo.vndirect.com.vn/v4/';
const cache=new Map(),inflight=new Map(),failures=new Map();let active=0,nextStart=0,cooldown=0;const waiters=[];
const DAY=86400000;
// Long windows are large even after packing. Keep only a few hot pages in RAM.
const historyCache=new Map();
// Local disk is opt-in from local.mjs; Vercel uses memory + browser IndexedDB.
const cacheDir=process.env.FINFO_CACHE_DIR?resolve(process.env.FINFO_CACHE_DIR):null;
export function buildFinfoQuery(input){
 const action=input.action||'ratios',page=Number(input.page||1);if(!Number.isInteger(page)||page<1||page>8)throw Error('page phải từ 1 đến 8.');
 const params=new URLSearchParams({page:String(page)});let path,ttl=DAY,size=500,expected={};
 if(action==='dividends'){
  const symbols=validSymbols(input.symbols,50),asOf=input.asOf;
  if(!isIsoDay(asOf)||asOf>today()||Date.parse(today())-Date.parse(asOf)>DAY)
   throw Error('Cần ngày cập nhật lịch cổ tức hiện tại.');
  const start=(Number(asOf.slice(0,4))-5)+'-01-01';
  const end=new Date(Date.parse(asOf)+365*DAY).toISOString().slice(0,10);
  path='events';ttl=6*3600000;size=2000;
  expected={symbols,asOf,start,end};
  params.set('q','code:'+symbols.join(',')+'~locale:VN~group:investorRight~type:DIVIDEND,STOCKDIV,KINDDIV~effectiveDate:gte:'+start+'~effectiveDate:lte:'+end);
  params.set('sort','effectiveDate:desc,id:asc');
 }else if(action==='valuation'){
  const {from,asOf}=input;
  const symbols=validSymbols(input.symbols,10);
  if(!isIsoDay(from)||!isIsoDay(asOf)||from>asOf||asOf>today()||Date.parse(asOf)-Date.parse(from)>3660*DAY)
   throw Error('Lịch sử P/E và P/B cần khoảng ngày hợp lệ, tối đa 10 năm.');
  const codes=[METRICS.pe[0],METRICS.pb[0]];
  path='ratios';ttl=6*3600000;size=50000;
  expected={symbols,codes,from,asOf};
  params.set('q','code:'+symbols.join(',')+'~ratioCode:'+codes.join(',')+'~reportDate:gte:'+from+'~reportDate:lte:'+asOf);
  params.set('sort','reportDate:desc,code:asc,ratioCode:asc');
 }else if(action==='fundamentals'){
  const {group,asOf}=input;
  const history=['pe','pb'].includes(group);
  if(!history&&!['daily','quarter','longquarter'].includes(group))throw Error('Nhóm chỉ tiêu không hợp lệ.');
  if(!isIsoDay(asOf)||asOf>today()||Date.parse(today())-Date.parse(asOf)>10*DAY)throw Error('Cần ngày đồng bộ hiện tại.');
  const symbols=validSymbols(input.symbols,history?10:group==='longquarter'?1:20);
  const fields=history?[group]:group==='daily'?DAILY_FIELDS:FISCAL_FIELDS;
  const codes=fields.map(k=>METRICS[k][0]);
  const days=history?1110:group==='daily'?10:group==='longquarter'?1890:790;
  const from=new Date(Date.parse(asOf)-days*DAY).toISOString().slice(0,10);
  path='ratios';ttl=group==='quarter'?DAY:6*3600000;
  size=history?10000:group==='quarter'?5000:1000;
  expected={symbols,codes,from,asOf};
  params.set('q','code:'+symbols.join(',')+'~ratioCode:'+codes.join(',')+'~reportDate:gte:'+from+'~reportDate:lte:'+asOf);
  params.set('sort','reportDate:desc,code:asc');
 }else if(['ratios','quote','profiles','statements','pricehistory'].includes(action)){
  const symbols=validSymbols(input.symbols||input.symbol||'');expected.symbols=symbols;
  let q='code:'+symbols.join(',');
  if(action==='ratios'){
   path='ratios';const metric=input.metric;if(metric){const code=METRICS[metric]?.[0]||metric;if(!RATIO_CODES.has(code))throw Error('Chỉ tiêu chưa kiểm chứng / không được hỗ trợ.');q+='~ratioCode:'+code;expected.ratioCode=code;ttl=Object.values(METRICS).find(v=>v[0]===code)?.[3]==='daily'?6*3600000:DAY;}
   else {if(symbols.length!==1||!isIsoDay(input.date))throw Error('Catalog ratios cần một mã và ngày fiscal đã xác minh.');q+='~reportDate:'+input.date;expected.date=input.date;}
   if(input.from!==undefined||input.asOf!==undefined){
    const {from,asOf}=input;
    if(expected.ratioCode!=='MARKETCAP'||!isIsoDay(from)||!isIsoDay(asOf)||from>asOf||asOf>today()||Date.parse(asOf)-Date.parse(from)>7*DAY)throw Error('Vốn hóa cần khoảng ngày hợp lệ tối đa 7 ngày, tính đến phiên đang xét.');
    q+='~reportDate:gte:'+from+'~reportDate:lte:'+asOf;expected.from=from;expected.asOf=asOf;
   }
   params.set('sort','reportDate:desc,code:asc');
  }else if(action==='pricehistory'){if(symbols.length!==1)throw Error('Price history chỉ tải từng mã.');path=['VNINDEX','VN30'].includes(symbols[0])?'vnmarket_prices':'stock_prices';size=Number(input.bars??400);if(![400,800,1000,2000,3000].includes(size))throw Error('Số nến không hợp lệ.');ttl=6*3600000;params.set('sort','date:desc');}
  else if(action==='quote'){
   if(input.asOf!==undefined){
    if(!isIsoDay(input.asOf)||input.asOf>today()||Date.parse(today())-Date.parse(input.asOf)>10*DAY)throw Error('Cần ngày đồng bộ hiện tại.');
    expected.asOf=input.asOf;
    expected.priceFrom=new Date(Date.parse(input.asOf)-10*DAY).toISOString().slice(0,10);
    q+='~date:gte:'+expected.priceFrom+'~date:lte:'+input.asOf;
   }
   path='stock_prices';params.set('sort','date:desc,code:asc');ttl=6*3600000;}
  else if(action==='profiles'){path='company_profiles';ttl=7*DAY;size=100;}
  else {if(symbols.length!==1)throw Error('BCTC chỉ tải từng mã.');path='financial_statements';const report=input.reportType||'QUARTER';if(!['QUARTER','ANNUAL'].includes(report))throw Error('Chỉ nhận BCTC QUARTER/ANNUAL thực tế.');q+='~reportType:'+report;expected.reportType=report;params.set('sort','fiscalDate:desc,modelType:asc,itemCode:asc');}
  params.set('q',q);
 }else if(action==='models'){path='financial_models';ttl=7*DAY;const model=Number(input.modelType);if(!Number.isInteger(model)||model<1||model>1000)throw Error('modelType không hợp lệ.');params.set('q','modelType:'+model);expected.modelType=model;}
 else if(action==='industries'){path='industry_classification';ttl=7*DAY;size=500;}
 else if(action==='universe'){path='stocks';ttl=7*DAY;params.set('q','type:STOCK~status:listed');params.set('sort','code:asc');size=1000;}
 else throw Error('action không hợp lệ.');
 params.set('size',String(size));return {action,url:BASE+path+'?'+params,ttl,expected,page,size};
}
export function validateFinfoPayload(payload,query){
 if(!payload||!Array.isArray(payload.data))throw Error('Schema Finfo thay đổi: thiếu data[].');
 const {expected,action}=query;const now=today();let rejected=0;
 const rows=payload.data.filter(r=>{
  if(!r||typeof r!=='object'){rejected++;return false;}
  // company_profiles đôi khi kèm “ALC II” hoặc “PPH JSC” cạnh mã niêm yết.
  // Chỉ bỏ dòng có hậu tố khi cùng trang có đúng mã gốc được hỏi. Không gộp hai hồ sơ.
  if(action==='profiles'&&typeof r.code==='string'&&r.code.includes(' ')){
   const prefix=r.code.split(' ')[0];
   if(expected.symbols?.includes(prefix)&&payload.data.some(x=>x?.code===prefix)){
    rejected++;return false;
   }
  }
  // A wrong filter is an error, not an apparently successful empty answer.
  if(expected.symbols&&!expected.symbols.includes(r.code))throw Error('Provider trả sai mã so với query.');
  if(action==='dividends'&&(r.locale!=='VN'||r.group!=='investorRight'||
    !['DIVIDEND','STOCKDIV','KINDDIV'].includes(r.type)||!isIsoDay(r.effectiveDate)||
    r.effectiveDate<expected.start||r.effectiveDate>expected.end))
    throw Error('Nguồn trả sai loại quyền hoặc ngày ngoài kỳ.');
  if(expected.codes&&!expected.codes.includes(r.ratioCode))throw Error('Provider trả chỉ tiêu ngoài nhóm.');
  if(expected.ratioCode&&r.ratioCode!==expected.ratioCode)throw Error('Provider bỏ qua bộ lọc ratioCode.');
  if(expected.priceFrom&&isIsoDay(r.date)&&(r.date<expected.priceFrom||r.date>expected.asOf))throw Error('Provider trả giá ngoài kỳ.');
  if(expected.date&&r.reportDate!==expected.date)throw Error('Provider bỏ qua reportDate.');
  if(expected.from&&isIsoDay(r.reportDate)&&(r.reportDate<expected.from||r.reportDate>expected.asOf))throw Error(action==='valuation'?'Lịch sử ngoài kỳ yêu cầu.':'Provider trả dữ liệu ngoài kỳ vốn hóa yêu cầu.');
  if(expected.modelType&&Number(r.modelType)!==expected.modelType)throw Error('Provider bỏ qua modelType.');
  if(action==='universe'&&(r.type!=='STOCK'||r.status!=='listed'||!['HOSE','HNX','UPCOM'].includes(r.floor))){rejected++;return false;}
  if(expected.reportType&&r.reportType!==expected.reportType)throw Error('Provider trả sai reportType; không dùng ESTIMATION.');
  if((action==='ratios'||action==='fundamentals'||action==='valuation')&&(!isIsoDay(r.reportDate)||r.reportDate>now||typeof r.value!=='number'||!Number.isFinite(r.value))){rejected++;return false;}
  if(action==='statements'&&(!isIsoDay(r.fiscalDate)||r.fiscalDate>now||typeof r.numericValue!=='number'||!Number.isFinite(r.numericValue))){rejected++;return false;}
  if((action==='quote'||action==='pricehistory')&&(!isIsoDay(r.date)||r.date>now||typeof r.close!=='number'||!Number.isFinite(r.close)||r.close<=0)){rejected++;return false;}
  return true;
 });
 const total=payload.totalElements==null?null:Number(payload.totalElements),pages=payload.totalPages==null?null:Number(payload.totalPages),current=Number(payload.currentPage);
 if((total!=null&&(!Number.isInteger(total)||total<0))||(pages!=null&&(!Number.isInteger(pages)||pages<0))||current!==query.page)throw Error('Pagination Finfo không hợp lệ.');
 if(['valuation','dividends'].includes(action)&&(rejected||rows.length>query.size||total!=null&&rows.length>total))
  throw Error('Dữ liệu Finfo không đầy đủ.');
 return {data:rows,currentPage:current,totalPages:pages,totalElements:total,size:query.size,rejected,complete:pages!=null?pages<=query.page:payload.data.length<query.size};
}
// Keep full numeric precision and conflicting observations. Avoid sending the
// vendor's repeated descriptive fields (or a second raw payload) to the UI.
function packValuation(rows){
 const groups=new Map();
 for(const {code,ratioCode,reportDate,value} of rows){
  const key=code+':'+ratioCode;
  let series=groups.get(key);
  if(!series){series={code,ratioCode,dates:[],values:[]};groups.set(key,series);}
  series.dates.push(reportDate);
  series.values.push(value);
 }
 return [...groups.values()];
}
async function permit(fn){if(active>=2)await new Promise(r=>waiters.push(r));else active++;try {return await fn();}finally{const w=waiters.shift();if(w)w();else active--;}}
const statusError=(message,status=502,retryAfter=0)=>Object.assign(Error(message),{status,retryAfter});
function retryDelay(value){const n=Number(value);return Math.ceil(Math.max(60,Number.isFinite(n)&&value?n:(Date.parse(value)-Date.now())/1000||60));}
export async function loadFinfo(input,{fetcher=fetch,now=Date.now}={}){
 const query=buildFinfoQuery(input),id=createHash('sha256').update(query.url).digest('hex');
 const store=query.action==='valuation'?historyCache:cache;
 let hit=store.get(id);if(!hit&&cacheDir)try{hit=JSON.parse(await readFile(join(cacheDir,id+'.json'),'utf8'));}catch{}
 if(hit&&hit.schema===1&&hit.sourceUrl===query.url&&now()-hit.fetchedAt<query.ttl&&now()>=hit.fetchedAt)return {...hit,expiresAt:hit.fetchedAt+query.ttl,cached:true};
 if(failures.get(id)?.until>now())throw failures.get(id).error;
 if(inflight.has(id))return inflight.get(id);
 const job=permit(async()=>{
  if(cooldown>now())throw statusError('Finfo đang cooldown sau rate limit.',429,Math.ceil((cooldown-now())/1000));
  let payload;
  for(let attempt=0;attempt<2;attempt++){
   try{const delay=Math.max(0,nextStart-Date.now());nextStart=Math.max(Date.now(),nextStart)+400;if(delay)await new Promise(r=>setTimeout(r,delay));if(cooldown>now())throw statusError('Finfo cooldown',429,Math.ceil((cooldown-now())/1000));const res=await fetcher(query.url,{headers:{Accept:'application/json','User-Agent':'TPlusLab-Fundamental/1.4'},signal:AbortSignal.timeout(10000)});
    if(res.status===429){const seconds=retryDelay(res.headers.get('retry-after'));cooldown=now()+seconds*1000;throw statusError(`Finfo rate limit; chờ ${Math.ceil(seconds)} giây.`,429,Math.ceil(seconds));}
    if(res.status===401||res.status===403)throw statusError(`Finfo HTTP ${res.status}; dừng, không thử vượt cơ chế truy cập.`,res.status);
    if(!res.ok)throw statusError(`Finfo HTTP ${res.status}`,res.status>=500?502:400);
    payload=await res.json();break;
   }catch(e){if(e.status===429||e.status===401||e.status===403||e.status===400||attempt===1)throw e;if(cooldown>now())throw statusError('Finfo cooldown',429);await new Promise(r=>setTimeout(r,600+Math.floor(Math.random()*250)));}
  }
  const clean=validateFinfoPayload(payload,query);
  const compact=['fundamentals','pricehistory','valuation','dividends'].includes(query.action);
  if(query.action==='valuation')clean.data=packValuation(clean.data);
  if(query.action==='fundamentals')clean.data=clean.data.map(({code,ratioCode,reportDate,value,publicationDate})=>({code,ratioCode,reportDate,value,...(publicationDate!=null?{publicationDate}:{} )}));
  const value={schema:1,...clean,...compact?{}:{raw:payload},source:'VNDirect Finfo',sourceUrl:query.url,fetchedAt:now(),expiresAt:now()+query.ttl,cached:false,expected:query.expected};store.set(id,value);
  if(store.size>(store===historyCache?8:400))store.delete(store.keys().next().value);
  if(cacheDir)try{await mkdir(cacheDir,{recursive:true});const tmp=join(cacheDir,id+'.tmp');await writeFile(tmp,JSON.stringify(value));await rename(tmp,join(cacheDir,id+'.json'));}catch{}
  return value;
 });inflight.set(id,job);try{return await job;}catch(e){if(e.status!==429){failures.set(id,{error:e,until:now()+60000});if(failures.size>200)failures.delete(failures.keys().next().value);}throw e;}finally{inflight.delete(id);}
}
export async function finfoHandler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method!=='GET'){res.statusCode=405;res.setHeader('Allow','GET');return res.end(JSON.stringify({error:'Method not allowed'}));}
 if(process.env.MARKET_API_KEY&&req.headers['x-market-key']!==process.env.MARKET_API_KEY){res.statusCode=401;return res.end(JSON.stringify({error:'Unauthorized'}));}
 try{const url=new URL(req.url,'http://localhost'),input=Object.fromEntries(url.searchParams);let query;try{query=buildFinfoQuery(input);}catch(e){res.statusCode=400;return res.end(JSON.stringify({error:e.message}));}
  const value=await loadFinfo(input);
  // Cached legacy price pages may contain a redundant raw response.
  const {raw,...packet}=value;
  const compact=['pricehistory','fundamentals','valuation','dividends'].includes(query.action);
  res.statusCode=200;res.end(JSON.stringify({...compact?packet:value,action:query.action}));
 }catch(e){res.statusCode=e.status||502;if(e.retryAfter)res.setHeader('Retry-After',String(e.retryAfter));res.end(JSON.stringify({error:e.message,retryAfter:e.retryAfter||0,source:'VNDirect Finfo',unavailable:true}));}
}
