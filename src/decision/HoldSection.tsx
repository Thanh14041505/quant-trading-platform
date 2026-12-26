import {Compact,Tag,Note} from './Compact';
import {useMemo,useState} from 'react';
import {price} from '../model';
import type {RecommendReport} from '../recommend/engine';
import type {HorizonRecord} from './horizons';
import {dailyHorizons} from './daily-view';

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
  <p>Hồ sơ {view.revision} · 5 dòng mỗi trang. Trong vùng chỉ là trạng thái theo dõi.</p>
  {report?.summary.strongBear&&<p className="warning">Thị trường giảm mạnh. Kiểm tra rủi ro trước khi giải ngân.</p>}
  {!!(view.income.length+view.value.length+view.technical.length)&&<Compact name="trung và dài hạn"
   identify={r=>r.symbol+' '+r.reason+' '+(r.status==='IN_RANGE'?'Trong vùng':'Theo dõi')}
   groups={[{label:'Hold kỹ thuật',tone:'sky',items:view.technical},{label:'Hold kết hợp',tone:'lilac',items:view.value},{label:'Cổ tức',tone:'mint',items:view.income}]}>
   {page=><table><thead><tr><th>Mã</th><th>Quan sát</th><th>Giá</th><th>Vùng</th><th>Xem lại</th><th>Lợi suất</th><th className="ql-text">Ghi chú</th></tr></thead>
   <tbody>{page.map(r=><tr key={r.horizon+r.symbol}><td><button className="ov-link" onClick={()=>onOpen(r.symbol)}>{r.symbol}</button>
   <small>{r.horizon==='INCOME'?'Cổ tức':r.horizon==='HOLD_VALUE'?'Kết hợp':'Kỹ thuật'}</small></td>
   <td>{r.status==='IN_RANGE'?<Tag tone="mint">Trong vùng</Tag>:<Tag>Theo dõi</Tag>}</td><td>{price(r.evidence.price)}</td>
   <td>{r.zone?.map(price).join(' – ')??'—'}</td><td>{price(r.stop)}</td><td>{r.evidence.yieldPct==null?'—':r.evidence.yieldPct.toFixed(2)+'%'}</td>
   <td className="ql-text"><Note text={r.reason}/></td></tr>)}</tbody></table>}
  </Compact>}
  {!view.income.length&&!view.value.length&&!view.technical.length&&<p>Chưa có ứng viên hoặc thiếu dữ liệu. Xem độ phủ từng mục tiêu.</p>}
  {view.batches.map((batch,i)=><button type="button" key={i} className="button subtle" onClick={()=>void copy(batch)}>Chép {batch.length} mã cần tải cơ bản · lô {i+1}</button>)}
  <p role="status">{copied}</p>
 </>;
}
