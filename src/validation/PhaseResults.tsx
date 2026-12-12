import {useState} from 'react';
import {wyckoffBiasLabel} from '../strategy-lab/wyckoff-display';
import {summarizePhases,type PhaseSample} from './phase-history';
import {segmentNames,type Horizon,type Segment} from './statistics';

const fmt=(n:number|null)=>n==null?'—':n.toFixed(2);
const names:Record<string,string>={EXPIRED:'Hết hạn',INVALIDATED:'Vô hiệu',PENDING:'Chờ',BOUNDARY:'Qua tập',
 UNCHANGED:'Chưa chuyển',CONFIRMED:'Xác nhận',MISSING:'Thiếu giá',NO_TRADE:'Không giao dịch',LOST:'Mất dấu'};
export function PhaseResults({data,horizon,segment}:{data:PhaseSample[];horizon:Horizon;segment:Segment}){
 const [tier,setTier]=useState(''),[selected,select]=useState('');
 const rows=summarizePhases(data.filter(r=>r.segment===segment&&(r.kind==='VSA'||r.horizon===horizon)&&(!tier||r.tier===tier)));
 const active=rows.find(r=>r.key===selected);
 return <details className="lab-extra">
  <summary>Wyckoff và VSA · chuyển pha trong {horizon} phiên · {segmentNames[segment]}</summary>
  <div className="validation-fields"><label>Khối lượng tại ngày ghi nhận so với trung vị 20 phiên trước
   <select value={tier} onChange={e=>setTier(e.target.value)}><option value="">Tất cả</option>
    <option value="LOW">Thấp ≤ 0,75×</option><option value="NORMAL">Bình thường</option>
    <option value="HIGH">Cao từ 1,25× đến dưới 1,8×</option><option value="ULTRA">Đột biến ≥ 1,8×</option>
   </select></label></div>
  <p>Pha tính lần chuyển đầu tiên cùng chu kỳ, kể cả B đi thẳng tới D. Sự kiện đo khả năng đi tới mốc sau mũi tên. VSA luôn xét xác nhận trong 5 phiên. Mỗi mốc chỉ ghi vào ngày đủ bằng chứng.</p>
  <p>Tỷ lệ và thời gian chờ lần lượt tính trên các lượt đủ kỳ và các lượt chuyển thành công. Lợi suất giả định mua phiên kế tiếp trên toàn bộ lượt đủ kỳ, kể cả phân phối. Chọn hàng để đọc từng lượt.</p>
  {!rows.length?<p>Chưa có mốc phù hợp.</p>:<div className="table-scroll"><table><thead><tr>
   {['Mốc','Bối cảnh','Đủ / tổng','Đã tới','Tỷ lệ %','Chờ TB','Vô hiệu','Hết hạn','Chưa chuyển','Thiếu','Qua tập','Chờ kỳ','Ròng %','So chỉ số (đpt)'].map(x=><th key={x}>{x}</th>)}
  </tr></thead><tbody>{rows.map(r=><tr key={r.key} className={active===r?'picked':''}>
   <td><button aria-pressed={active===r} onClick={()=>select(active===r?'':r.key)}>{r.first.kind} {r.first.label}</button></td>
   <td>{wyckoffBiasLabel(r.first.bias)}</td><td>{r.n}/{r.total}</td>
   <td>{r.targets.map(x=>(names[x.t]??x.t)+' ×'+x.count).join(', ')||'—'}</td>
   <td>{fmt(r.rate)}</td><td>{fmt(r.delay)}</td><td>{r.failed}</td><td>{r.expired}</td><td>{r.same}</td>
   <td>{r.missing}</td><td>{r.boundary}</td><td>{r.pending}</td><td>{fmt(r.mean)}</td><td>{fmt(r.excess)}</td>
  </tr>)}</tbody></table></div>}
  {active&&<><p>{active.first.label} · tối đa 50 lượt mới nhất. Mẫu nhỏ cần đối chiếu thêm lịch sử.</p>
   <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Biết từ</th><th>RVOL</th><th>Kết quả</th><th>Phiên chờ</th><th>Ròng %</th></tr></thead>
    <tbody>{active.list.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50).map(r=><tr key={r.symbol+r.date}>
     <td>{r.symbol}</td><td>{r.date}</td><td>{fmt(r.rvol)}</td><td>{names[r.outcome]??r.outcome}</td>
     <td>{r.delay??'—'}</td><td>{fmt(r.net)}</td></tr>)}</tbody></table></div></>}
 </details>;
}
