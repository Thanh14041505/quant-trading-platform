import {useState} from 'react';
import {alerts,rules,serialize,decode,restore,rulesKey} from './transfer.mjs';
import {loadRecords,appendRecords} from '../desk/storage';
import {pack,bookKey} from '../decision/backup';
import {DECISION_BOOK} from '../decision/use-ledger';
import {listSessionPlans} from '../desk/session-plan';
import {warehouse} from '../overview/vault.mjs';
import {today} from '../hold/catalog.mjs';

const types={below:'Giá ≤',above:'Giá ≥',pe:'P/E ≤',pb:'P/B ≤',report:'Kỳ báo cáo mới',rights:'GDKHQ trong số ngày',setup:'Có vé T+'};
const imported='quantlens-transferred-v1';
export default function Routine({day}){
 const [list,set]=useState(()=>rules(localStorage.getItem(rulesKey)));
 const [symbol,code]=useState(''),[kind,pick]=useState('below'),[value,edit]=useState('');
 const [msg,say]=useState(''),[preview,show]=useState(null),[inbox,update]=useState([]),[busy,lock]=useState(false);
 const [copies,display]=useState([]);
 const limit=kind!=='report'&&kind!=='setup';
 const task=async fn=>{
  if(busy)return;
  lock(true);say('');
  try{await fn();}catch(e){say(String(e));}finally{lock(false);}
 };
 const save=next=>task(()=>{
  const raw=JSON.stringify(next);
  rules(raw);localStorage.setItem(rulesKey,raw);set(next);say('Đã lưu quy tắc tại máy.');
 });
 async function inspect(notify){
  const frames=(await loadRecords(warehouse)).filter(f=>f.day<=day&&!f.id.startsWith('paper|')).reverse();
  const now=frames.find(f=>f.day===day),prior=frames.find(f=>f.day<day);
  if(!now){update([]);return say('Chưa có ảnh phiên. Chạy Chốt và kiểm định trước.');}
  const run=(await loadRecords(DECISION_BOOK)).find(r=>r.id===now.decision);
  const messages=alerts(now,prior,list,run);
  update(messages);
  say(day+' · '+messages.length+' cảnh báo · '+list.filter(r=>!now.rows.some(v=>v.symbol===r.symbol)).length+' quy tắc ngoài rổ. Dữ liệu thiếu có thể làm mất cảnh báo.');
  if(notify&&messages.length&&window.Notification&&await Notification.requestPermission()==='granted')
   new Notification('QuantLens · '+day,{body:messages.join('\n'),tag:'quantlens-'+day});
 }
 async function exportFile(folder){
  const stamp=today();
  const backup=pack(stamp,localStorage.getItem(bookKey)??'',await loadRecords(DECISION_BOOK),await listSessionPlans('live'));
  const raw=serialize(backup,localStorage,(await loadRecords(warehouse)).filter(r=>r.day<=stamp));
  decode(raw,stamp);
  const name='quantlens-'+stamp+'-'+Date.now()+'.json';
  if(folder){
   const file=await folder.getFileHandle(name,{create:true});
   const writer=await file.createWritable();await writer.write(raw);await writer.close();
  }else{
   const a=document.createElement('a');
   a.download=name;a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  say('Đã tạo '+name);
 }
 return <fieldset className="ql-lab" disabled={busy} style={{border:0,minWidth:0}}>
 <p>Đọc ảnh gần nhất đúng phiên sau Chốt và kiểm định. Kỳ mới cần có ảnh phiên trước. Cảnh báo nằm trên máy.</p>
 <div className="ql-line">
  <label>Mã cảnh báo<input value={symbol} onChange={e=>code(e.target.value.trim().toUpperCase())}/></label>
  <label>Sự kiện<select value={kind} onChange={e=>pick(e.target.value)}>{Object.entries(types).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
  {limit&&<label>Ngưỡng<input value={value} type="number" onChange={e=>edit(e.target.value)}/></label>}
  <button className="button subtle" onClick={()=>save([...list,{symbol,kind,value:limit?+value:1}])}>Thêm cảnh báo</button>
  <button className="button subtle" onClick={()=>task(()=>inspect(false))}>Kiểm tra cảnh báo</button>
  <button className="button subtle" onClick={()=>task(()=>inspect(true))}>Báo trên máy</button>
 </div>
 {list.map((r,i)=><p key={i}>{r.symbol} · {types[r.kind]} {['setup','report'].includes(r.kind)?'':r.value} <button onClick={()=>save(list.filter((_,j)=>j!==i))}>Bỏ</button></p>)}
 <div data-testid="routine-inbox">{inbox.map(s=><p key={s}>{s}</p>)}</div>
 <p>Gói riêng tư gồm sổ thật, ghi chú, cảnh báo, lịch sử quan sát và ảnh phiên. Lưu vào thư mục đồng bộ của bạn hoặc chuyển tệp thủ công. Chỉ nhập tệp tin cậy. Không chứa khóa API. Dữ liệu nhập vào kho riêng, sổ và ghi chú chỉ khôi phục khi trống hoặc giống hệt.</p>
 <button className="button subtle" onClick={()=>task(()=>exportFile())}>Xuất gói desktop</button>
 {window.showDirectoryPicker&&<button className="button subtle" onClick={()=>task(async()=>exportFile(await window.showDirectoryPicker({mode:'readwrite'})))}>Lưu vào thư mục</button>}
 <label> Xem trước gói desktop <input type="file" accept=".json" onChange={e=>{
  const file=e.target.files[0];show(null);e.target.value='';
  if(file)void task(async()=>show(decode(await file.text(),today())));
 }}/></label>
 {preview&&<p>{preview.backup.day} · {preview.frames.length} ảnh · {preview.list.length} cảnh báo · {preview.backup.totals.lots.length} lô
  <button onClick={()=>task(async()=>{
   const body=preview;
   restore(localStorage,body);
   await appendRecords(imported,[{id:body.backup.check+':'+Date.now(),observedAt:Date.now(),body}]);
   set(body.list);show(null);say('Đã nhập. Tải lại trang để cập nhật sổ.');
  })}>Xác nhận khôi phục</button></p>}
 <button className="button subtle" onClick={()=>task(async()=>display(await loadRecords(imported)))}>Xem kho chuyển máy</button>
 {copies.map(r=><details key={r.id}><summary>{r.body.backup.day} · {r.body.frames.length} ảnh</summary><pre style={{overflow:'auto',maxHeight:300}}>{JSON.stringify(r.body,null,2)}</pre></details>)}
 <p role="status">{msg}</p>
 </fieldset>;
}
