import {useMemo,useState} from 'react';
import {marketNames} from './regime';
import {scannerRegime} from './scanner-regime';
import type {StudyReport} from './study';

const fmt=(value:number|null,unit:string)=>value==null?'Thiếu mẫu':value.toFixed(2)+unit;

export function ScannerRegime({report,horizon}:{report:StudyReport;horizon:number}){
 const [open,setOpen]=useState(false),[market,pick]=useState('ALL');
 const rows=useMemo(()=>open?scannerRegime(report.tickets??[],horizon,report.dates.last):[],[report,horizon,open]);
 const shown=rows.filter(row=>market==='ALL'||row.market===market);
 return <details className="lab-extra" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>Setup Scanner đã phát vé · Hiệu quả theo trạng thái</summary>
  <p>Nhóm theo setup và trạng thái thị trường ở phiên phát vé. Backtest dùng Scanner trên lịch sử cắt tại ngày tín hiệu và mô phỏng khớp lệnh sau đó.</p>
  <p>Cảnh báo khi ròng trung bình 90 ngày gần đây giảm ít nhất 0,50 điểm % so với giai đoạn trước. Mỗi giai đoạn cần 30 lệnh từ 5 phiên phát vé trở lên.</p>
  <label>Trạng thái <select value={market} onChange={event=>pick(event.target.value)}>
   <option value="ALL">Tất cả</option>{Object.entries(marketNames).map(([id,name])=><option value={id} key={id}>{name}</option>)}
  </select></label>
  {open&&(!shown.length?<p>Chưa có vé phù hợp ở kỳ này.</p>:
   <div className="table-scroll"><table><thead><tr><th>Setup · Nguồn</th><th>Thị trường</th><th>Đã đóng / vé</th>
    <th>Trước đó</th><th>90 ngày gần đây</th><th>Thay đổi</th><th>Cảnh báo</th></tr></thead>
    <tbody>{shown.map(row=><tr key={row.id}><th scope="row">{row.setup} · {row.source}</th>
     <td>{marketNames[row.market]??row.market}</td><td>{row.filled}/{row.total}</td>
     <td>{fmt(row.historical,'%')} · {row.oldN}</td><td>{fmt(row.recent,'%')} · {row.recentN}</td>
     <td>{fmt(row.gap,' đpt')}</td><td className={row.warning?'amber-text':undefined}>
      {row.warning?'Suy giảm':row.enough?'Chưa có cảnh báo':'Thiếu mẫu'}</td></tr>)}</tbody>
   </table></div>)}
 </details>;
}
