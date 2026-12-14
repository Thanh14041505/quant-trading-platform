import {released} from './publication.mjs';
import {today} from './catalog.mjs';
import {metricValue} from './engine.mjs';

const statusLabels={
 pending:'Chưa tới ngày công bố hoặc mốc 60 ngày',ready:'Có dữ liệu',preferred:'5 quý',fallback:'4 quý',stale:'Quá cũ',older:'Kỳ trước kỳ mới nhất',retained:'Giữ bản đã lưu',
 missing:'Nguồn không có bản ghi',conflict:'Nguồn có giá trị xung đột',error:'Lỗi tải',incomplete:'Chưa tải đủ trang',unknown:'Chưa xác minh',
};

export function metricAvailability(bundle,key,asOf=today()) {
 const ratio=bundle?.ratios?.[key],audit=bundle?.ratioAudit?.[key];
 const attempts=audit?.attempts??[];
 let status='unknown';
 if(ratio){
  const quarter=key==='roe'||key==='roa';
  if(metricValue(bundle,key,asOf)==null)status=quarter&&!released(ratio,asOf)?'pending':'stale';
  else if(audit?.state==='retained')status='retained';
  else if(quarter&&bundle.fiscalDate&&ratio.date<bundle.fiscalDate)status='older';
  else if(quarter&&ratio.ratioCode?.endsWith('AVG5Q'))status='preferred';
  else if(quarter&&ratio.ratioCode?.endsWith('AVG4Q'))status='fallback';
  else status='ready';
 }else if(audit&&audit.state in statusLabels)status=audit.state;
 const detail=attempts.filter(a=>['conflict','error','incomplete'].includes(a.state))
  .map(a=>`${a.ratioCode} ${a.requestedDate||a.date||''} · ${statusLabels[a.state]}${a.error?' · '+a.error:''}`);
 return {status,label:statusLabels[status],date:ratio?.date??null,ratioCode:ratio?.ratioCode??null,detail:[...new Set(detail)],attempts};
}

export function returnCoverage(symbols,companies,asOf=today()) {
 const rows=symbols.map(symbol=>({symbol,roe:metricAvailability(companies[symbol],'roe',asOf),roa:metricAvailability(companies[symbol],'roa',asOf)}));
 const fields=['roe','roa'].map(field=>{
  const counts=Object.fromEntries(Object.keys(statusLabels).map(k=>[k,0]));
  for(const row of rows)counts[row[field].status]++;
  return {name:field.toUpperCase(),counts,labels:statusLabels};
 });
 return {rows,fields};
}
