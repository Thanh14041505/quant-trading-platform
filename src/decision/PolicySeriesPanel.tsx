import {useEffect,useRef,useState,type FormEvent} from 'react';
import {fmt} from '../model';
import type {PolicyInput} from './policy-study';
import type {PolicyArchive,PolicySeriesInput,PolicySeriesReport} from './policy-series';

export function PolicySeriesPanel({input}:{input:PolicyInput}){
 const worker=useRef<Worker|null>(null);
 const [archiveFile,setArchiveFile]=useState<File|null>(null);
 const [from,setFrom]=useState(''),[to,setTo]=useState(input.feeds.VNINDEX?.sessionDate??'');
 const [capital,setCapital]=useState(''),[adjusted,setAdjusted]=useState(false);
 const [status,setStatus]=useState(''),[report,setReport]=useState<PolicySeriesReport|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>()=>{worker.current?.terminate();worker.current=null;},[]);
 const stop=()=>{
  worker.current?.terminate();
  worker.current=null;
  setBusy(false);
  setStatus('Đã dừng replay.');
 };
 const start=async(event:FormEvent)=>{
  event.preventDefault();
  if(worker.current||input.mode==='demo')return;
  setReport(null);
  let w:Worker|undefined;
  try{
   w=new Worker(new URL('./policy-series.worker.ts',import.meta.url),{type:'module'});
   const activeWorker=w;
   worker.current=w;
   setBusy(true);setStatus('Đang chuẩn bị dữ liệu…');
   const finish=(message:string)=>{
    if(worker.current!==activeWorker)return;
    activeWorker.terminate();worker.current=null;setBusy(false);setStatus(message);
   };
   const archive:PolicyArchive=archiveFile?JSON.parse(await archiveFile.text()):
    {feeds:input.feeds,scope:input.scope,membership:input.membership,exchanges:input.settings.autoBoards,
     catalogSource:'Sàn/ngành trong snapshot và cấu hình hiện tại'};
   if(worker.current!==w)return;
   w.onmessage=e=>{
    if(worker.current!==activeWorker)return;
    const {done,total,result,error}=e.data;
    if(result){setReport(result);finish('Đã hoàn thành replay.');}
    else if(error)finish(error);
    else setStatus(`Đã chạy ${done}/${total} phiên…`);
   };
   w.onerror=e=>finish(e.message||'Worker replay gặp lỗi.');
   w.onmessageerror=()=>finish('Không đọc được dữ liệu replay.');
   const request:PolicySeriesInput={archive,settings:input.settings,range:{from,to,capital:Number(capital),
    economics:adjusted?'ADJUSTED_RECONSTRUCTED':'SIGNALS_ONLY'}};
   w.postMessage(request);
  }catch(error){
   if(w&&worker.current!==w)return;
   worker.current?.terminate();worker.current=null;setBusy(false);
   setStatus(error instanceof Error?error.message:String(error));
  }
 };
 const exportReport=async(extension:'json'|'csv')=>{
  if(!report)return;
  try{
   const body=extension==='json'?JSON.stringify(report,null,2):(await import('./policy-series-csv')).policySeriesCsv(report);
   const url=URL.createObjectURL(new Blob([body],{type:extension==='json'?'application/json':'text/csv;charset=utf-8'}));
   const link=document.createElement('a');link.href=url;link.download='policy-portfolio-'+report.id+'.'+extension;
   link.click();URL.revokeObjectURL(url);
  }catch(error){setStatus('Không xuất được kết quả: '+String(error));}
 };
 return <details>
  <summary>Replay danh mục nhiều phiên</summary>
  <p>Chọn khoảng phiên và vốn giả định. Dùng giá thật đã quét hoặc nạp export có OHLCV, sàn và ngành.</p>
  <form onSubmit={start}>
   <fieldset disabled={busy||input.mode==='demo'}>
    <label> Tệp lịch sử JSON <input type="file" accept=".json,application/json" onChange={e=>setArchiveFile(e.target.files?.[0]??null)}/></label>{' '}
    <label> Từ phiên <input type="date" required value={from} onChange={e=>setFrom(e.target.value)}/></label>{' '}
    <label> Đến phiên <input type="date" required value={to} onChange={e=>setTo(e.target.value)}/></label>{' '}
    <label> Vốn mô phỏng (VNĐ) <input type="number" min={100000} max={1e14} step={1} required inputMode="numeric" value={capital} onChange={e=>setCapital(e.target.value)}/></label>
    <p><label><input type="checkbox" checked={adjusted} onChange={e=>setAdjusted(e.target.checked)}/> Mô phỏng NAV hồi cứu bằng giá điều chỉnh</label></p>
    <button className="button subtle" type="submit">Chạy replay danh mục</button>
   </fieldset>
   {busy&&<button className="button subtle" type="button" onClick={stop}>Dừng replay</button>}
  </form>
  <p role="status">{status}</p>
  {report&&<section aria-label="Kết quả replay danh mục">
   <p>{report.sessions.length} phiên VNINDEX · {report.manifest.scope.length} mã · {report.id}</p>
   {report.blockedEconomics&&<p>{report.blockedEconomics}</p>}
   {!report.blockedEconomics&&Object.keys(report.executionExclusions).length>0&&
    <p>{Object.keys(report.executionExclusions).length} mã thiếu cơ sở dữ liệu để mô phỏng khớp lệnh.</p>}
   <div className="table-scroll"><table><thead><tr>
    <th>Chính sách</th><th>Gross</th><th>READY</th><th>PROBE</th><th>Đã giữ vốn</th><th>Đã khớp</th><th>Đã đóng</th><th>NAV ròng (%)</th>
   </tr></thead><tbody>{report.variants.flatMap(v=>(v.accounts.length?v.accounts:[null]).map(a=><tr key={v.name+String(a?.grossCap)}>
    <th scope="row">{v.name}</th><td>{a?a.grossCap?'Theo exposure':'100%':'—'}</td><td>{v.ready}</td><td>{v.probe}</td>
    <td>{a?.metrics.allocated??'—'}</td><td>{a?.metrics.filled??'—'}</td><td>{a?.metrics.closed??'—'}</td>
    <td>{a?.metrics.netReturnPct==null?'—':fmt(a.metrics.netReturnPct,2)}</td>
   </tr>))}</tbody></table></div>
   <details><summary>Độ phủ và giả định</summary>
    {report.manifest.limits.map(l=><p key={l}>{l}</p>)}
    {Object.entries(report.executionExclusions).map(([symbol,reason])=><p key={symbol}>{symbol} · {reason}</p>)}
    {report.sessions.filter(s=>s.reason).map(s=><p key={s.date}>{s.date} · {s.reason}</p>)}
   </details>
   <button className="button ghost" type="button" onClick={()=>void exportReport('json')}>Xuất replay JSON</button>{' '}
   <button className="button ghost" type="button" onClick={()=>void exportReport('csv')}>Xuất quyết định CSV</button>
  </section>}
 </details>;
}
