import type {Settings,Ticket} from './model';
import {price,fmt} from './model';
import {ticketEntry} from './execution';
import {estimate,limitNames,priceIssue,priceDiagnostic,ticketEconomics} from './entry-pricing';

export function PlanCells({t,s}:{t:Ticket|null;s:Settings}){
 const z=ticketEntry(t),e=t&&z?ticketEconomics(t,z.high,s):null;
 return <>
  <td className="mono">{z?<>{price(z.low)}<small>– {price(z.high)}</small></>:t?
   <><b>Chưa có vùng mua</b><small>{t.pricing?limitNames[t.pricing.binding]:'Chưa đủ biên'}</small></>:'—'}</td>
  <td className="mono negative">{price(z?t?.sl:null)}</td>
  <td className="mono">{z&&t?<>{price(t.tp1)}<small>{t.tp2Projected?'Dự phóng ':''}{price(t.tp2)}</small></>:
   t?.tp1Zone?<small>Cản {price(t.tp1)}</small>:'—'}</td>
  <td className="mono"><b>{e?fmt(e.netRR,2)+'× tại trần':'—'}</b>
   {t?.netRRNow!=null&&<small>{fmt(t.netRRNow,2)}× tại giá phiên</small>}</td>
 </>;
}

export function PlaybookPrice({t}:{t:Ticket}){
 const z=ticketEntry(t);
 return <div className="candidate-levels">
  {z?<><span>Vùng mua {price(z.low)}–{price(z.high)}</span><span>SL {price(t.sl)}</span>
   <span>TP1 {price(t.tp1)} · TP2 {price(t.tp2)}{t.tp2Projected?' dự phóng':''}</span></>:
   <span>Chưa có vùng mua · {priceIssue(t)??'Kiểm tra lại điều kiện giá'}</span>}
  <span>R:R tại giá phiên {fmt(t.netRRNow,2)}× · cần ≥{t.requiredRR??'—'}</span>
 </div>;
}
