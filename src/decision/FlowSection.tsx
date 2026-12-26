import {Compact,Tag,Meter} from "./Compact";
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
   // Đây là bảng hiển thị: dùng mọi dữ liệu đã tải, giống workspace Ngoại & tự doanh.
   // Không chặn ở mốc 16h vì dữ liệu tải sau đó sẽ bị loại hết. Quyết định phiên vẫn khóa riêng.
   clock:Date.now()},marks,period);
 },[period,participants,asOf,marks,snapshot,benchmark]);
 const flows=report?.sectorFlow??[];
 const labels:Record<string,string>={LEADING:'Dẫn dắt',IMPROVING:'Cải thiện',WEAKENING:'Suy yếu',LAGGING:'Tụt hậu'};
 const tone=(state:string|null)=>state==='LEADING'?'mint':state==='WEAKENING'?'gold':state==='LAGGING'?'red':'sky';
 const state=(s:string|null)=>s?<Tag tone={tone(s)}>{labels[s]??s}</Tag>:'—';
 const rsMax=Math.max(1,...flows.map(s=>Math.abs(s.rs??0)));
 const groups=data?.valid?[
  {label:'Mua ròng',tone:'mint',items:data.buyers},{label:'Bán ròng',tone:'red',items:data.negative},
  {label:'Cân bằng',tone:'sky',items:data.flat},{label:'Đủ một bên',tone:'gold',items:data.partial},
  {label:'Thiếu cả hai bên',tone:'lilac',items:data.missing}
 ].map(g=>({...g,items:g.items.filter(b=>!related||b.marks.length)})):[];
 const largest=Math.max(1,...groups.flatMap(g=>g.items.map(b=>Math.abs(b.total??0))));
 const cell=(x:Buyer['f'])=><td><span style={{color:x.net==null?'#a4b7cd':x.net>0?'#57e4bd':x.net<0?'#ff899a':'inherit'}}>{bil(x.net)}</span>
  <details><summary>{x.covered}/{x.expected} phiên</summary><small>{x.sources.join(', ')||'Chưa rõ nguồn'}</small>
  <small style={{maxWidth:180,whiteSpace:'normal'}}>{x.reason}</small></details></td>;
 return <>
  <h3>Dòng tiền ngành</h3>
  <div className="ql-line">{sectors.length?sectors.map(s=><div key={s.name}><Tag tone="mint">{s.name}</Tag> {s.leaders.slice(0,3).map(code=><button className="ov-link" key={code} onClick={()=>onOpen(code)}>{code}</button>)}</div>):'Chưa có ngành dẫn dắt hoặc thiếu dữ liệu'}</div>
  {flows.length>0&&<>
   <Compact name="luân chuyển ngành" identify={s=>s.name+' '+s.leaders.join(' ')}
    groups={[...new Set(flows.map(s=>s.rotationState))].map(k=>({label:k?labels[k]??k:'Thiếu dữ liệu',tone:tone(k),items:flows.filter(s=>s.rotationState===k)}))}>
    {page=><table><thead><tr><th>Ngành</th><th>Luân chuyển</th><th>RS (%)</th><th>CMF</th><th>Dòng tiền</th><th>Số mã</th></tr></thead>
    <tbody>{page.map(s=><tr key={s.name}><td className="ql-text"><details><summary>{s.name}</summary>{s.note}</details></td>
    <td>{state(s.rotationState)}</td><td><Meter value={s.rs} max={rsMax}/></td><td><Meter value={s.flow} max={1}/></td>
    <td>{state(s.flowState)}</td><td>{s.members}</td></tr>)}</tbody></table>}
   </Compact>
   <details><summary>Cách đọc RS và CMF</summary>RS so sức mạnh giá với VNINDEX. CMF ước lượng áp lực mua bán từ giá và khối lượng. Thanh bên phải là dương, bên trái là âm. Dấu — là thiếu dữ liệu. Giá trị mua ròng của tổ chức được tính riêng.</details>
  </>}
  <div className="ql-line"><h4>Khối ngoại và tự doanh</h4>
   {[5,10,20].map(n=><button key={n} aria-pressed={period===n} onClick={()=>change(n as 5|10|20)}>{n} phiên</button>)}</div>
  {!data?.valid?<p>Chưa đủ lịch VNINDEX hoặc thiếu phiên quét đồng bộ.</p>:<>
   <p>{data.dates[0]} – {asOf} · Theo dữ liệu đã tải · Đơn vị tỷ đồng <Tag>{data.all.length-data.partial.length-data.missing.length}/{data.all.length} mã đủ hai bên</Tag></p>
   <label><input type="checkbox" checked={related} onChange={e=>setRelated(e.target.checked)}/> Chỉ mã trong danh sách theo dõi của phiên</label>
   <Compact key={period+String(related)} groups={groups} name="giao dịch tổ chức" identify={b=>b.symbol+' '+b.marks.join(' ')}>
    {page=><table><thead><tr><th>Mã</th><th>Ngoại</th><th>Tự doanh</th><th>Tổng ròng</th><th>Khớp / % thỏa thuận</th><th>Nhóm</th></tr></thead>
    <tbody>{page.map(b=>{
     const a=snapshot?turnover(feeds[b.symbol],data.dates,snapshot.observedAt):null;
     return <tr key={b.symbol}><td><button className="ov-link" onClick={()=>onOpen(b.symbol)}>{b.symbol}</button></td>
     {cell(b.f)}{cell(b.p)}<td><Meter value={b.total==null?null:b.total/1e9} max={largest/1e9}/>{b.both&&<small>Cả hai cùng mua</small>}</td>
     <td>{bil(a?.matched??null)} / {a?.ratio==null?'—':a.ratio.toFixed(1)+'%'}</td>
     <td className="ql-text">{b.marks.map(m=><Tag key={m} tone={m==='Bị khoá'?'red':'sky'}>{m}</Tag>)}</td></tr>;
    })}</tbody></table>}
   </Compact>
  </>}
 </>;
}
