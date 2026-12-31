import {useState,useMemo} from 'react';
import {methods} from './radar-rules.mjs';
import {catalog} from './signals.mjs';
import {fmt} from './fit-store.mjs';
import {basket,usable} from './basket.mjs';

const menu=methods.filter(m=>catalog.some(c=>c.id===m.id));
const labels=Object.fromEntries(menu.map(m=>[m.id,m.label]));
const families=[...new Set(menu.map(m=>m.family))];
const views={one:'Hồ sơ một mã',stocks:'Cả rổ theo mã',methods:'Mã theo phương pháp',grid:'So nhiều phương pháp'};

function Result({p,r,pick,reverse=false,grid=false}){
 if(!r)return <>—</>;
 return <button className={'bm-cell '+(usable(r)?'bm-pass':r.role==='Loại'?'bm-fail':r.role==='Thiếu mẫu'?'bm-thin':'bm-study')}
  title={p.symbol+' · '+labels[r.id]+' · Xem hồ sơ'} onClick={()=>pick(p.symbol,r.id)}>
  <strong>{r.today?'● ':''}{reverse?p.symbol:grid?fmt(r.net):r.id}</strong> {r.role}
  <small>{grid?'':fmt(r.net)+' · '}{r.n} lệnh · chỉnh {fmt(r.adjusted)}</small>
 </button>;
}

export default function Basket({people,pick,view,setView}){
 const [symbols,search]=useState(''),[industry,group]=useState(''),[family,setFamily]=useState('');
 const [today,fire]=useState(false),[qualified,strict]=useState(false),[selected,set]=useState([]),[filter,find]=useState('');
 const [page,go]=useState(0);
 const choices=useMemo(()=>menu.filter(m=>!family||family===m.family),[family]);
 const ids=useMemo(()=>new Set(choices.filter(m=>!selected.length||selected.includes(m.id)).map(m=>m.id)),[choices,selected]);
 const industries=useMemo(()=>[...new Set(people.map(p=>p.industry).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi')),[people]);
 const result=useMemo(()=>view==='one'?null:basket(people,ids,{symbols,industry,today,qualified}),
  [view,people,ids,symbols,industry,today,qualified]);
 // Phân trang theo cột để luôn thấy toàn bộ mã mà không dựng gần 29.000 nút.
 const columns=[...ids].slice(page*8,page*8+8);
 const grid=view==='grid',reverse=view==='methods';
 return <div className="bm">
 <div className="bm-tabs">{Object.entries(views).map(([k,v])=><button key={k} aria-pressed={view===k} onClick={()=>setView(k)}>{v}</button>)}</div>
 {result&&<>
 <div className="ql-line">
  <label>Rổ mã tùy chọn<input placeholder="ACB, MBB, TCB" value={symbols} onChange={e=>search(e.target.value)}/></label>
  <label>Ngành trong kết quả<select value={industry} onChange={e=>group(e.target.value)}><option value="">Tất cả</option>
   {industries.map(i=><option key={i}>{i}</option>)}</select></label>
  <label>Họ phương pháp<select value={family} onChange={e=>{go(0);setFamily(e.target.value);set([]);find('');}}><option value="">Mọi họ</option>
   {families.map(f=><option key={f}>{f}</option>)}</select></label>
  <label><input type="checkbox" checked={today} onChange={e=>fire(e.target.checked)}/> Đang báo phiên chốt</label>
  <label><input type="checkbox" checked={qualified} onChange={e=>strict(e.target.checked)}/> Chính hoặc bổ trợ</label>
  <button onClick={()=>{go(0);search('');group('');setFamily('');fire(false);strict(false);set([]);find('');}}>Đặt lại</button>
 </div>
 <details><summary>Chọn nhiều phương pháp · {selected.length?selected.join(', '):'Tất cả ('+ids.size+')'}</summary>
  <div className="ql-line"><label>Tìm quy tắc<input value={filter} onChange={e=>find(e.target.value)}/></label><button onClick={()=>{go(0);set([]);}}>Bỏ chọn</button></div>
  <div className="bm-choices">{choices.filter(m=>(m.id+' '+m.label).toLowerCase().includes(filter.toLowerCase())).map(m=>
   <label key={m.id}><input type="checkbox" checked={ids.has(m.id)&&!!selected.length} onChange={e=>{go(0);set(e.target.checked?[...selected,m.id]:selected.filter(id=>id!==m.id));}}/> <b>{m.id}</b> · {m.label}</label>)}</div>
 </details>
 <div className="ql-metrics rd-summary">
  <span>Trong bộ lọc<b>{result.stocks.length} / {people.length} mã</b></span>
  <span>Phương pháp còn lại<b>{result.methods.length} / {ids.size}</b></span>
  <span>Có chính hoặc bổ trợ<b>{result.stocks.filter(t=>t.rows.some(usable)).length} mã</b></span>
  <span>Đang báo trong bộ lọc<b>{result.stocks.filter(t=>t.rows.some(r=>r.today)).length} mã</b></span>
 </div>
 <p>Xếp theo vai trò → ròng sau điều chỉnh về ngành → số lệnh. ● báo phiên chốt trong chế độ đã chọn. Ô hiển thị ròng ngoài mẫu, số lệnh và ròng điều chỉnh. Chọn ô để xem chi tiết. Lọc lại chỉ đổi phạm vi hiển thị.</p>
 {grid&&ids.size>8&&<div className="bm-tabs"><button disabled={!page} onClick={()=>go(page-1)}>← Cột trước</button>
  <span>Phương pháp {page*8+1}–{page*8+columns.length} / {ids.size}</span>
  <button disabled={(page+1)*8>=ids.size} onClick={()=>go(page+1)}>Cột sau →</button></div>}
 {!result.stocks.length?<p>Chưa có cặp mã và quy tắc khớp bộ lọc.</p>:
 <div className="ql-scroll" key={view+page}><table aria-label={views[view]}><thead><tr>
  <th>{reverse?'Phương pháp':'Mã · ngành'}</th>
  {grid?columns.map(id=><th title={labels[id]} key={id}>{id}</th>):[1,2,3].map(n=><th key={n}>{reverse?'Mã':'Phương pháp'} #{n}</th>)}
 </tr></thead>
 <tbody>{reverse?result.methods.map(({id,list})=><tr key={id}>
  <td><strong>{id}</strong><small>{labels[id]}</small><small>{list.filter(x=>usable(x.r)).length}/{list.length} mã chính hoặc bổ trợ</small></td>
  {[0,1,2].map(i=><td key={i}><Result {...list[i]} reverse pick={pick}/></td>)}
 </tr>):result.stocks.map(({p,rows})=>{
  const cells=grid?new Map(rows.map(r=>[r.id,r])):null;
  return <tr key={p.symbol}>
   <td><button onClick={()=>pick(p.symbol,'')}>{p.symbol}</button><small>{p.industry||'Thiếu ngành'}</small>
    <small>{rows.some(usable)?rows.filter(usable).length+' chính / bổ trợ':'Chưa có chính / bổ trợ'}</small></td>
   {grid?columns.map(id=><td key={id}><Result p={p} r={cells.get(id)} pick={pick} grid/></td>):
    [0,1,2].map(i=><td key={i}><Result p={p} r={rows[i]} pick={pick}/></td>)}
  </tr>;
 })}</tbody></table></div>}
 </>}
 </div>;
}
