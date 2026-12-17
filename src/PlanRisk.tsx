import {blendedRR} from './alpha/manage';
import {weightedPlan} from './position-policy';
import {solveEntry,bufferedStop} from './entry-pricing';
import {useState} from 'react';
import type {Settings,Ticket} from './model';
import {price,fmt} from './model';
import {ticketEntry} from './execution';
import {estimate,limitNames,priceIssue,priceDiagnostic,ticketEconomics} from './entry-pricing';

function PriceTrial({t,s}:{t:Ticket;s:Settings}){
 const p=t.pricing!;
 const [q,setQ]=useState(''),[stop,setStop]=useState(''),[target,setTarget]=useState('');
 const quote=q===''?p.quote:Number(q),sl=stop===''?t.sl:Number(stop),tp=target===''?t.tp1:Number(target);
 const e=priceDiagnostic(quote,sl,tp,t.minMove??0,s,p.rules);
 return <details>
  <summary>Thử giá mua, SL và TP1 · đồng/cp</summary>
  <p>Mặc định theo giá phiên. Thay đổi chỉ dùng cho phép thử, giữ nguyên kế hoạch và tín hiệu.</p>
  <div className="form-grid">
   <label className="form-field">Giá mua<input type="number" min="1" step="any" value={q} placeholder={String(p.quote)} onChange={ev=>setQ(ev.target.value)}/></label>
   <label className="form-field">SL<input type="number" min="1" step="any" value={stop} placeholder={String(+t.sl.toFixed(2))} onChange={ev=>setStop(ev.target.value)}/></label>
   <label className="form-field">TP1<input type="number" min="1" step="any" value={target} placeholder={String(+t.tp1.toFixed(2))} onChange={ev=>setTarget(ev.target.value)}/></label>
  </div>
  <div aria-live="polite">{e?<><p>R:R ròng {fmt(e.netRR,2)}× · lãi/lỗ tại TP1 {fmt(e.gain,0)} đ/cp · lỗ tại SL {fmt(e.risk,0)} đ/cp.</p>
   <p>{e.breakEven==null?'TP1 chưa bù chi phí.':`Cần thắng ${fmt(e.breakEven,1)}% để hòa vốn nếu chỉ thoát ở TP1 hoặc SL.`}</p>
   {e.tooWide?<p className="warning">SL vượt giới hạn. Tăng TP vẫn không đủ điều kiện mua.</p>:
    <p>Giá bán cần thiết để đủ biên và R:R là {fmt(e.requiredTarget,0)} đ. Đây là ngưỡng kiểm tra, không thay thế cản thực tế.</p>}</>:
    <p>Nhập SL dương, thấp hơn giá mua và TP1 cao hơn giá mua.</p>}</div>
  <button type="button" className="button subtle" onClick={()=>{setQ('');setStop('');setTarget('');}}>Trở về mốc ban đầu</button>
 </details>;
}

export function PlanRisk({t,s}:{t:Ticket;s:Settings}){
 const p=t.pricing;
 if(!p)return null;
 const {rules,atCap,atQuote,zone}=p;
 const second=t.tp2Zone&&!t.tp2Projected&&!t.tp2Conditional?t.tp2Zone.low:undefined;
 const split=zone?weightedPlan(t.shares,zone.high,t.sl,t.tp1,second,rules,s):null;
 const stops=[...new Set([p.structuralStop,t.sl,...[.25,.5].map(padAtr=>bufferedStop(p.structuralStop,t.minMove??0,p.quote,{...rules,padAtr,adaptive:false}))])];
 const stress=zone?estimate(zone.high,t.sl*.97,t.tp1,s,rules.board):null;
 return <div className="structure-summary">
  <b>{rules.board} · {rules.kind} · {s.planMode==='STRICT'?'Chặt':'Cân bằng'}</b>
  <p>Vùng kỹ thuật {price(t.low)}–{price(t.high)} · {zone?'giới hạn bởi '+limitNames[p.binding]:'chưa có vùng mua'}</p>
  <p>R:R ≥ {rules.rr}× · lãi ròng ≥ {rules.minNet}% · lỗ ròng ≤ {rules.maxLoss}% · SL ≤ {rules.maxAtr} ATR</p>
  {t.tp1Zone&&<p>Phản ứng tại TP1 · {t.tp1Zone.score==null?'chưa đủ dữ liệu':t.tp1Zone.score+'/100'} · {t.tp1Zone.labels.join(' + ')}</p>}
  {t.gapRisk&&<p>Rủi ro gap 3 phiên (P95) −{fmt(t.gapRisk.p95Pct,2)}% · {t.gapRisk.source==='EMPIRICAL'?'thực nghiệm':'ước lượng theo ATR'} · n={t.gapRisk.n} · giá stress {price(t.gapRisk.stressPrice)} · giảm cỡ lệnh {fmt(t.gapRisk.reduction,1)}%.</p>}
  {t.managed&&<p>TP1 {fmt(atCap?.netRR,2)}R · R:R hỗn hợp {t.managed.runnerR==null||!atCap?'chưa dùng':
    fmt(blendedRR(atCap.netRR,t.managed.partialPct/100,t.managed.runnerR),2)+'R'} · giả định phần còn lại {t.managed.runnerR??'chưa đủ bằng chứng'} · {t.managed.runnerRSource}</p>}
  {split&&<p>Chia {t.shares} CP · TP1 {split.first} · TP2 {split.next} · theo đỉnh {split.runner}. Nếu đạt các TP rồi bán phần dư tại SL gốc, R:R gộp {fmt(split.rr,2)}×.</p>}
  {t.tp1Zone&&<details><summary>So sánh đệm SL từ mốc vô hiệu {price(p.structuralStop)}</summary>
   {stops.filter(sl=>sl>0).map(sl=>{
    const v=solveEntry(t.low,t.high,sl,t.tp1,t.minMove??0,rules,s);
    return <p key={sl}>{sl===t.sl?'Đang dùng · ':''}SL {price(sl)} · {v.zone?'trần '+price(v.cap)+' · '+fmt(v.atCap?.netRR,2)+'R':'không đạt · '+limitNames[v.binding]}</p>;
   })}
  </details>}
  {atCap?<><p><b>Tại trần mua</b> {price(zone!.high)} · khớp dự kiến {price(atCap.fill)} · TP1 +{fmt(atCap.netGainPct,2)}% · SL −{fmt(atCap.netLossPct,2)}% · R:R {fmt(atCap.netRR,2)}×</p>
   {stress&&<p className="muted">Nếu bán thấp hơn SL 3% do gap, lỗ ước tính {fmt(stress.netLossPct,2)}% ({fmt(t.shares*stress.risk/1e6,2)} triệu đ). Lỗ thực tế có thể lớn hơn khi chưa được bán.</p>}</>:
   <p className="warning">{priceIssue(t)}</p>}
  <PriceTrial key={[p.quote,t.sl,t.tp1].join()} t={t} s={s}/>
  {atQuote&&<p>Tại giá phiên · tới {t.tp1Zone?'cản đầu':'mốc dự phóng'} {fmt(atQuote.netGainPct,2)}% ròng · tới SL −{fmt(atQuote.netLossPct,2)}% · R:R {fmt(atQuote.netRR,2)}×</p>}
 </div>;
}
