import {Compact,Tag,Meter} from "./Compact";
import {turnover} from './session-audit';
import {useMemo,useState} from 'react';
import type {RecommendReport} from '../recommend/engine';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import {hotSectors} from './flow-conclusion';

const bil=(v:number|null)=>v==null?'—':(v/1e9).toFixed(1);

import {displayHistory,displayRows,billions,type DisplayWindow} from '../institutional/display';
import {participantCalendar,PARTICIPANT_PERIODS,type ParticipantPeriod,type ParticipantActorWindow} from '../institutional/participant-history';
import {PARTICIPANT_GROUP_LABELS} from '../institutional/ParticipantMatrix';
import type {Feed} from '../model';
import type {ScanSnapshot} from './snapshot';

type Props={display?:DisplayWindow;scope?:string[];feeds:Record<string,Feed>;report?:RecommendReport|null;participants:readonly ParticipantHistoryRow[];asOf:string;
 marks:ReadonlyMap<string,string[]>;onOpen:(s:string)=>void;snapshot?:ScanSnapshot;benchmark?:Feed};

export function FlowSection({display,scope,feeds,report,participants,asOf,marks,onOpen,snapshot,benchmark}:Props){
 const [local,setLocal]=useState<ParticipantPeriod>(5),[localDay,setLocalDay]=useState('');
 const {period,setPeriod,day,setDay}=display??{period:local,setPeriod:setLocal,day:localDay,setDay:setLocalDay};
 const [related,setRelated]=useState(false);
 const sectors=hotSectors(report?.sectorFlow);
 const calendar=useMemo(()=>participantCalendar(benchmark),[benchmark]);
 const history=useMemo(()=>displayHistory({calendar,rows:participants,symbols:scope??snapshot?.scope??[],asOf:day}),
  [calendar,participants,scope,snapshot?.scope,day]);
 const data=history.windows[period],totals=history.scope.windows[period];
 const rows=displayRows(history,period);
 const flows=report?.sectorFlow??[];
 const labels:Record<string,string>={LEADING:'Dẫn dắt',IMPROVING:'Cải thiện',WEAKENING:'Suy yếu',LAGGING:'Tụt hậu'};
 const tone=(state:string|null)=>state==='LEADING'?'mint':state==='WEAKENING'?'gold':state==='LAGGING'?'red':'sky';
 const state=(s:string|null)=>s?<Tag tone={tone(s)}>{labels[s]??s}</Tag>:'—';
 const rsMax=Math.max(1,...flows.map(s=>Math.abs(s.rs??0)));
 const tones={BOTH_BUY:'mint',BOTH_SELL:'red',FOREIGN_BUY_PROPRIETARY_SELL:'gold',FOREIGN_SELL_PROPRIETARY_BUY:'lilac',ZERO_AXIS:'sky',UNKNOWN:'sky'};
 const groups=data.groups.map(({group})=>({label:PARTICIPANT_GROUP_LABELS[group],tone:tones[group],
  items:rows.filter(b=>b.group===group&&(!related||history.asOf!==asOf||marks.get(b.symbol)?.length))}));
 const largest=Math.max(1,...rows.map(b=>Math.abs(b.total??0)));
 const cell=(x:ParticipantActorWindow)=><td>
  <b style={{color:x.net==null?'#a4b7cd':x.net>0?'#57e4bd':x.net<0?'#ff899a':'inherit'}}>{billions(x.net)}</b>
  <details><summary>{x.covered}/{x.expected} phiên</summary><small>{x.latestSource?.source??'Chưa rõ nguồn'}</small>
   {x.net==null&&x.observedNet!=null&&<small>Tạm cộng {billions(x.observedNet)}</small>}</details></td>;
 const complete=rows.filter(r=>r.group!=='UNKNOWN').length;
 return <>
  <h3>Dòng tiền ngành</h3>
  <div className="flow-leaders">{sectors.length?sectors.map(s=><article key={s.name}>
    <header><Tag tone="mint">{s.name}</Tag><small>{s.members} mã</small></header>
    <p>RS <b>{s.rs==null?'—':s.rs.toFixed(2)+'%'}</b> · CMF <b>{s.flow?.toFixed(2)??'—'}</b></p>
    <div>{s.leaders.length?s.leaders.slice(0,3).map(code=><button className="ov-link" key={code} onClick={()=>onOpen(code)}>{code}</button>):<small>Chưa có mã dẫn dắt</small>}</div></article>):'Chưa có ngành dẫn dắt hoặc thiếu dữ liệu'}</div>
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
   {PARTICIPANT_PERIODS.map(n=><button key={n} aria-pressed={period===n} onClick={()=>setPeriod(n)}>{n} phiên</button>)}
   <select aria-label="Đến phiên giao dịch tổ chức" value={calendar.includes(day)?day:''} onChange={e=>setDay(e.target.value)}>
    <option value="">Mới nhất</option>{calendar.slice(-250).reverse().map(d=><option key={d}>{d}</option>)}
   </select></div>
  {history.status!=='READY'?<p>Chưa đủ lịch VNINDEX hoặc thiếu rổ quét.</p>:<>
   <p>Rổ đang quét · {data.dates[0]} – {history.asOf} · {data.dates.length}/{period} phiên · Tỷ đồng <Tag>{complete}/{rows.length} mã đủ hai bên</Tag></p>
   <div className="ql-flows">{([totals.foreign,totals.proprietary]).map((x,i)=><article key={i}>
    <b>{i?'Tự doanh':'Khối ngoại'}</b> <Tag tone={x.net==null?'gold':x.net<0?'red':'mint'}>{x.net==null?'Tạm cộng ':'Ròng '}{billions(x.net??x.observedNet)} tỷ</Tag>
    <progress max={x.expected||1} value={x.covered}/><small>{x.covered}/{x.expected} lượt · {rows.filter(r=>(i?r.p:r.f).net!=null).length}/{rows.length} mã đủ kỳ</small>
   </article>)}</div>
   <label><input type="checkbox" disabled={history.asOf!==asOf} checked={related&&history.asOf===asOf} onChange={e=>setRelated(e.target.checked)}/> Chỉ mã trong danh sách theo dõi của phiên</label>
   <Compact key={period+String(related)+history.asOf} groups={groups} name="giao dịch tổ chức" identify={b=>b.symbol}>
    {page=><table><thead><tr><th>Mã</th><th>Ngoại</th><th>Tự doanh</th><th>Tổng ròng</th><th>Khớp / % thỏa thuận</th><th>Nhóm</th></tr></thead>
    <tbody>{page.map(b=>{
     const a=snapshot&&history.asOf===asOf&&data.dates.length===period?turnover(feeds[b.symbol],data.dates,snapshot.observedAt):null;
     return <tr key={b.symbol}><td><button className="ov-link" onClick={()=>onOpen(b.symbol)}>{b.symbol}</button></td>
     {cell(b.f)}{cell(b.p)}<td><Meter value={b.total==null?null:b.total/1e9} max={largest/1e9}/></td>
     <td>{bil(a?.matched??null)} / {a?.ratio==null?'—':a.ratio.toFixed(1)+'%'}</td>
     <td className="ql-text"><Tag tone={tones[b.group]}>{PARTICIPANT_GROUP_LABELS[b.group]}</Tag>{history.asOf===asOf&&marks.get(b.symbol)?.map(m=><Tag key={m} tone={m==='Bị khoá'?'red':'sky'}>{m}</Tag>)}</td></tr>;
    })}</tbody></table>}
   </Compact>
  </>}
 </>;
}
