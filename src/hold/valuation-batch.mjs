import {isIsoDay, METRICS, today} from './catalog.mjs';
import {resource} from './client.mjs';
import {historyRows, historyStart} from './history.mjs';
import {writeRecord} from './storage.mjs';

const metrics=['pe','pb'];
const DAY=86400000;
const MAX_BATCH=10;
const MAX_PAGES=8;
function complete(h){
 const rows=h?.series?h.series.dates?.length&&h.series.dates.length===h.series.values?.length:h?.rows?.length;
 return !!rows&&!h.truncated&&!h.attempt&&!h.error&&isIsoDay(h.asOf)&&isIsoDay(h.from)&&h.from<=h.asOf;
}
function windowFor(bundle,from,day){
 const dates=metrics.map(k=>bundle.ratios?.[k]?.date).filter(d=>isIsoDay(d)&&d<=day);
 const asOf=dates.sort().at(-1)??day;
 return {from:from||historyStart(asOf,10),asOf};
}

export function historyReady(bundle,historyFrom,day=today()){
 const {from,asOf}=windowFor(bundle,historyFrom,day);
 return metrics.every(k=>{
  const h=bundle.history?.[k];
  return complete(h)&&h.asOf>=asOf&&h.asOf<=day&&h.from<=from;
 });
}

function plan(bundle,options,day){
 const {from,asOf}=windowFor(bundle,options.historyFrom,day);
 const dates=metrics.map(k=>bundle.history?.[k]);
 // Re-read a week of overlap. At least once a month refresh the full series
 // so restatements outside the overlap are not retained indefinitely.
 const recent=!options.force&&dates.every(h=>complete(h)&&h.from<=from&&h.asOf<asOf&&
  Date.parse(asOf)-Date.parse(h.baselineAsOf??h.asOf)<=30*DAY);
 const start=recent?new Date(Math.min(...dates.map(h=>Date.parse(h.asOf)))-7*DAY).toISOString().slice(0,10):from;
 return {bundle,from,asOf,keepOlder:!!options.historyFrom,start:recent&&start>from?start:from};
}

function batches(plans){
 const groups=new Map();
 for(const item of plans){
  const key=item.start+'/'+item.asOf;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(item);
 }
 const result=[];
 for(const group of groups.values()){
  for(let i=0;i<group.length;i+=MAX_BATCH)result.push(group.slice(i,i+MAX_BATCH));
 }
 return result;
}

async function readBatch(group,options,progress){
 const {start:from,asOf}=group[0];
 const symbols=group.map(t=>t.bundle.symbol);
 const bySymbol=new Map(symbols.map(s=>[s,{}]));
 const responses=[];
 let total,received=0;
 for(let page=1;page<=MAX_PAGES;page++){
  options.signal.throwIfAborted();
  progress.requests++;
  const packet=await resource({action:'valuation',symbols:symbols.join(','),from,asOf,page:String(page)},
   {...options,persist:false,retryRateLimit:true});
  if(packet.currentPage!==page||packet.rejected)throw Error('Trang lịch sử không đầy đủ.');
  if(page===1)total=packet.totalElements;
  if(total!==packet.totalElements)throw Error('Số dòng thay đổi giữa các trang.');
  let count=0;
  const validDates=new Set();
  for(const {code,ratioCode,dates,values} of packet.data){
   const target=bySymbol.get(code),key=metrics.find(k=>METRICS[k][0]===ratioCode);
   if(!target||!key||!Array.isArray(dates)||!Array.isArray(values)||dates.length!==values.length)
    throw Error('Sai mã, chỉ tiêu hoặc độ dài chuỗi lịch sử.');
   const series=target[key]??={dates:[],values:[]};
   const previous=series.dates.at(-1);
   for(let i=0;i<dates.length;i++){
    const date=dates[i];
    if((!validDates.has(date)&&!isIsoDay(date))||date<from||date>asOf||!Number.isFinite(values[i])||
      (i>0&&date>dates[i-1])||(previous&&date>=previous))
     throw Error('Ngày lịch sử không hợp lệ hoặc lặp giữa các trang.');
    validDates.add(date);
    series.dates.push(date);
    series.values.push(values[i]);
   }
   count+=dates.length;
  }
  received+=count;
  responses.push({source:packet.source,sourceUrl:packet.sourceUrl,currentPage:page,totalPages:packet.totalPages,
   totalElements:total,received:count,fetchedAt:packet.fetchedAt,cached:!!packet.cached});
  if(packet.complete){
   if(total!=null&&received!==total)throw Error('Thiếu dòng lịch sử so với tổng của nguồn.');
   return {bySymbol,responses};
  }
  if(!count)throw Error('Trang rỗng khi còn lịch sử.');
 }
 throw Error('Lịch sử còn thiếu trang.');
}

// Compare the overlapping data including duplicates. If the source changed
// any previously stored observation, fetch a new baseline for that issuer.
function matchesOverlap(bundle,key,series,from){
 const old=bundle.history[key];
 const prior=historyRows(old,bundle.symbol,key).filter(r=>r.reportDate>=from&&r.reportDate<=old.asOf);
 const overlap=series?.dates.flatMap((d,i)=>d<=old.asOf?[[d,series.values[i]]]:[])??[];
 if(!prior.length||prior.length!==overlap.length)return false;
 const values=new Map(prior.map(r=>[r.reportDate,r.value]));
 return values.size===prior.length&&overlap.every(([date,value])=>values.get(date)===value&&values.delete(date));
}

function mergeHistory(item,key,series,responses){
 const {bundle,from,asOf,start}=item,old=bundle.history?.[key];
 const incremental=start>from;
 // History requested by the Cycle tab starts in 2020. Do not erase older
 // verified dates when extending a longer snapshot.
 const retain=(incremental||item.keepOlder)&&complete(old)&&old.from<start&&old.asOf>=start;
 if(retain){
  for(const r of historyRows(old,bundle.symbol,key)){
   if(r.reportDate<start&&(item.keepOlder||r.reportDate>=from)){series.dates.push(r.reportDate);series.values.push(r.value);}
  }
 }
 return {series,from:retain&&item.keepOlder?old.from:from,asOf,baselineAsOf:incremental?(old.baselineAsOf??old.asOf):asOf,
  completion:'date-range',truncated:false,fetchedAt:Math.min(...responses.map(r=>r.fetchedAt)),
  responses:retain?[...(old.responses??[]),...responses]:responses};
}

// Each completed batch is persisted before it is reported. Two lanes share
// the existing server limits. Fatal errors cancel the sibling and stop dequeue.
/**
 * @param {any[]} bundles
 * @param {{signal?:AbortSignal,apiKey?:string,force?:boolean,historyFrom?:string}} [options]
 * @param {(state:any,changes:Record<string,any>)=>void} [onProgress]
 */
export async function syncValuationHistory(bundles,options={},onProgress=()=>{}){
 const byCode=new Map(bundles.map(b=>[b.symbol,b]));
 const day=today(),pending=[];
 for(const bundle of byCode.values()){
  if(options.force||!historyReady(bundle,options.historyFrom,day))pending.push(plan(bundle,options,day));
 }
 const queue=batches(pending),reused=byCode.size-pending.length;
 const state={total:byCode.size,done:reused,reused,loaded:0,requests:0,missing:0,failed:0,issues:[]};
 const report=updates=>onProgress({...state,issues:[...state.issues]},updates);
 const stop=new AbortController();
 const signal=options.signal?AbortSignal.any([stop.signal,options.signal]):stop.signal;
 let fatal=null,cursor=0;
 async function run(){
  while(cursor<queue.length&&!signal.aborted){
   const group=queue[cursor++];
   const updates={},retry=[],issues=[];
   let loaded=0,missing=0;
   try{
    const {bySymbol,responses}=await readBatch(group,{...options,signal},state);
    signal.throwIfAborted();
    for(const item of group){
     const {bundle,start,from}=item,s=bundle.symbol,own=bySymbol.get(s);
     if(start>from&&metrics.some(k=>!matchesOverlap(bundle,k,own[k],start))){
      retry.push({...item,start:from});continue;
     }
     const history={...bundle.history},absent=[];
     for(const key of metrics){
      if(!own[key]?.dates.length){absent.push(key.toUpperCase());continue;}
      history[key]=mergeHistory(item,key,own[key],responses);
     }
     if(absent.length){
      missing++;
      issues.push(s+' · nguồn thiếu '+absent.join(', ')+'. Giữ dữ liệu cũ nếu có.');
     }else loaded++;
     if(absent.length<2)updates[s]={...bundle,history};
    }
    await Promise.all(Object.values(updates).map(b=>writeRecord('company:'+b.symbol,b)));
    if(retry.length)queue.push(retry);
    state.loaded+=loaded;
    state.missing+=missing;
    state.issues.push(...issues);
    state.done+=group.length-retry.length;
    report(updates);
   }catch(error){
    if(signal.aborted)return;
    if([400,401,403,404,429].includes(error.status)){
     fatal=error.status===400&&/action không hợp lệ/i.test(error.message)?
      Error('Máy chủ chưa hỗ trợ lịch sử theo lô. Hãy dừng Node cũ và chạy lại ứng dụng.'):error;
     stop.abort();return;
    }
    state.failed+=group.length;
    state.done+=group.length;
    state.issues.push(group.map(t=>t.bundle.symbol).join(', ')+' · '+error.message);
    report({});
   }
  }
 }
 report({});
 await Promise.all([run(),run()]);
 options.signal?.throwIfAborted();
 if(fatal)throw fatal;
 return state;
}
