import {evidenceNote} from './desktop-policy';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import type {Feed,Settings} from '../model';
import {loadRecords} from '../desk/storage';
import {FORWARD_BOOK,HORIZONS,type ForwardSignal} from '../signal-events/forward';
import {fingerprint} from '../decision/snapshot';
import {settingsKey} from '../desk/settings-key';
import type {archivedCases,SetupEvidenceReport} from './setup-evidence';
import type {ForwardEvidenceRequest} from './setup-evidence.worker';
import {readEvidenceContext} from './evidence-context';

const subscribe=(update:()=>void)=>{
 window.addEventListener('hashchange',update);
 return ()=>window.removeEventListener('hashchange',update);
};
const currentHash=()=>location.hash;
const fmt=(value:number|null|undefined)=>value==null?'—':value.toFixed(2);
const labels:Record<string,string>={CLOSED:'Đã đóng',NO_FILL:'Không khớp',LOCKED:'Đã vào, còn khóa bán',
 PENDING:'Chưa đủ kỳ',MISSING:'Thiếu dữ liệu',MISSING_TICKET:'Thiếu vé có thể kiểm chứng'};
const preview=(values:Record<string,number>)=>Object.entries(values).map(([name,n])=>`${labels[name]??name} ${n}`).join(' · ')||'—';

type DisplayReport=SetupEvidenceReport&{missingConfirmations?:number;excludedProfiles?:number;
 portfolio?:ReturnType<typeof archivedCases>['portfolio']|null};
function readReport(value:unknown):DisplayReport{
 const r=value as Partial<SetupEvidenceReport>|null;
 if(r?.kind!=='SETUP_EVIDENCE'||r.schema!==1||!['ARCHIVE','FORWARD'].includes(r.origin??'')||
    typeof r.asOf!=='string'||!Array.isArray(r.horizons)||!r.horizons.every(h=>
     HORIZONS.includes(h.horizon)&&Array.isArray(h.rows)&&Array.isArray(h.groups)&&Array.isArray(h.ablations)&&
     h.rows.every(x=>typeof x?.symbol==='string'&&typeof x?.setup==='string'&&x.signal)&&
     h.groups.every(g=>g?.estimated?.symbolSample&&g.estimated.sectorSample&&g.estimated.marketSample&&g.execution))||
    !Array.isArray(r.sources)||!Array.isArray(r.limitations))throw Error('Tệp chưa đúng định dạng study:setup-evidence.');
 return r as DisplayReport;
}

export function SetupEvidencePanel({feeds,mode,settings}:{feeds:Record<string,Feed>;mode:string;settings:Settings}){
 const context=readEvidenceContext(useSyncExternalStore(subscribe,currentHash));
 const startToken=useRef(0),worker=useRef<Worker|null>(null);
 const section=useRef<HTMLDetailsElement>(null);
 const [opened,setOpened]=useState(!!context),[report,setReport]=useState<DisplayReport|null>(null);
 const [symbol,setSymbol]=useState(''),[setup,setSetup]=useState(''),[exact,setExact]=useState(false);
 const [horizon,setHorizon]=useState<number>(10),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [limit,setLimit]=useState(25);
 const asOf=context?.asOf??feeds.VNINDEX?.sessionDate;
 useEffect(()=>{
  if(context){
   setOpened(true);setExact(false);
   section.current?.scrollIntoView({block:'start'});
  }
 },[context?.revision,context?.symbol,context?.setup]);
 useEffect(()=>()=>{startToken.current++;worker.current?.terminate();},[]);
 const stop=(status:string)=>{
  startToken.current++;
  worker.current?.terminate();worker.current=null;setBusy(false);setMessage(status);
 };
 const start=async()=>{
  if(!asOf||mode!=='live'||busy)return;
  const token=++startToken.current;setBusy(true);setMessage('Đang đọc sổ Forward…');setReport(null);
  try{
   const records=await loadRecords<ForwardSignal>(FORWARD_BOOK);
   if(token!==startToken.current)return;
   const w=new Worker(new URL('./setup-evidence.worker.ts',import.meta.url),{type:'module'});
   worker.current=w;
   w.onmessage=e=>{
    if(token!==startToken.current)return;
    if(e.data.error){stop(e.data.error);return;}
    setReport(e.data.report);stop('Đã chấm các vé thuộc revision có dữ liệu.');
   };
   w.onerror=e=>stop(e.message||'Worker gặp lỗi.');
   w.onmessageerror=()=>stop('Không đọc được kết quả worker.');
   const input:ForwardEvidenceRequest={records,feeds,asOf,revision:context?.revision,settingsId:fingerprint(settingsKey(settings))};
   w.postMessage(input);
  }catch(error){if(token===startToken.current)stop(String(error));}
 };
 const load=async(file:File)=>{
  stop('');
  const token=startToken.current;
  try{
   const loaded=readReport(JSON.parse(await file.text()));
   if(token!==startToken.current)return;
   if(context&&loaded.asOf>context.asOf)throw Error('Ngày khóa trong báo cáo muộn hơn revision đang mở.');
   setReport(loaded);setMessage('Đã đọc báo cáo nghiên cứu.');
  }catch(error){if(token===startToken.current){setReport(null);setMessage(String(error));}}
 };
 const save=()=>{
  if(!report)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;link.download='setup-evidence-'+report.asOf+'.json';link.click();URL.revokeObjectURL(url);
 };
 const compatible=report&&(!context||report.asOf<=context.asOf)?report:null;
 const horizonReport=compatible?.horizons.find(h=>h.horizon===horizon);
 const target=context?.symbol??symbol.trim().toUpperCase(),rule=context?.setup??setup.trim();
 const rows=(horizonReport?.rows??[]).filter(r=>(!target||r.symbol===target)&&(!rule||r.setup===rule)&&
  (!context?.source||r.source===context.source)&&(!exact||r.revision===context?.revision));
 const matchingGroups=new Set(rows.map(r=>r.symbol+'/'+r.group));
 const groups=(horizonReport?.groups??[]).filter(g=>matchingGroups.has(g.symbol+'/'+g.group));
 const historical=!exact&&!!context&&rows.some(r=>r.revision!==context.revision);
 return <details className="panel" ref={section} open={opened} onToggle={e=>setOpened(e.currentTarget.open)}>
  <summary>Bằng chứng setup và backtest theo mã</summary>
  {opened&&<div>
   {context&&<p data-evidence-context>{context.symbol} · {context.setup??'Chưa chọn setup'} · {context.source??'—'} · {context.asOf} · revision {context.revision}</p>}
   <p>So cửa sổ giá sau xác nhận với kết quả vé đủ kỳ và thống kê danh mục. Kiểm tra số mẫu trước khi đọc E(R).</p>
   <button type="button" className="button subtle" onClick={start} disabled={busy||!asOf||!feeds.VNINDEX||mode!=='live'}>Chấm vé Forward đã lưu</button>{' '}
   {busy&&<button className="button ghost" type="button" onClick={()=>stop('Đã dừng chấm vé.')}>Dừng chấm</button>}
   <label> Nạp báo cáo setup JSON <input type="file" accept=".json,application/json" onChange={e=>{
    const file=e.target.files?.[0];if(file)void load(file);e.target.value='';
   }}/></label>
   <p role="status">{message}</p>
   {report&&!compatible&&<p>Báo cáo có ngày khóa sau revision hiện tại.</p>}
   {compatible&&<section aria-label="Kết quả bằng chứng setup">
    <p>{compatible.origin==='ARCHIVE'?'Replay giá điều chỉnh':'Vé Forward có định danh quyết định'} · khóa {compatible.asOf}.
     {compatible.legacyExcluded>0&&` Bỏ ${compatible.legacyExcluded} vé legacy thiếu định danh setup/revision.`}</p>
    {!!compatible.excludedProfiles&&<p>{compatible.excludedProfiles} vé thuộc cấu hình khác, ngoài nhóm đang đọc.</p>}
    {!!compatible.missingConfirmations&&<p>{compatible.missingConfirmations} lượt mã–phiên từ export cũ thiếu ngày xác nhận từng setup. Độ phủ tín hiệu chưa đầy đủ.</p>}
    <label>Kỳ đánh giá <select value={horizon} onChange={e=>setHorizon(Number(e.target.value))}>
     {HORIZONS.map(h=><option key={h} value={h}>{h} phiên</option>)}
    </select></label>{' '}
    {!context&&<><label>Mã <input value={symbol} onChange={e=>{setSymbol(e.target.value);setLimit(25);}}/></label>{' '}
    <label>Setup <input value={setup} onChange={e=>{setSetup(e.target.value);setLimit(25);}}/></label></>}
    {context&&<><label><input type="checkbox" checked={exact} onChange={e=>setExact(e.target.checked)}/> Chỉ vé của revision này</label>{' '}</>}
    {historical&&<p>Đang xem các mẫu lịch sử cùng mã/setup. Chọn revision này để xem vé đã lưu đúng thời điểm.</p>}
    {(!groups.length||groups.every(g=>g.estimated.descriptive))&&<p>Chưa đủ cơ sở chọn chiến thuật tốt nhất.</p>}
    {!rows.length&&<p>Chưa có mẫu khớp mã, setup và khoảng quan sát đang chọn.</p>}
    {!exact&&groups.length>0&&<div className="table-scroll"><table><thead><tr><th>Mã · setup</th><th>Xác nhận</th>
     <th>Vượt VNINDEX</th><th>Phát vé / kết quả</th><th>Mã / cụm</th><th>Ngành / cụm</th><th>Rổ / cụm</th>
     <th>E(R) thô / co</th><th>CI theo khối</th><th>Dự báo OOS</th></tr></thead><tbody>
     {groups.slice(0,limit).map(g=><tr key={g.symbol+g.group}><th scope="row">{g.symbol} · {g.group}<small>{evidenceNote(g.estimated.descriptive,g.estimated.symbolSample.n,g.pairedForecast)}</small></th><td>{g.confirmed}</td>
      <td>{fmt(g.meanExcessPct)} đpt</td><td>{g.issued} · {preview(g.execution)}</td>
      {[g.estimated.symbolSample,g.estimated.sectorSample,g.estimated.marketSample].map((s,i)=><td key={i}>{s.n}/{s.nEff}</td>)}
      <td>{fmt(g.estimated.symbolSample.mean)} / {fmt(g.estimated.estimate)}</td>
      <td>{g.interval?`${fmt(g.interval.low)} → ${fmt(g.interval.high)} R`:'—'}</td><td>{g.pairedForecast}</td></tr>)}
    </tbody></table></div>}
    {rows.length>0&&<details open={exact||undefined}><summary>Vé và tín hiệu từng phiên · {rows.length}</summary>
     <div className="table-scroll"><table><thead><tr><th>Phiên / revision</th><th>Mã · setup</th><th>Ngày kích hoạt / xác nhận</th>
      <th>Kết quả vé / R</th><th>MFE cố định / giữ / bán được</th></tr></thead><tbody>
      {rows.slice(0,limit).map(r=><tr key={r.id}><td>{r.session} · {r.revision}</td><td>{r.symbol} · {r.setup}</td>
       <td>{r.signalOn??'—'} / {r.confirmedOn??'—'}</td><td>{r.issued?labels[r.baseline?.state??'MISSING_TICKET']:'Chưa phát vé'} · {fmt(r.netR)}R</td>
       <td>{fmt(r.paths?.fixed?.mfe)} / {fmt(r.paths?.holding.mfe)} / {fmt(r.paths?.sellable?.mfe)}%</td></tr>)}
     </tbody></table></div>
    </details>}
    {(rows.length>limit||groups.length>limit)&&<button type="button" className="button ghost" onClick={()=>setLimit(limit+25)}>Xem thêm</button>}
    <details><summary>Nguồn, các fold và giới hạn</summary>
     <p>Ngành PIT chưa có trong báo cáo này. Phần co dùng nhóm rổ cùng setup nếu đủ quan sát.</p>
     {horizonReport?.ablations.map(f=><p key={f.from}>{f.from} → {f.to} · train trước {f.trainBefore} · loại biên {f.purged}
      {' · '}{f.items.length} vé kiểm tra · TP có dữ liệu train {f.items.filter(i=>i.tp!=='FALLBACK').length}
      {' · '}{f.items.filter(i=>i.baseR!==null&&i.ma20R!==null).length} cặp đóng chung MA20</p>)}
     {compatible.limitations.map(l=><p key={l}>{l}</p>)}
     <ul>{compatible.sources.map(s=><li key={s.symbol}>{s.symbol} · {s.source} · {s.basis??'Chưa rõ basis'}</li>)}</ul>
    </details>
    {!!compatible.portfolio?.length&&<details><summary>Danh mục CURRENT · cả rổ</summary>
     {compatible.portfolio.map(p=><p key={String(p.grossCap)}>{p.grossCap?'Gross theo exposure':'Gross 100%'} ·
      {p.allocated} giữ vốn · {p.filled} khớp · {p.closed} đóng · NAV {fmt(p.returnPct)}% · MDD {fmt(p.drawdownPct)}%</p>)}
    </details>}
    <button type="button" className="button ghost" onClick={save}>Xuất bằng chứng JSON</button>
   </section>}
  </div>}
 </details>;
}
