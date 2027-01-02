import {fiscalAvailability} from '../hold/publication.mjs';
import {livePolicy} from '../hold/sector-evidence.mjs';
import {sectorSignal} from '../cycle/sector.mjs';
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
export function tagQuality(recoveries,companies){
 return recoveries.map(r=>({...r,quality:pastQuality(r,companies?.[r.symbol])}));
}
export function qualityComparison(rows,h,phase,position,industry,strict){
 const list=rows.filter(r=>Number.isFinite(r.net[h])&&Number.isFinite(r.net[10])&&
  (!phase||phase===r.phase)&&(!position||position===r.family)&&(!industry||industry===r.industry));
 const kind=r=>strict&&r.quality.estimated?'missing':r.quality.kind;
 return ['pass','fail','missing'].map(key=>{
  const items=list.filter(r=>kind(r)===key),values=items.map(t=>t.net[h]);
  const n=items.length,avg=mean(values);
  return {key,items,n,blocks:new Set(items.map(r=>Math.floor(r.start/20))).size,estimated:items.filter(r=>r.quality.estimated).length,
   short:mean(items.map(r=>r.net[10])),avg,median:median(values),trimmed:n>1?(avg*n-Math.max(...values))/(n-1):null};
 });
}
