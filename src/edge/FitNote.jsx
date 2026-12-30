import {useState,useEffect} from 'react';
import {readFit,fmt} from './fit-store.mjs';

export default function FitNote({profile}){
 const [saved,set]=useState(null);
 useEffect(()=>{
  let alive=true;
  const load=()=>readFit().then(v=>{if(alive)set(v);});
  load();window.addEventListener('quantlens.fit',load);
  return ()=>{alive=false;window.removeEventListener('quantlens.fit',load);};
 },[]);
 const rows=saved?.parent===profile.decision.runId&&saved.day===profile.day&&saved.people[profile.symbol];
 if(!rows?.length)return <small>Chưa có ma trận cùng lượt quét. Mở Tổng quan → Nghiên cứu để kiểm định.</small>;
 return <details><summary>Chiến thuật · {rows[0].label} · {rows[0].role}</summary>
  <p>Mô phỏng {saved.config.entry} / {saved.config.exit} · {saved.config.duration} phiên · {saved.config.regime||'mọi chế độ'}. Chỉ vé T+ gốc cấp quyền mua.</p>
  {rows.map(r=><p key={r.id}>{r.label} · {r.role} · ngoài mẫu {fmt(r.net)} ({r.n} lệnh) · gần đây {fmt(r.recent)}
   {r.today?' · có tín hiệu':' · chưa kích hoạt'}
   {r.today&&r.plan&&['Chính (thử nghiệm)','Bổ trợ'].includes(r.role)&&<> · thử nghiệm {Math.round(r.plan.entry)} / SL {fmt(r.plan.stop,' đ')} / TP {fmt(r.plan.target,' đ')}</>}</p>)}
 </details>;
}
