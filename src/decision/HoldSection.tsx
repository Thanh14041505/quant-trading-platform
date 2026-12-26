import {useMemo,useState} from 'react';
import {price} from '../model';
import type {RecommendReport} from '../recommend/engine';
import type {HorizonRecord} from './horizons';
import {dailyHorizons} from './daily-view';

function List({title,rows,onOpen}:{title:string;rows:HorizonRecord[];onOpen:(s:string)=>void}){
 if(!rows.length)return null;
 return <><h4>{title} · {rows.length}</h4><div style={{overflowX:'auto'}}><table>
  <thead><tr><th>Mã</th><th>Quan sát</th><th>Giá</th><th>Vùng</th><th>Xem lại</th><th>Ghi chú</th></tr></thead>
  <tbody>{rows.slice(0,5).map(r=><tr key={r.symbol}><td><button type="button" className="ov-link" onClick={()=>onOpen(r.symbol)}>{r.symbol}</button></td>
   <td>{r.status==='IN_RANGE'?'Trong vùng':'Theo dõi'}</td><td>{price(r.evidence.price)}</td>
   <td>{r.zone?r.zone.map(price).join(' – '):'—'}</td><td>{price(r.stop)}</td><td>{r.reason}</td></tr>)}</tbody></table></div></>;
}
export function HoldSection({report,demo,onOpen,parent}:{report?:RecommendReport|null;demo:boolean;onOpen:(s:string)=>void;parent?:string}){
 const view=useMemo(()=>dailyHorizons(parent,report?.horizonRun,report?.missingFinancials??[]),[parent,report]);
 const [copied,setCopied]=useState('');
 if(demo)return <p>Hold và cổ tức chỉ tính trên dữ liệu thật.</p>;
 if(!view)return <p>Chờ hồ sơ Hold và cổ tức cùng phiên quét.</p>;
 async function copy(batch:string[]){
  try{await navigator.clipboard.writeText(batch.join(', '));setCopied('Đã chép '+batch.length+' mã.');}
  catch{setCopied(batch.join(', '));}
 }
 return <>
  <h3>Trung và dài hạn</h3>
  <p>Hồ sơ {view.revision} · tối đa 5 mã mỗi nhóm. Trong vùng chỉ là trạng thái theo dõi.</p>
  {report?.summary.strongBear&&<p className="warning">Thị trường giảm mạnh. Kiểm tra rủi ro trước khi giải ngân.</p>}
  <List title="Cổ tức" rows={view.income} onOpen={onOpen}/>
  <List title="Hold kỹ thuật và cơ bản" rows={view.value} onOpen={onOpen}/>
  <List title="Hold kỹ thuật" rows={view.technical} onOpen={onOpen}/>
  {!view.income.length&&!view.value.length&&!view.technical.length&&<p>Chưa có ứng viên hoặc thiếu dữ liệu. Xem độ phủ từng mục tiêu.</p>}
  {view.batches.map((batch,i)=><button type="button" key={i} className="button subtle" onClick={()=>void copy(batch)}>Chép {batch.length} mã cần tải cơ bản · lô {i+1}</button>)}
  <p role="status">{copied}</p>
 </>;
}
