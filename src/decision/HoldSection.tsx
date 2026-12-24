import {useMemo,useState} from 'react';
import {price} from '../model';
import type {RecommendReport} from '../recommend/engine';
import {holdConclusion,type HoldRow} from './hold-conclusion';

function List({title,rows,onOpen}:{title:string;rows:HoldRow[];onOpen:(s:string)=>void}){
 if(!rows.length)return null;
 return <><h4>{title}</h4><div style={{overflowX:'auto'}}><table>
  <thead><tr><th>Mã</th><th>Trạng thái</th><th>Giá</th><th>Vùng gom</th><th>Mốc vô hiệu</th><th>Ghi chú</th></tr></thead>
  <tbody>{rows.map(r=><tr key={r.symbol}><td><button type="button" className="ov-link" onClick={()=>onOpen(r.symbol)}>{r.symbol}</button></td>
   <td><strong>{r.status}</strong></td><td>{price(r.price)}</td><td>{r.zone?price(r.zone[0])+' – '+price(r.zone[1]):'—'}</td>
   <td>{r.stop?price(r.stop):'—'}</td><td>{r.why}</td></tr>)}</tbody></table></div></>;
}

export function HoldSection({report,demo,onOpen}:{report?:RecommendReport|null;demo:boolean;onOpen:(s:string)=>void}){
 const c=useMemo(()=>report&&holdConclusion(report),[report]);
 const [copied,setCopied]=useState('');
 if(demo)return <p>Hold và cổ tức chỉ tính trên dữ liệu thật.</p>;
 if(!c)return <p>Đang lập danh sách Hold và cổ tức…</p>;
 const none=!c.income.length&&!c.hold.length&&!c.waiting.length;
 // Chỉ chép mã đang cần xét (tối đa 50 mỗi lượt tải), thay vì phải tải cơ bản cho cả rổ.
 const needed=[...new Set([...report!.technicalHold,...report!.holdWatch,...report!.hold].map(p=>p.symbol))].slice(0,50);
 const copy=()=>navigator.clipboard.writeText(needed.join(', '))
  .then(()=>setCopied('Đã chép. Dán vào ô mã trong mục Bổ sung cơ bản.'),()=>setCopied(needed.join(', ')));
 return <>
  <h3>Trung và dài hạn</h3>
  {report!.summary.strongBear&&<p className="warning">Thị trường giảm mạnh: nếu gom thì chia nhỏ, thăm dò ở vùng nền; không giải ngân một lần.</p>}
  <List title="Gom cổ tức" rows={c.income} onOpen={onOpen}/>
  <List title="Hold: đạt kỹ thuật và cơ bản" rows={c.hold} onOpen={onOpen}/>
  <List title="Chờ định giá rẻ hơn" rows={c.waiting} onOpen={onOpen}/>
  {none&&<p>Chưa có mã đạt cả kỹ thuật lẫn cơ bản.</p>}
  <List title="Chỉ đạt kỹ thuật, CHƯA kiểm tra được cơ bản" rows={c.technicalOnly} onOpen={onOpen}/>
  {c.missingFinancials>0&&<p>{c.missingFinancials} mã thiếu dữ liệu tài chính. Mở "Bổ sung cơ bản, cổ tức và giao dịch" để tải rồi xem lại.</p>}
  {needed.length>0&&<p><button type="button" className="button subtle" onClick={()=>void copy()}>Chép {needed.length} mã cần tải cơ bản</button> {copied}</p>}
 </>;
}
