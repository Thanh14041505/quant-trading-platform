import {useState,useMemo} from 'react';
import {compete,attribution} from './coach.mjs';
import {vnd,band} from '../decision/InvestmentRead';
import {fmt} from '../edge/fit-store.mjs';
import {modelLimits} from '../portfolio/desktop-risk';
import './coach.css';

export function Priorities({book,near,onOpen}){
 const short=book.short.filter(p=>p.tier==='BUY'&&!p.frozen);
 const long=book.long.filter(p=>p.tier==='GOM'&&p.zone);
 const blocks=[['T+ có vé',short,'Chưa có vé mua hoặc thăm dò'],['Tích sản đủ vùng',long,'Chờ đủ biên và chất lượng'],['Còn một điều kiện',near,'Chưa có mã gần đạt']];
 return <div className="ql-today">{blocks.map(([title,rows,empty])=><div key={title}>
  <strong>{title} · {rows.length}</strong>
  {rows.length?rows.slice(0,3).map(p=><button key={p.symbol} onClick={()=>onOpen(p.symbol)} title={p.why??p.reason??p.next}>
   <b>{p.symbol}</b> {band(Array.isArray(p.zone)?p.zone:[p.zone.low,p.zone.high])}
   <small>{p.why??(p.tier==='GOM'?p.zoneFrom:'SL '+vnd(p.stop)+' đ · R:R '+fmt(p.rr,''))}</small>
  </button>):<p>{empty}</p>}
 </div>)}</div>;
}

export function Coach({book,portfolio,quotes,settings,storage,index,history,mode,revision,problem}){
 const [cash,set]=useState(''),[view,pick]=useState('methods');
 const allocation=cash!==''&&!problem&&compete(book,portfolio,quotes,settings,+cash);
 const stats=useMemo(()=>attribution(localStorage.getItem(storage)??'',book.day,history,index,mode,quotes),[storage,book.day,history,index,mode,quotes,revision]);
 const m=modelLimits;
 return <>
 <details><summary>So vé T+ theo tiền còn lại và rủi ro danh mục</summary>
  <div className="ql-line"><label>Tiền khả dụng đã xác nhận (đ)<input type="number" min="0" value={cash} onChange={e=>set(e.target.value)}/></label></div>
  <p>Vốn mô hình = tiền khả dụng + giá trị cổ phiếu trong sổ. Xét vé mới theo R:R giảm dần, giá trần vùng cộng phí. Tối đa {m.symbolPct}% / mã, {m.sectorPct}% / ngành, lỗ tới SL {m.totalRiskPct}% vốn, tổng đầu tư {vnd(m.maxInvestedVnd)} đ. Chưa tính gap vượt SL, dư nợ hoặc lệnh treo.</p>
  {!allocation?<p>Nhập tiền và kiểm tra giá, ngành, SL của vị thế hiện có.</p>:<>
   <p>{allocation.orders.length} vé · dư {vnd(allocation.cash)} đ · ngân sách rủi ro còn {vnd(allocation.risk)} đ</p>
   {allocation.orders.map(o=><p key={o.s}>{o.s} · {o.industry} · {o.qty} CP · {vnd(o.amount)} đ · lỗ tại SL {vnd(o.loss)} đ</p>)}
   <p>{allocation.skips.join(' · ')}</p>
  </>}
 </details>
 <details><summary>Hiệu quả thực hiện và hành vi · {stats.out?.length??0} lượt bán</summary>
  {stats.error?<p>{stats.error}</p>:<>
   <p>Lãi lỗ đã chốt sau phí sổ {vnd(stats.realized)} đ · không cộng cổ tức. Ghép {stats.matched} lượt mua với vé phiên liền trước đã ghi trước 9h · {stats.unknown} lượt chưa ghép. Phương pháp chỉ là đối chiếu với vé, ngành theo phân loại hiện tại.</p>
   <div className="ql-metrics">{[['Mua trên vùng',stats.chases],['Bán dưới SL',stats.below],['Chốt lãi dưới TP1',stats.early],['Ngày ≥ 4 lượt mua',stats.busy.length]].map(([k,n])=><span key={k}>{k}<b>{n}</b></span>)}</div>
   <p>Các trường hợp cần xem lại, có thể do khớp từng phần hoặc gap. Không đối chiếu SL và TP sau mua thêm hoặc nhận cổ phiếu thưởng.</p>
   <select aria-label="Nhóm kết quả thực hiện" value={view} onChange={e=>pick(e.target.value)}><option value="methods">Theo phương pháp</option><option value="sectors">Theo ngành</option><option value="symbols">Theo mã</option></select>
   {stats[view].map(r=><p key={r.label}>{r.label} · {r.n} lượt · {vnd(r.pnl)} đ · {fmt(r.pct)} trên vốn đã bán</p>)}
   {stats.busy.map(([d,n])=><p key={d}>{d} · {n} lượt mua</p>)}
  </>}
 </details>
 </>;
}
