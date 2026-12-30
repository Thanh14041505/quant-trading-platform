import {released} from '../hold/publication.mjs';
import {fieldHealth} from './field-health.mjs';
import {vnDateFromUnix} from '../quant/dates';
import {sessionClose} from '../session-clock.mjs';
import {boardFor} from '../entry-pricing';
import {validPacket} from '../hold/calendar-packet';

export const warehouse='quantlens-close-v1';
// Giá dự phòng có thể trộn chuỗi gốc và điều chỉnh khi chia cổ tức.
// Chỉ loại khỏi nghiên cứu tự động, không thay đổi Scanner hay cổng giao dịch.
export function verifiedQuotes(quotes,feeds){
 const included=[],unverified=[];
 for(const q of quotes){
  if(feeds[q.symbol]?.priceBasis==='ADJUSTED_OHLC')included.push(q);
  else unverified.push(q.symbol);
 }
 return {included,unverified};
}
export function diagnostics(scope,rows,feeds,day){
 const index=new Map(scope.map(symbol=>[symbol,[]]));
 for(const row of rows)for(const m of row.missing)index.get(m.symbol)?.push({...m,field:row.field});
 return scope.map(symbol=>{
  const gaps=index.get(symbol),f=feeds[symbol];
  const priceOk=f?.sessionDate===day&&f?.fetchedAt>=sessionClose(day);
  const conflicts=gaps.filter(g=>/Xung đột|Lệch giá/.test(g.reason));
  const ready=rows.length-gaps.length;
  return {symbol,ready,priceOk,conflicts,gaps,status:!priceOk?'Kiểm tra giá':conflicts.length?'Đối chiếu nguồn':f.priceBasis!=='ADJUSTED_OHLC'?'Chưa xác minh điều chỉnh':ready===0?'Thiếu toàn bộ':gaps.length?'Còn trống':'Đủ trường'};
 }).sort((a,b)=>+a.priceOk-+b.priceOk||b.conflicts.length-a.conflicts.length||a.ready-b.ready);
}
// Ảnh dữ liệu đã biết khi chạy. Chỉ tham chiếu quyết định gốc, không phát vé riêng.
export function snapshot(run,companies,packets,feeds,membership,settings,observedAt=Date.now()){
 const {asOf:day,mode,scope,cutoffICT}=run.snapshot;
 if(mode!=='live'||day!==vnDateFromUnix(observedAt/1000)||observedAt<sessionClose(day)||
  !cutoffICT||!(run.snapshot.observedAt>=Date.parse(cutoffICT))||run.snapshot.observedAt>observedAt||
  feeds.VNINDEX?.sessionDate!==day||!(feeds.VNINDEX.fetchedAt>=sessionClose(day)))return null;
 const fields=fieldHealth(scope,day,companies,packets,feeds);
 const rows=diagnostics(scope,fields,feeds,day).map(({symbol,ready,priceOk,status})=>{
  const b=companies[symbol],p=packets[symbol],f=feeds[symbol],period=b?.fiscalDetails;
  const ratios=Object.fromEntries(['pe','pb'].map(k=>{
   const r=b?.ratios?.[k];
   return [k,fields.find(row=>row.field===k.toUpperCase()).missing.some(m=>m.symbol===symbol)?null:{date:r.date,value:r.value}];
  }));
  const published=released(period,day)?{date:period.date,publicationDate:period.publicationDate,values:period.values,conflicts:period.conflicts}:null;
  return {symbol,ready,status,board:boardFor(settings,symbol,day),industry:membership[symbol]??null,
   price:priceOk?f.candles?.at(-1):null,source:f?.source,basis:f?.priceBasis,ratios,published,
   calendar:validPacket(p,day)&&p.asOf<=day?{asOf:p.asOf,rows:p.rows}:null};
 });
 return {id:day+'|'+run.id,observedAt,day,decision:run.id,rows};
}

// Dữ liệu tổ chức và báo cáo có thể tạo revision mới trong lúc worker đang tính.
export function closingRevision(original,current){
 const a=original.snapshot,b=current?.snapshot;
 if(!b||b.runId!==current.id||b.mode!=='live'||a.asOf!==b.asOf||a.universeId!==b.universeId||
  a.sourceVersions.prices!==b.sourceVersions.prices||a.settingsKey!==b.settingsKey||
  a.membershipVersion!==b.membershipVersion||a.observedAt>b.observedAt)throw Error('Phiên, rổ, giá hoặc cấu hình đã đổi. Chạy lại để lưu đúng quyết định.');
 return current;
}
