import {turnover} from './session-audit';
import {useMemo,useState} from 'react';
import type {RecommendReport} from '../recommend/engine';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import {hotSectors,topBuyers,FLOW_SESSIONS,type Buyer} from './flow-conclusion';

const bil=(v:number|null)=>v==null?'—':(v/1e9).toFixed(1);

import {vnDateFromUnix} from '../quant/dates';
import type {Feed} from '../model';
import type {ScanSnapshot} from './snapshot';

type Props={feeds:Record<string,Feed>;report?:RecommendReport|null;participants:readonly ParticipantHistoryRow[];asOf:string;
 marks:ReadonlyMap<string,string[]>;onOpen:(s:string)=>void;snapshot?:ScanSnapshot;benchmark?:Feed};

export function FlowSection({feeds,report,participants,asOf,marks,onOpen,snapshot,benchmark}:Props){
 const [period,change]=useState<5|10|20>(FLOW_SESSIONS);
 const [related,setRelated]=useState(false);
 const sectors=hotSectors(report?.sectorFlow);
 const data=useMemo(()=>{
  if(!snapshot?.cutoffICT||snapshot.asOf!==asOf||benchmark?.sessionDate!==asOf)return null;
  const calendar=benchmark.candles.map(c=>vnDateFromUnix(c.time));
  return topBuyers(participants,{calendar,scope:snapshot.scope,asOf,
   clock:Math.min(snapshot.observedAt,Date.parse(snapshot.cutoffICT))},marks,period);
 },[period,participants,asOf,marks,snapshot,benchmark]);
 const cell=(x:Buyer['f'])=><td>{bil(x.net)}<small>{x.covered}/{x.expected} · {x.sources.join(', ')||'Chưa rõ nguồn'} {x.reason}</small></td>;
 function activity(symbol:string){
  const a=data?.valid&&snapshot?turnover(feeds[symbol],data.dates,snapshot.observedAt):null;
  return <td>{bil(a?.matched??null)} / {a?.ratio==null?'—':a.ratio.toFixed(1)+'%'}</td>;
 }
 function group(title:string,rows:Buyer[]){
  const shown=rows.filter(b=>!related||b.marks.length);
  if(!shown.length)return null;
  return <details open={title==='Tổng dương'}><summary>{title} · {shown.length} mã</summary>
   <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Ngoại</th><th>Tự doanh</th><th>Tổng</th><th>Khớp (tỷ) / % thỏa thuận</th><th>Nhóm</th></tr></thead>
   <tbody>{shown.map(b=><tr key={b.symbol}><td><button type="button" className="ov-link" onClick={()=>onOpen(b.symbol)}>{b.symbol}</button></td>
    {cell(b.f)}{cell(b.p)}<td>{bil(b.total)}{b.both&&<small>Cả hai cùng mua</small>}</td>{activity(b.symbol)}<td>{b.marks.join(', ')||'—'}</td></tr>)}</tbody></table></div></details>;
 }
 return <>
  <h3>Dòng tiền</h3>
  <p>Ngành theo CMF và sức mạnh tương đối · {sectors.map(s=>s.name+' '+s.leaders.slice(0,3).join(', ')).join(' · ')||'Chưa có ngành dẫn dắt hoặc thiếu dữ liệu'}</p>
  <h4>Khối ngoại và tự doanh mua ròng {period} phiên</h4>
  <label>Kỳ đối chiếu <select value={period} onChange={e=>change(Number(e.target.value) as 5|10|20)}>{[5,10,20].map(n=><option key={n} value={n}>{n} phiên</option>)}</select></label>
  <details><summary>Luân chuyển toàn ngành · gồm cả ngành ngoài nhóm dẫn dắt</summary>
   <p>CMF và RS phản ánh giá và khối lượng. Giá trị mua ròng của tổ chức được tính riêng bên dưới.</p>
   {!report?.sectorFlow.length?<p>Chưa có dữ liệu ngành.</p>:report.sectorFlow.map(x=><p key={x.name}>{x.name} · {x.rotationState??'Thiếu trạng thái'} · {x.flowState??'Thiếu dòng tiền'} · {x.note} · {x.members} mã</p>)}
  </details>
  {!data?.valid?<p>Chưa đủ lịch VNINDEX hoặc thiếu phiên quét đồng bộ.</p>:<>
   <p>{data.dates[0]} – {asOf} · Tổ chức chốt 16h ICT · GTGD theo lúc quét · tỷ đồng · {data.all.length-data.partial.length-data.missing.length}/{data.all.length} mã đủ cả hai bên</p>
   {!data.buyers.length&&data.negative.length+data.flat.length>0&&<p>Không có tổng mua ròng dương trong nhóm đủ dữ liệu.</p>}
   <label><input type="checkbox" checked={related} onChange={e=>setRelated(e.target.checked)}/> Chỉ mã trong danh sách theo dõi của phiên</label>
   {group('Tổng dương',data.buyers)}{group('Tổng âm',data.negative)}{group('Tổng bằng 0',data.flat)}
   {group('Chỉ đủ một bên',data.partial)}{group('Thiếu cả hai bên',data.missing)}
  </>}
 </>;
}
