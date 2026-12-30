import {useState,useEffect} from 'react';
import {readFit,fmt} from './fit-store.mjs';

export default function FitNote({profile}){
 const [mode,choose]=useState('Nghiên cứu');
 const [saved,set]=useState(null);
 useEffect(()=>{
  let alive=true;
  const load=()=>readFit().then(v=>{if(alive)set(v);});
  load();window.addEventListener('quantlens.fit',load);
  return ()=>{alive=false;window.removeEventListener('quantlens.fit',load);};
 },[]);
 const rows=saved?.parent===profile.decision.runId&&saved.day===profile.day&&saved.people[profile.symbol];
 if(!rows?.length)return <small>Chưa có ma trận cùng lượt quét. Mở Tổng quan → Nghiên cứu để kiểm định.</small>;
 const picked=rows.find(r=>r.id===saved.preferred?.[profile.symbol]);
 const allowed=profile.short?.tier==='BUY'&&profile.decision.finalTicket&&['READY','PROBE'].includes(profile.decision.finalStatus);
 return <details><summary>Chiến thuật · {rows[0].label} · {rows[0].role}</summary>
  <p>Mô phỏng {saved.config.entry} / {saved.config.exit} · {saved.config.duration} phiên · {saved.config.regime||'mọi chế độ'}. Chỉ vé T+ gốc cấp quyền mua.</p>
  <select aria-label="Cách dùng ma trận" value={mode} onChange={e=>choose(e.target.value)}>
   {['Nghiên cứu','Mô phỏng','So với vé'].map(k=><option key={k}>{k}</option>)}
  </select>
  {mode==='Mô phỏng'&&<p>Chốt cặp tại Tổng quan → Nghiên cứu → Kiểm tra tín hiệu để theo dõi từ phiên sau.</p>}
  {mode==='So với vé'&&<p>{!allowed?'Chưa có vé hợp lệ':!picked?'Chưa có phương pháp chính đúng bối cảnh':
   picked.label+' · giá giả định '+fmt(picked.plan.entry,' đ')+(picked.plan.entry>=profile.short.zone.low&&picked.plan.entry<=profile.short.zone.high?' trong vùng vé':' ngoài vùng vé')+' · SL thử '+fmt(picked.plan.stop,' đ')+' · TP thử '+fmt(picked.plan.target,' đ')}</p>}
  {rows.map(r=><p key={r.id}>{r.label} · {r.role} · ngoài mẫu {fmt(r.net)} ({r.n} lệnh) · gần đây {fmt(r.recent)}
   {r.today?' · có tín hiệu':' · chưa kích hoạt'}
   {r.today&&r.plan&&['Chính (thử nghiệm)','Bổ trợ'].includes(r.role)&&<> · thử nghiệm {Math.round(r.plan.entry)} / SL {fmt(r.plan.stop,' đ')} / TP {fmt(r.plan.target,' đ')}</>}</p>)}
 </details>;
}
