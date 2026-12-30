import {useMemo,useState} from 'react';
import {fieldHealth} from './field-health.mjs';

export default function FieldHealth({scope,day,research,feeds,choose,disabled}){
 const [key,set]=useState('ROE');
 const rows=useMemo(()=>fieldHealth(scope,day,research.companies,research.packets,feeds),[scope,day,research.companies,research.packets,feeds]);
 const row=rows.find(r=>r.field===key);
 if(!row)return null;
 return <details><summary>Độ phủ từng chỉ tiêu · {scope.length} mã</summary>
  <p>Chọn chỉ tiêu để xem lỗi theo mã. Một số chỉ tiêu chỉ áp dụng cho ngành riêng. Ngày công bố thiếu được ước tính sau 60 ngày.</p>
  <select aria-label="Chỉ tiêu cần kiểm tra" value={key} onChange={e=>set(e.target.value)}>
   {rows.map(r=><option key={r.field} value={r.field}>{r.field} · có {r.raw} · dùng được {r.ready}/{scope.length}</option>)}</select>
  <p>{row.source} · Lần tải gần nhất {row.last?new Date(row.last).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'chưa rõ'} · {row.missing.length} mã cần kiểm tra</p>
  <div style={{maxHeight:200,overflow:'auto'}}>{row.missing.map(m=><div key={m.symbol}>{m.symbol} · {m.reason} · {m.date||'—'}</div>)}</div>
  {Array.from({length:Math.ceil(row.missing.length/50)},(_,i)=><button className="button subtle" type="button" disabled={disabled} key={i}
    onClick={()=>choose(row.missing.slice(i*50,i*50+50).map(m=>m.symbol))}>Chọn lô {i+1} · {row.source}</button>)}
 </details>;
}
