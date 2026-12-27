import {useMemo,useState} from 'react';
import type {Feed} from '../model';
import type {ForwardSignal} from './forward';
import {compareExitHorizons,EXIT_HOLDS,EXIT_NAMES} from './exit-horizons';

const fmt=(value:number|null,unit:string)=>value==null?'Thiếu mẫu':value.toFixed(2)+unit;
export function ExitHorizons({records,feeds}:{records:readonly ForwardSignal[];feeds:Record<string,Feed>}){
 const [open,setOpen]=useState(false),[hold,setHold]=useState<number>(5);
 const result=useMemo(()=>open?compareExitHorizons(records,feeds,hold):null,[open,records,feeds,hold]);
 return <details onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>So cách thoát theo T+3, T+5, T+10, T+20</summary>
  <p>Giữ nguyên điểm vào, SL ban đầu, phí và quy tắc thanh toán của vé. ATR và MA chỉ xác nhận ở giá đóng, bán sớm nhất phiên sau. Mỗi dòng dùng chung tập lệnh đóng được theo cả ba cách.</p>
  <label>Kỳ giữ tối đa <select value={hold} onChange={e=>setHold(Number(e.target.value))}>
    {EXIT_HOLDS.map(n=><option key={n} value={n}>T+{n}</option>)}
  </select></label>
  {result&&<><p>{result.paired} lệnh đối chiếu · {result.noFill} không khớp · {result.missing} chưa đủ kết quả</p>
   <div className="table-scroll"><table><thead><tr><th>Cách thoát</th><th>Ròng trung bình</th><th>So TP1</th><th>Bán trễ</th></tr></thead>
    <tbody>{result.rows.map(row=><tr key={row.rule}><th scope="row">{EXIT_NAMES[row.rule]}</th>
     <td>{fmt(row.net,'%')}</td><td>{fmt(row.vsFixed,' đpt')}</td><td>{row.delayed}</td></tr>)}</tbody></table></div>
   {result.paired<30&&<p>Mẫu dưới 30 lệnh.</p>}</>}
 </details>;
}
