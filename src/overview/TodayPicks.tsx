import {useState} from 'react';
import {todayPicks} from './today-picks';
import type {TodaySignal} from './family-store';
import type {DetailReport} from './rule-detail';
import {ruleName} from './FamilyDetail';

const r=(v:number)=>`${v>0?'+':''}${v.toFixed(2)}R`;

export default function TodayPicks({detail,today,asOf,restricted,onOpen}:{detail:DetailReport;today:TodaySignal[];asOf:string;restricted:boolean;onOpen:(s:string)=>void}){
  const [all,setAll]=useState(false);
  const rows=todayPicks(detail.fits,today,all);
  return <>
    {restricted&&<p role="alert">Thị trường đang hạn chế mua mới. Danh sách này để theo dõi, không phải để mua ngay.</p>}
    <p>Mã có tín hiệu ở phiên {asOf}, đúng với chiến thuật từng có lãi trên chính mã đó trong trạng thái hiện tại.{' '}
      <label><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Hiện cả chiến thuật chưa ổn định</label></p>
    {rows.length?<ul className="hz-picks hz-fits">{rows.slice(0,40).map(row=><li key={row.symbol}>
      <button onClick={()=>onOpen(row.symbol)}>{row.symbol}</button>
      <span>{ruleName(row.best.key)}<br/><small>{row.best.n} lệnh, thắng {row.best.win.toFixed(0)}%{row.best.solid?' · ổn định':' · chưa ổn định'}{row.matches.length>1?`. Cùng báo: ${row.matches.slice(1).map(m=>ruleName(m.key)).join('; ')}`:''}</small></span>
      <b>{r(row.best.score)}</b></li>)}</ul>
      :<p>Phiên này không có mã nào khớp. Đứng ngoài cũng là một quyết định.</p>}
    <p><small>{rows.length} mã. Tín hiệu tính trên nến ngày đã đóng, vào lệnh sớm nhất ở phiên sau. Trước khi mua vẫn phải xem điểm cắt lỗ và cổng Scanner.</small></p>
  </>;
}
