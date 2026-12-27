import {useMemo,useState} from 'react';
import type {Feed} from '../model';
import {scoreForward,type ForwardSignal} from './forward';
import {FILTERS,filterStudy} from './filter-study';

const fmt=(value:number|null,unit:string)=>value==null?'Thiếu mẫu':value.toFixed(2)+unit;
export function FilterStudy({records,feeds,horizon}:{records:readonly ForwardSignal[];feeds:Record<string,Feed>;horizon:number}){
 const [open,setOpen]=useState(false);
 const report=useMemo(()=>open?filterStudy(records.flatMap(ticket=>{
  const result=scoreForward(ticket,feeds,horizon);
  return result.state==='CLOSED'?[{facts:ticket.filters,net:result.netPct}]:[];
 })):null,[open,records,feeds,horizon]);
 return <details onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Đóng góp của bộ lọc trong sổ Forward</summary>
  <p>Đo ròng trung bình ở kỳ đang chọn. Từng dòng bỏ một bộ lọc, giữ hai bộ lọc còn lại. Cờ lọc lấy từ lúc phát vé. Mẫu gồm vé đã phát và mô phỏng bán được.</p>
  {report&&<>
   <p>{report.known} lệnh đủ bằng chứng · {report.missing} lệnh thiếu cờ lúc phát · Bật cả ba {report.on} lệnh, ròng {fmt(report.baseline,'%')}.</p>
   <div className="table-scroll"><table><thead><tr><th>Bộ lọc bỏ</th><th>Mẫu khi bỏ</th><th>Mẫu thêm</th><th>Ròng khi bỏ</th><th>Bật cả ba − bỏ một</th></tr></thead>
    <tbody>{report.rows.map(row=><tr key={row.key}><th scope="row">{FILTERS[row.key]}</th>
     <td>{row.offCount}</td><td>{row.removed}</td><td>{fmt(row.off,'%')}</td><td>{fmt(row.delta,' đpt')}</td></tr>)}</tbody></table></div>
   {report.on<30&&<p>Mẫu bật cả ba bộ lọc dưới 30 lệnh.</p>}
  </>}
 </details>;
}
