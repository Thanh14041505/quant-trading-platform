import {fiscalAvailability} from '../hold/publication.mjs';
import {livePolicy} from '../hold/sector-evidence.mjs';
import {sectorSignal} from '../cycle/sector.mjs';
import {cleanHistory,historyRows,historyStats} from '../hold/history.mjs';
import {METRICS} from '../hold/catalog.mjs';
import {median,mean} from '../research/market.mjs';

// Chỉ dùng chỉ tiêu thuộc chính quý đã có thể đọc trước ngày báo.
// Không dùng định giá, điểm chất lượng hay phân vị của phiên hiện tại.
export function pastQuality(row,company){
 const missing={kind:'missing',reason:'Thiếu báo cáo đã công bố'};
 if(!company||company.symbol!==row.symbol||company.partial)return missing;
 const profile=livePolicy(row.symbol,row.industry);
 if(!profile)return {...missing,reason:'Chưa xác định ngành'};
 const list=(company.fiscalPeriods??[]).filter(p=>{
  const available=fiscalAvailability(p);
  return available&&available<row.day&&Date.parse(row.day)-Date.parse(p.date)<=200*864e5;
 }).sort((a,b)=>b.date.localeCompare(a.date));
 const period=list[0];
 if(!period?.values||list[1]?.date===period.date)return missing;
 const inputs={...period.values};
 for(const k of period.conflicts??[])delete inputs[k];
 const signal=sectorSignal(profile,null,inputs);
 const info={date:period.date,available:fiscalAvailability(period),estimated:!(period.publicationDate||period.availableOn)};
 if(signal.quality==null||!Number.isFinite(signal.m))return {...info,kind:'missing',reason:signal.detail};
 return {...info,kind:signal.quality&&signal.m>0?'pass':'fail',
  reason:signal.quality&&signal.m<=0?'Động lượng kinh doanh không dương':signal.detail};
}
// Đọc multiple của chính nhà cung cấp. Không chia giá điều chỉnh cho EPS hay BVPS thô.
export function pastMultiple(r,company,cache=new Map()){
 const missing={band:'missing'};
 if(!company||company.partial||company.symbol!==r.symbol)return missing;
 const metric=livePolicy(r.symbol,r.industry)?.metric;
 if(!['pe','pb'].includes(metric))return missing;
 const ref=company.entryReference,h=company.history?.[metric];
 const saved=ref?.symbol===r.symbol&&ref.metric===metric?ref:null;
 let latest;
 for(const block of [h,saved]){
  if(!block||block.error||block.truncated)continue;
  if(!cache.has(block))cache.set(block,cleanHistory(historyRows(block,r.symbol,metric),r.symbol,METRICS[metric][0]));
  const clean=cache.get(block);
  const sample=clean.rows.findLast(v=>v.reportDate<r.day);
  if(!sample||!(sample.value>0)||Date.parse(r.day)-Date.parse(sample.reportDate)>7*864e5||
   clean.conflictDates.some(d=>d<r.day&&d>=sample.reportDate))continue;
  const stat=historyStats([],r.symbol,metric,sample.value,1,sample.reportDate,clean);
  if(!stat.ready||stat.conflicts)continue;
  if(latest&&sample.reportDate===latest.date&&sample.value!==latest.value)return missing;
  if(!latest||sample.reportDate>latest.date)latest={metric,date:sample.reportDate,value:sample.value,n:stat.n,
   ratio:sample.value/stat.median,band:sample.value<=.85*stat.median?'discount':'other'};
 }
 return latest??missing;
}
export function tagQuality(recoveries,companies){
 const cache=new Map();
 return recoveries.map(r=>({...r,quality:pastQuality(r,companies?.[r.symbol]),multiple:pastMultiple(r,companies?.[r.symbol],cache)}));
}
export function qualityComparison(rows,h,phase,position,industry,strict,valuation=''){
 const list=rows.filter(r=>Number.isFinite(r.net[h])&&Number.isFinite(r.net[10])&&
  (!valuation||valuation===r.multiple?.band)&&(!phase||phase===r.phase)&&(!position||position===r.family)&&(!industry||industry===r.industry));
 const kind=r=>strict&&r.quality.estimated?'missing':r.quality.kind;
 return ['pass','fail','missing'].map(key=>{
  const items=list.filter(r=>kind(r)===key),values=items.map(t=>t.net[h]);
  const n=items.length,avg=mean(values);
  return {key,items,n,blocks:new Set(items.map(r=>Math.floor(r.start/20))).size,estimated:items.filter(r=>r.quality.estimated).length,
   short:mean(items.map(r=>r.net[10])),avg,median:median(values),trimmed:n>1?(avg*n-Math.max(...values))/(n-1):null};
 });
}
