import {useState} from 'react';
import {pack,parseBackup,restoreLedger,bookKey,archivedEntries,type Backup} from '../decision/backup';
import {appendRecords,loadRecords} from '../desk/storage';
import {listSessionPlans} from '../desk/session-plan';
import {DECISION_BOOK} from '../decision/use-ledger';
import type {DecisionRun} from '../decision/record';
import type {Feed} from '../model';
import {scoreJournal} from './journal';

const vault='finlens-archive-live-v1';
export function BackupPanel({feeds}:{feeds:Record<string,Feed>}){
 const [preview,set]=useState<Backup>(),[msg,say]=useState(''),[stored,list]=useState<Backup[]>([]);
 const [busy,wait]=useState(false),day=feeds.VNINDEX?.sessionDate;
 async function act(fn:()=>Promise<void>){
  if(busy||!day)return;
  wait(true);say('');
  try{await fn();}catch(e){say(String(e));}finally{wait(false);}
 }
 async function download(){
  const runs=await loadRecords<DecisionRun>(DECISION_BOOK),plans=await listSessionPlans('live');
  const b=pack(day,localStorage.getItem(bookKey)??'',runs,plans);
  const text=JSON.stringify(b);parseBackup(text,day);
  const a=document.createElement('a');a.download='finlens-live-'+day+'.json';
  a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 async function read(){list((await loadRecords<{observedAt:number;raw:string}>(vault)).map(x=>parseBackup(x.raw,day)));}
 async function save(){
  if(!preview)return;
  const raw=JSON.stringify(preview);parseBackup(raw,day);
  const id=preview.check;
  const n=await appendRecords(vault,[{id,observedAt:Date.now(),raw}]);
  await read();say(n?'Đã phục hồi vào kho riêng.':'Đã có gói này.');
 }
 return <details><summary>Sao lưu và phục hồi sổ cá nhân</summary>
 <p>JSON có dữ liệu riêng tư. Chỉ dùng tệp của bạn. Gồm giao dịch đã lưu, lô gốc, quan sát, mốc kế hoạch và tham chiếu phiên. Không phục hồi thành lệnh hay tín hiệu mua mới.</p>
 <fieldset disabled={busy||!day}>
 <button onClick={()=>void act(download)}>Xuất JSON</button> <button onClick={()=>void act(read)}>Mở kho đã phục hồi</button>
 <label> Xem trước tệp <input type="file" accept=".json" onChange={e=>{
  const file=e.target.files?.[0];set(undefined);e.target.value='';
  if(file)void act(async()=>{set(parseBackup(await file.text(),day));});
 }}/></label>
 {stored.map(b=><button key={b.check} onClick={()=>set(b)}>{b.day} · {b.check}</button>)}
 {preview&&<section><p>{preview.day} · {preview.signals.length} tín hiệu · {preview.revisions.length} phiên bản · {preview.totals.lots.length} lô mua · {preview.totals.pending.length} sự kiện chưa gán · Dòng tiền ròng {preview.totals.cash.toLocaleString('vi-VN')} đ</p>
 <p>{preview.totals.balances.map(([s,q])=>s+' × '+q).join(' · ')}</p>
 <details><summary>Giao dịch và kế hoạch</summary><pre>{preview.text}</pre>
 {preview.watches.map(p=><p key={p.id}>{p.day} · {p.rows.map(r=>r.symbol+' '+(r.setup??'')+' SL '+(r.stop??'—')+' TP '+(r.target??'—')+' '+r.reason).join(' / ')}</p>)}</details>
 <details><summary>Chấm lại tín hiệu trong gói sau 5 phiên</summary>
 {scoreJournal(archivedEntries(preview),feeds,5).map((r,i)=><p key={i}>{r.setup} · {r.group} · {r.scored}/{r.total} · {r.avg?.toFixed(2)??'—'}%</p>)}</details>
 <button onClick={()=>void act(save)}>Xác nhận lưu kho riêng</button>
 {stored.some(x=>x.check===preview.check)&&preview.text&&<button onClick={()=>void act(async()=>{
  if(window.confirm('Chép các giao dịch vào sổ trống?')){restoreLedger(localStorage,preview);say('Đã kiểm tra sổ. Tải lại trang để đọc giao dịch.');}
 })}>Khôi phục giao dịch vào sổ trống</button>}
 </section>}
 </fieldset><p role="status">{msg}</p></details>;
}
