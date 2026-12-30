import {released} from '../hold/publication.mjs';
import {isFundFresh,atRatioDate,alignedValuation} from '../hold/fresh.mjs';
import {validPacket} from '../hold/calendar-packet';
import {usableQuote} from '../hold/dividends.mjs';

// Tách nguồn có trả lời khỏi việc có thể dùng con số tại ngày ra quyết định.
export function fieldHealth(scope,day,companies,packets,feeds){
 const fields=new Map();
 for(const symbol of scope){
  const b=companies[symbol], p=packets[symbol], f=feeds[symbol];
  const add=(field,raw,date,reason,source='Cơ bản',stamp=b?.fetchedAt)=>{
   if(!fields.has(field))fields.set(field,{field,source,raw:0,ready:0,missing:[],last:0});
   const row=fields.get(field);
   if(raw)row.raw++;
   if(reason)row.missing.push({symbol,date,reason});
   else row.ready++;
   if(Number.isFinite(stamp))row.last=Math.max(row.last,stamp);
  };
  for(const key of ['pe','pb']){
   const r=b?.ratios?.[key],q=r&&atRatioDate(b,f,day,key)?.quote;
   add(key.toUpperCase(),Number.isFinite(r?.value),r?.date,
    !Number.isFinite(r?.value)?'Thiếu chỉ tiêu':r.value<=0?'Không dương':
    !isFundFresh(r.date,day)?'Quá hạn hoặc sau phiên':
    q?.date!==r.date||!usableQuote(q,day)||!alignedValuation(f,day,r.date,q.price)?'Lệch giá gốc hoặc thiếu nến':'');
  }
  const period=b?.fiscalDetails;
  for(const key of ['roe','roa','roic','eps','profitGrowth','revenueGrowth','margin','debtEquity','cfoSales','cfoTTM','nim','npl','llr']){
   const names=key==='roe'||key==='roa'?[key,key+'4']:[key];
   const raw=names.some(k=>Number.isFinite(period?.values?.[k]));
   add(key.toUpperCase(),raw,period?.date,!period?'Chưa có báo cáo':
    names.some(k=>period.conflicts?.includes(k))?'Xung đột':!raw?'Thiếu hoặc không áp dụng cho ngành':
    !released(period,day)?'Chưa công bố hoặc chưa đủ độ trễ':'');
  }
  const ok=validPacket(p,day);
  add('Lịch quyền',Array.isArray(p?.rows),p?.asOf,ok?'':'Thiếu hoặc sai ngày kiểm tra','Cổ tức',p?.stamp);
  add('Mẫu số yield',!!p?.quote,p?.quote?.date,!ok?'Chưa có lịch':!usableQuote(p.quote,day)||p.quote.date!==day?'Thiếu giá gốc cùng phiên':'','Cổ tức',p?.stamp);
 }
 return [...fields.values()];
}
