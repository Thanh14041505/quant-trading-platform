import {useEffect,useRef,useState} from 'react';
import type {PolicyInput,studyPolicy} from './policy-study';
import {summarizeBlockers} from './blocker-summary';
import {PolicySeriesPanel} from './PolicySeriesPanel';
export function PolicyExperimentPanel({input,revision}:{input:PolicyInput;revision:string}){
 const worker=useRef<Worker|null>(null);
 const [report,setReport]=useState<ReturnType<typeof studyPolicy>|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>()=>worker.current?.terminate(),[]);
 useEffect(()=>{worker.current?.terminate();worker.current=null;setBusy(false);setReport(null);setStatus('');},[revision]);
 const stop=()=>{worker.current?.terminate();worker.current=null;setBusy(false);setStatus('Đã dừng.');};
 const start=()=>{
  if(worker.current)return;
  try{
   const w=new Worker(new URL('./policy.worker.ts',import.meta.url),{type:'module'});worker.current=w;setBusy(true);setReport(null);setStatus('Đang chạy lại engine…');
   const finish=()=>{w.terminate();worker.current=null;setBusy(false);};
   w.onmessage=e=>{const {done,total,result,error}=e.data;if(result){setReport(result);setStatus('Đã hoàn thành kiểm định quyền cấp vé.');finish();}
    else if(error){setStatus(error);finish();}else setStatus('Đã chạy '+done+'/'+total+' chính sách.');};
   w.onerror=e=>{setStatus(e.message||'Worker gặp lỗi.');finish();};
   w.postMessage(input);
  }catch(e){stop();setStatus(String(e));}
 };
 return <details className="panel"><summary>Kiểm định chính sách T+ · không phát vé</summary>
  <p>Chạy lại Scanner, Focus, cấu trúc và sizing trên cùng dữ liệu. A: tắt co vé và ngoại lệ leader; B: chỉ co vé; C: chỉ ngoại lệ leader; D: cả hai. Bỏ freeze chỉ là chẩn đoán, vẫn giữ veto độc lập và điều kiện ticket.</p>
  <button className="button subtle" disabled={busy||input.mode!=='live'} onClick={start}>Chạy đối chứng</button>{busy&&<button className="button subtle" onClick={stop}>Dừng</button>}
  {input.mode==='demo'&&<p>Kiểm định chỉ chạy trên giá thật.</p>}<p role="status">{status}</p>
  {report&&<><p>{report.snapshot.asOf} · {report.scope.length} mã · chưa phân bổ vốn. {report.caveat}</p>
   <div className="table-scroll"><table><thead><tr><th>Chính sách</th><th>READY</th><th>PROBE</th><th>Thêm</th><th>Mất</th></tr></thead><tbody>
   {report.variants.map(v=>{const c=report.comparisons.find(x=>x.name===v.name);return <tr key={v.name}><td>{v.name}</td><td>{v.ready}</td><td>{v.probe}</td><td>{c?.added.join(', ')||'—'}</td><td>{c?.lost.join(', ')||'—'}</td></tr>;})}</tbody></table></div>
   {report.variants.filter(v=>v.name==='CURRENT'||v.name==='FREEZE_DIAGNOSTIC').map(v=><div className="table-scroll" key={v.name}>
    <table><thead><tr><th>Trở ngại · {v.name}</th><th>Số mã vướng</th><th>Chỉ vướng nhóm này</th><th>Ví dụ</th></tr></thead>
     <tbody>{summarizeBlockers(v.rows).map(b=><tr key={b.group}><td>{b.group}</td><td>{b.affected}</td><td>{b.only}</td><td>{b.examples.join(', ')||'—'}</td></tr>)}</tbody></table></div>)}
   <details><summary>Chuyển trạng thái và trở ngại từng mã</summary>{report.comparisons.map(c=><details key={c.name}><summary>{c.name} / {c.comparedTo}</summary>{Object.entries(c.transitions).map(([k,n])=><p key={k}>{k}: {n}</p>)}
    {report.variants.find(v=>v.name===c.name)?.rows.filter(r=>c.added.includes(r.symbol)||c.lost.includes(r.symbol)||c.name==='FREEZE_DIAGNOSTIC'&&r.gates.length).map(r=><p key={r.symbol}>{r.symbol} · {r.status} · {r.gates.map(g=>g.reason).join(' · ')||'Không ghi nhận blocker'}</p>)}</details>)}</details>
   <button className="button ghost" onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='policy-research-'+report.snapshot.runId+'.json';a.click();URL.revokeObjectURL(url);}}>Xuất kết quả JSON</button>
  </>}
  <PolicySeriesPanel key={revision} input={input}/>
 </details>;
}
