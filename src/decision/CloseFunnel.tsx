import {useMemo,useState} from 'react';
import type {DecisionRun} from './record';
import {closeFunnel} from './close-funnel';

export function CloseFunnel({run,onOpen}:{run:DecisionRun;onOpen:(symbol:string)=>void}){
 const [selected,pick]=useState(''),[query,setQuery]=useState('');
 const rows=useMemo(()=>closeFunnel(run.records),[run]);
 const active=rows.find(row=>row.id===selected);
 const symbols=active?.stopped.filter(row=>row.symbol.includes(query.trim().toUpperCase()))??[];
 return <details aria-label="Phễu trong ngày"><summary>Phễu trong ngày · {run.records.length} mã</summary>
  <p>Đếm theo nhóm cản đầu tiên ghi trong quyết định. Một mã có thể vướng nhiều điều kiện, xem lý do ở hồ sơ của mã.</p>
  <table><thead><tr><th>Bước</th><th>Đầu vào</th><th>Còn lại</th><th>Dừng</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.id}><th scope="row">{row.label}</th><td>{row.entered}</td><td>{row.passed}</td>
    <td><button type="button" className="ov-link" disabled={!row.stopped.length} aria-pressed={row.id===selected}
      onClick={()=>{pick(row.id===selected?'':row.id);setQuery('');}}>{row.stopped.length} mã</button></td></tr>)}</tbody></table>
  {active&&<section aria-label={active.label}><label>Tìm mã dừng ở bước này <input type="search" value={query}
   onChange={event=>setQuery(event.target.value)}/></label>
   <ul>{symbols.slice(0,12).map(row=><li key={row.symbol}>
    <button type="button" className="ov-link" onClick={()=>onOpen(row.symbol)}>{row.symbol}</button> · {row.reason}</li>)}</ul>
   {!symbols.length&&<p>Không có mã phù hợp.</p>}
   {symbols.length>12&&<details><summary>Xem thêm {symbols.length-12} mã</summary><ul>{symbols.slice(12).map(row=>
    <li key={row.symbol}><button type="button" className="ov-link" onClick={()=>onOpen(row.symbol)}>{row.symbol}</button> · {row.reason}</li>)}</ul></details>}
  </section>}
 </details>;
}
