import {isIsoDay,METRICS,today} from './catalog.mjs';

const DAY=86400000;
const MAX_PAGES=8;

export function historyStart(asOf,years) {
 const [year,month,day]=asOf.split('-').map(Number);
 const lastDay=new Date(Date.UTC(year-years,month,0)).getUTCDate();
 return new Date(Date.UTC(year-years,month-1,Math.min(day,lastDay))).toISOString().slice(0,10);
}

export function cleanHistory(rows,symbol,ratioCode) {
 const days=new Map(),maximumDate=today();
 let rejected=0;
 for(const row of rows||[]){
  if(!row||row.code!==symbol||row.ratioCode!==ratioCode||!isIsoDay(row.reportDate)||!Number.isFinite(row.value)||row.reportDate>maximumDate){rejected++;continue;}
  const bucket=days.get(row.reportDate)||[];
  bucket.push(row);days.set(row.reportDate,bucket);
 }
 const data=[],conflictDates=[];
 for(const [date,bucket] of days){
  if(new Set(bucket.map(r=>r.value)).size>1)conflictDates.push(date);
  else data.push(bucket[0]);
 }
 return {rows:data.sort((a,b)=>a.reportDate.localeCompare(b.reportDate)),rejected,conflicts:conflictDates.length,conflictDates};
}

export function historyStats(raw,symbol,metric,current,years,asOf=today(),clean=cleanHistory(raw,symbol,METRICS[metric][0])) {
 const from=historyStart(asOf,years);
 const inWindow=d=>d>=from&&d<asOf;
 const all=clean.rows.filter(r=>inWindow(r.reportDate)),rows=all.filter(r=>r.value>0);
 const values=rows.map(r=>r.value).sort((a,b)=>a-b),n=values.length;
 const first=rows[0]?.reportDate??null,last=rows.at(-1)?.reportDate??null;
 const daysTo=d=>(Date.parse(asOf)-Date.parse(d))/DAY;
 const span=first?daysTo(first):0,months=new Set(rows.map(r=>r.reportDate.slice(0,7))).size;
 const positivePct=all.length?n/all.length*100:0,reasons=[];
 if(n<150*years)reasons.push(`${n}/${150*years} mẫu dương tối thiểu`);
 if(months<12*years-1)reasons.push(`${months}/${12*years-1} tháng có mẫu tối thiểu`);
 if(!first||Date.parse(first)-Date.parse(from)>45*DAY)reasons.push('Chưa phủ 45 ngày đầu cửa sổ');
 if(!last||daysTo(last)>45)reasons.push('Chưa có mẫu dương trong 45 ngày cuối');
 if(positivePct<80)reasons.push(`${positivePct.toFixed(0)}% mẫu dương, cần ≥80%`);
 const ready=reasons.length===0,avg=ready?values.reduce((s,v)=>s+v,0)/n:null;
 const sd=ready&&n>1?Math.sqrt(values.reduce((s,v)=>s+(v-avg)**2,0)/(n-1)):null;
 const quantile=p=>{const i=(n-1)*p;return values[Math.floor(i)]+(values[Math.ceil(i)]-values[Math.floor(i)])*(i%1);};
 return {years,asOf,from,ready,n,rawN:all.length,excludedNonpositive:all.length-n,months,spanYears:span/365.25,first,last,positivePct,
  median:ready?quantile(.5):null,p25:ready?quantile(.25):null,p75:ready?quantile(.75):null,mean:avg,sd,
  percentile:ready&&current>0?(values.filter(v=>v<current).length+.5*values.filter(v=>v===current).length)/n*100:null,
  z:ready&&current>0&&sd>0?(current-avg)/sd:null,reasons,
  reason:ready?'Mẫu ngày thực tế, chỉ dùng multiple dương.':reasons.join(' · '),
  conflicts:clean.conflictDates.filter(inWindow).length,rejected:clean.rejected};
}

export async function readValuationHistory(symbol,metric,asOf,readPage,signal=undefined,years=5,from=historyStart(asOf,years)) {
 const rows=[],responses=[];
 let oldest=null,completion='page-limit',error;
 for(let page=1;page<=MAX_PAGES;page++){
  signal?.throwIfAborted();
  try{
   const response=await readPage({action:'ratios',symbols:symbol,metric,page:String(page)});
   if(response.currentPage!=null&&Number(response.currentPage)!==page)throw Error('Nguồn trả sai trang lịch sử.');
   const dates=response.data.map(row=>row.reportDate).filter(isIsoDay);
   if(dates.some((date,i)=>i>0&&date>dates[i-1]))throw Error('Ngày báo cáo trong trang lịch sử không theo thứ tự.');
   if(oldest&&dates.length&&(dates[0]>oldest||dates.at(-1)===oldest))throw Error('Trang lịch sử lặp hoặc quay về ngày mới hơn.');
   if(dates.length)oldest=dates.at(-1);
   rows.push(...response.data);
   responses.push({source:response.source,sourceUrl:response.sourceUrl,currentPage:page,totalPages:response.totalPages??null,
    totalElements:response.totalElements??null,fetchedAt:response.fetchedAt??null,cached:!!(response.cached||response.clientCached),
    rejected:response.rejected??0,received:response.data.length,newest:dates[0]??null,oldest:dates.at(-1)??null});
   if(oldest&&oldest<from){completion='window-covered';break;}
   if(response.complete){completion='source-end';break;}
  }catch(e){
   if(signal?.aborted||[401,403,429].includes(e.status))throw e;
   error=e.message;completion='interrupted';break;
  }
 }
 const stamps=responses.map(r=>r.fetchedAt).filter(n=>Number.isFinite(n)&&n>0);
 const fetchedAt=stamps.length?Math.min(...stamps):null;
 return {rows,responses,asOf,from,completion,error,fetchedAt,truncated:completion==='interrupted'||completion==='page-limit'};
}

// Historical snapshots before 1.97.1 store a full object per observation.
// Keep new series compact in IndexedDB and in messages to the Hold worker.
export function historyRows(history,symbol,metric){
 const series=history?.series;
 if(!series)return history?.rows??[];
 const ratioCode=METRICS[metric][0];
 return series.dates.map((reportDate,i)=>({code:symbol,ratioCode,reportDate,value:series.values[i]}));
}

// History objects are immutable snapshots. A changed company, price, cutoff
// or history reference must not inherit stats from an earlier observation.
const windows=new WeakMap();
export function valuationWindows(history,symbol,metric,current,cutoff){
 const cached=history&&windows.get(history);
 if(cached?.symbol===symbol&&cached.metric===metric&&cached.current===current&&cached.cutoff===cutoff)
  return {...cached.stats};
 const rows=historyRows(history,symbol,metric);
 const clean=cleanHistory(rows,symbol,METRICS[metric][0]);
 const stats=Object.fromEntries([1,3,5,10].map(years=>[years,historyStats(rows,symbol,metric,current,years,cutoff,clean)]));
 if(history)windows.set(history,{symbol,metric,current,cutoff,stats});
 return {...stats};
}
