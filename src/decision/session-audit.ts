import {numericFact,reportRevision} from './facts';
import type {Feed,Settings} from '../model';
import {venueAt} from '../quant/venue-history';
import {transferred} from '../quant/hnx-transfer';
import {vnDateFromUnix} from '../quant/dates';
import {matchedRows,matchedMetric} from '../workspace/matched-activity';
import type {ScanSnapshot} from './snapshot';

// Chỉ đọc dữ kiện cùng phiên. Thiếu giá tham chiếu không cho phép suy ra giá khớp.
export function sessionAudit(s:ScanSnapshot,feeds:Record<string,Feed>,settings:Settings){
 const rows=s.scope.map(symbol=>{
  const f=feeds[symbol],last=f?.candles.at(-1);
  const manual=settings.boardOverrides?.split(/[;\n]/).map(x=>x.toUpperCase().split(',').map(v=>v.trim())).find(x=>x[0]===symbol)?.[1];
  const reported=manual==='HNX'||manual==='HOSE'||manual==='UPCOM'?manual:settings.autoBoards?.[symbol];
  const v=venueAt(symbol,s.asOf??'',{reported});
  const status=!s.asOf||!s.cutoffICT||s.observedAt<Date.parse(s.cutoffICT)?'PENDING':
   v.state==='SUSPENDED'||v.state==='CLOSED'?'NA':v.state==='CONFLICT'?'CONFLICT':
   !last||!f?'MISSING':!Number.isFinite(f.fetchedAt)||f.fetchedAt>s.observedAt||!(last.close>0)?'ERROR':
   f.sessionDate!==s.asOf||vnDateFromUnix(last.time)!==s.asOf?'STALE':last.volume===0?'NA':!(last.volume>0)?'ERROR':undefined;
  const price=numericFact(last?.close,{session:f?.sessionDate,source:f?.source??'',unit:'VND',observedAt:f?.fetchedAt},status);
  return {symbol,price,venue:transferred.has(symbol)?v:null};
 });
 return {rows,revision:reportRevision(s.runId,'PRICE-CHECK-1',rows.map(r=>r.price))};
}
export function turnover(f:Feed|undefined,dates:string[],clock:number){
 if(!dates.length||!f?.activity||!(f.activity.fetchedAt<=clock))return null;
 const byDay=matchedRows(f.activity,dates);
 let matched=0,put=0;
 for(const day of dates){
  const row=byDay.get(day),m=matchedMetric(row,'matchedValue'),p=row?.putThroughValue;
  if(m==null)return null;
  matched+=m;put+=p!=null&&Number.isFinite(p)&&p>=0?p:NaN;
 }
 return {matched,ratio:matched+put>0?100*put/(matched+put):null};
}
