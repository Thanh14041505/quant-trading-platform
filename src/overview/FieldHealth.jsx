import {useMemo,useState} from 'react';
import {diagnostics,warehouse} from './vault.mjs';
import {loadRecords} from '../desk/storage';
import {fieldHealth} from './field-health.mjs';

export default function FieldHealth({scope,day,research,feeds,choose,disabled}){
 const [key,set]=useState('ROE');
 const rows=useMemo(()=>fieldHealth(scope,day,research.companies,research.packets,feeds),[scope,day,research.companies,research.packets,feeds]);
 const [filter,find]=useState(''),[archive,show]=useState(null);
 const checks=useMemo(()=>diagnostics(scope,rows,feeds,day),[scope,rows,feeds,day]);
 const row=rows.find(r=>r.field===key);
 if(!row)return null;
 return <details><summary>Độ phủ từng chỉ tiêu · {scope.length} mã</summary>
  <details><summary>Kiểm tra theo mã · {checks.filter(c=>c.conflicts.length).length} mã cần đối chiếu nguồn</summary>
   <input aria-label="Tìm mã kiểm tra" value={filter} onChange={e=>find(e.target.value.toUpperCase())}/>
   <p>Độ phủ trên tất cả trường, gồm cả chỉ tiêu riêng từng ngành. Giá phải khớp phiên và tải sau giờ chốt.</p>
   <div style={{maxHeight:270,overflow:'auto'}}>{checks.filter(c=>c.symbol.includes(filter)).map(c=><details key={c.symbol}>
    <summary>{c.symbol} · {c.status} · {c.ready}/{rows.length} dùng được · {feeds[c.symbol]?.source} {feeds[c.symbol]?.sessionDate}</summary>
    {c.gaps.map(g=><div key={g.field}>{g.field} · {g.reason} · {g.date||'—'}</div>)}
   </details>)}</div>
   <button className="button subtle" onClick={()=>loadRecords(warehouse).then(a=>show(a.filter(f=>!f.id.startsWith('paper|')).reverse())).catch(()=>show(false))}>Kho dữ liệu cuối ngày</button>
   {archive===false?'Không đọc được kho':archive?.length===0?'Chưa có phiên. Chọn Chốt và kiểm định sau 15h.':archive?.map(a=><details key={a.id}>
    <summary>{a.day} · {a.rows.length} mã · {new Date(a.observedAt).toLocaleTimeString('vi-VN')}</summary>
    <pre style={{maxHeight:260,overflow:'auto'}}>{JSON.stringify({...a,rows:a.rows.filter(r=>r.symbol.includes(filter))},null,2)}</pre>
   </details>)}
  </details>
  <p>Chọn chỉ tiêu để xem lỗi theo mã. Một số chỉ tiêu chỉ áp dụng cho ngành riêng. Ngày công bố thiếu được ước tính sau 60 ngày.</p>
  <select aria-label="Chỉ tiêu cần kiểm tra" value={key} onChange={e=>set(e.target.value)}>
   {rows.map(r=><option key={r.field} value={r.field}>{r.field} · có {r.raw} · dùng được {r.ready}/{scope.length}</option>)}</select>
  <p>{row.source} · Lần tải gần nhất {row.last?new Date(row.last).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'chưa rõ'} · {row.missing.length} mã cần kiểm tra</p>
  <div style={{maxHeight:200,overflow:'auto'}}>{row.missing.map(m=><div key={m.symbol}>{m.symbol} · {m.reason} · {m.date||'—'}</div>)}</div>
  {Array.from({length:Math.ceil(row.missing.length/50)},(_,i)=><button className="button subtle" type="button" disabled={disabled} key={i}
    onClick={()=>choose(row.missing.slice(i*50,i*50+50).map(m=>m.symbol))}>Chọn lô {i+1} · {row.source}</button>)}
 </details>;
}
