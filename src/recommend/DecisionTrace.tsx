import {estimate} from '../entry-pricing';
import {useState} from 'react';
import type {Analysis, Settings, Ticket} from '../model';
import {fmt} from '../model';
import {evidenceChecklist,ticketEntry, longTradeEconomics} from '../execution';
import {tradingCosts} from '../trading-costs';
import {recommendationTicket, type TplusExecution} from './engine';
import {GATE_LABELS} from './buy-audit';

const status = {READY:'Đủ điều kiện',PROBE:'Thăm dò',WAIT:'Chờ',BLOCKED:'Bị chặn'};
const currency = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
function limits(t:Ticket|null) {
 const zone=ticketEntry(t);
 if(!t)return 'Chưa có ticket';
 if(!zone)return 'Không còn vùng vào hợp lệ';
 return `${currency.format(zone.low)} – ${currency.format(zone.high)} đ · SL ${currency.format(t.sl)} · TP1 ${currency.format(t.tp1)}`;
}

function Estimate({ticket:t,settings:s}:{ticket:Ticket;settings:Settings}){
 const zone=ticketEntry(t);
 const [input,setInput]=useState('');
 if(!zone)return null;
 const quote=input===''?zone.high:Number(input);
 const priced=t.pricing?estimate(quote,t.sl,t.tp1,s,t.pricing.rules.board):null;
 const read=t.pricing?priced:longTradeEconomics(quote,t.sl,t.tp1,s);
 const {buyFactor,sellFactor}=tradingCosts(s);
 const valid=quote>=zone.low&&quote<=zone.high;
 return <details>
  <summary>Thử giá vào và kiểm tra chi phí trên 100 cổ phiếu</summary>
  <label>Giá giả định (đồng/cp) <input type="number" step="any" min="0" value={input}
   placeholder={String(zone.high)} onChange={e=>setInput(e.target.value)}/></label>
  <p>Mặc định dùng trần vùng vào. Trượt giá {s.slippage}% mỗi chiều, phí mua {s.buyFee}%, phí bán {s.sellFee}% và thuế bán {s.sellTax}% trên giá khớp.</p>
  <div aria-live="polite">{read?<><b>{valid?'Trong vùng giá':'Ngoài vùng giá'} · R:R ròng {fmt(read.netRR,3)}×</b>
   <p>Vốn {currency.format(100*(priced?.buy??quote*buyFactor))} đ · Lãi/lỗ tại TP1 {currency.format(100*(priced?.gain??(t.tp1*sellFactor-quote*buyFactor)))} đ · Rủi ro tới SL {currency.format(100*(priced?.risk??(quote*buyFactor-t.sl*sellFactor)))} đ</p></>:
   'Giá thử phải trên SL và dưới TP1.'}</div>
  <p>Phép thử giữ nguyên trạng thái, tín hiệu và ngân sách. Giá khớp khi có khoảng trống giá có thể khác dự kiến.</p>
 </details>;
}

export function DecisionTrace({a,execution,settings,mode}:{a:Analysis;execution?:TplusExecution;settings:Settings;mode:string}){
 const t=recommendationTicket(a,execution);
 const structure=execution?.source==='STRUCTURE'?execution.structure:undefined;
 const primary=a.playbooks.find(p=>p.id===a.primaryId);
 const check=primary&&evidenceChecklist(primary);
 const blocked=execution?.gates??[];
 const basis={RAW_OHLC:'Giá thô',ADJUSTED_OHLC:'Giá điều chỉnh',INDEX_RAW:'Điểm chỉ số',UNVERIFIED:'Chưa xác minh điều chỉnh'};
 return <details className="panel decision-trace" open={!!structure||!!execution&&execution.status!==execution.scannerStatus}>
  <summary>Đối chiếu quyết định · {a.row.symbol} · {mode==='demo'?'DEMO · ':''}Tín hiệu gốc {a.action} · T+ {execution?status[execution.status]:'Chưa đánh giá'}</summary>
  <p>{a.feed.source} · {a.feed.sessionDate} · {a.priceBasis?.provisional?'Nến tạm tính':'Nến đã đóng'} · {a.feed.priceBasis?basis[a.feed.priceBasis]:'Chưa ghi cơ sở giá'}</p>
  <p>Nguồn ticket {structure ? 'Cấu trúc' : a.row.tradePlan?.ticketSource??'—'} · Scanner loại {a.row.tradePlan?.rejectedTickets??0} phương án</p>
  {check&&<p>Scanner đạt {check.passed}/{check.total} điều kiện dẫn dắt và xác nhận. Tách riêng {primary?.evidence.filter(e=>e.role==='context').length} điều kiện bối cảnh.</p>}
  <div className="trace-columns">
   <div><b>Scanner · {primary?.name??'Chưa có thiết lập'}</b><p>{a.reason}</p><strong>{limits(a.ticket)}</strong></div>
   <div><b>Khuyến nghị T+ · {structure?.formation.name??'Bộ lọc Focus'}</b>
    {structure&&<p>Ưu tiên ticket cấu trúc riêng. {structure.reason}</p>}
    {blocked.length>0?<ul>{blocked.map((g,i)=><li key={i}>{GATE_LABELS[g.id]} · {g.detail}</li>)}</ul>:
     <p>{execution?.status==='READY'||execution?.status==='PROBE'?'Đạt các kiểm tra T+ tại thời điểm phân tích.':a.reason}</p>}
    <strong>{limits(t)}</strong></div>
  </div>
  <p>{structure?.trigger??primary?.trigger} {t?.invalidation}</p>
  {t&&<Estimate ticket={t} settings={settings}/>}
 </details>;
}
