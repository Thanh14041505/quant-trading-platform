import {today} from '../hold/catalog.mjs';
import {closeCoverage,sourceNames} from './close-coverage';
import {lazy,useEffect,useMemo,useState} from 'react';
import type {Feed,Settings} from '../model';
import type {DecisionRun} from '../decision/record';
import type {HorizonRun} from '../decision/horizons';
import type {RecommendReport} from '../recommend/engine';
import type {ParticipantHistoryClient} from '../institutional/client';
import type {TradingMembership} from '../workspace/sector-context';
import {ScreenBoundary,WorkspaceSlot} from '../workspace/WorkspaceSlot';
import {readUi,writeUi} from '../workspace/ui-state';
import {dailyCoverage,dailyCsv,dailyReport} from './daily-report';
import type {DailyResearch} from './DailySources';
import './daily.css';

const Routine=lazy(()=>import('../routine/Routine'));
const Sources=lazy(()=>import('./DailySources').then(m=>({default:m.DailySources})));
const Decisions=lazy(()=>import('../decision/DecisionRunPanel').then(m=>({default:m.DecisionRunPanel})));
const Horizons=lazy(()=>import('../decision/HorizonPanel').then(m=>({default:m.HorizonPanel})));
const Allocation=lazy(()=>import('../portfolio/AllocationPanel').then(m=>({default:m.AllocationPanel})));
const Forward=lazy(()=>import('./DailyForward').then(m=>({default:m.DailyForward})));
const ict=(time:number)=>new Date(time).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const tabs={tplus:'Cơ hội T+',research:'Gom · Hold · Cổ tức',account:'Danh mục & cấp vốn',next:'Theo dõi phiên tới'};
type Tab=keyof typeof tabs;

export interface DailyScan {
 extend?:(codes:string[])=>void;
 retryPrices?:(codes:readonly string[])=>void;
 busy:boolean;progress:number[];mayRetry:boolean;message:string;issues:Record<string,string>;retryAt:number;
 paused:boolean;onResume:()=>void;onPause:()=>void;run:(retry?:boolean)=>void;stop:()=>void;
}
export interface DailyState {
 run?:DecisionRun;book:{status:string;saved:DecisionRun[]};scan:DailyScan;research:DailyResearch;participants:ParticipantHistoryClient;
}
interface Frame {
 job?:ReturnType<typeof import('./use-close-job').useCloseJob>;
 daily:DailyState;report:RecommendReport|null;scope:string[];feeds:Record<string,Feed>;membership:TradingMembership;
 day:string;demo:boolean;working:boolean;ready:ReadonlySet<string>;apiKey:string;
}
const liveBoards=new Set(['HOSE','HNX','UPCOM']);
export function DailyControl({job,daily,report,scope,feeds,membership,day,demo,working,ready,apiKey}:Frame){
 const {scan,participants,research,run}=daily;
 const [routine,openRoutine]=useState(false);
 const [opened,setOpened]=useState(false);
 const [coverageOpen,setCoverageOpen]=useState(false);
 const coverage=useMemo(()=>{
  if(!coverageOpen)return null;
  const boards=Object.fromEntries(scope.map(s=>{
   const company=research.companies[s];
   const floor=company?.profile?.floor??company?.quote?.raw?.floor;
   return [s,liveBoards.has(floor)?floor:undefined];
  }));
  return dailyCoverage(scope,feeds,day,ready,boards);
 },[coverageOpen,scope,feeds,day,ready,research.companies]);
 const matched=scope.filter(s=>membership[s]).length;
 const stamp=today();
 const sources=useMemo(()=>closeCoverage({scope,day,stamp,feeds,companies:research.companies,
  packets:research.packets,rows:participants.rows}),[scope,day,stamp,feeds,research.companies,research.packets,participants.rows]);
 const cooling=scan.retryAt>Date.now();
 return <section className="ov-card daily-controls" aria-label="Chuẩn bị phiên đầu tư">
  <div className="daily-title"><h2>Chuẩn bị phiên đầu tư</h2>
   <div className="daily-actions">
    {job&&!job.running&&<button className="button subtle" title="Chốt phiên, bổ sung ngành, báo cáo, lịch sử, chạy ma trận và lưu ảnh phiên. Có thể mất nhiều phút." disabled={working||scan.busy||cooling||demo||participants.loading} onClick={()=>job.start(true)}>Chốt và kiểm định</button>}
    {job&&(job.running?<button className="button stop" onClick={job.stop}>Hủy chạy cuối ngày</button>:<button className="button primary" title="Tải giá, cơ bản, cổ tức và dữ liệu tổ chức" disabled={working||scan.busy||cooling||demo||participants.loading} onClick={()=>job.start()}>Chốt phiên</button>)}
    <button type="button" className="button primary" disabled={scan.busy||cooling||job?.running} onClick={()=>void scan.run()}>Chuẩn bị cuối phiên</button>
    {scan.busy&&<button type="button" className="button stop" onClick={scan.stop}>Dừng quét phiên</button>}
    {!scan.busy&&scan.mayRetry&&<button type="button" className="button subtle" disabled={cooling} onClick={()=>void scan.run(true)}>Tiếp tục mã còn thiếu</button>}
    {!scan.busy&&working&&<button type="button" className="button subtle" onClick={scan.onPause}>Tạm dừng phân tích</button>}
    {run&&<button type="button" className="button ghost" onClick={()=>document.getElementById('daily-investment-plan')?.scrollIntoView({block:'start'})}>Tới kế hoạch</button>}
    {scan.paused&&<button type="button" className="button subtle" onClick={scan.onResume}>Tiếp tục phân tích</button>}
   </div>
  </div>
  <p role="status">
   {scan.busy?'Đang tải giá · '+scan.progress.join('/')+' chuỗi kể cả VNINDEX':
    working?'Đang phân tích '+ready.size+'/'+scope.length+' mã':
    scan.paused?'Phân tích đã tạm dừng.':
    demo?'Đang xem Demo. Chuẩn bị cuối phiên sẽ tải giá thật.':scan.message||'Quét giá một lần để lập kế hoạch từ dữ liệu đã chốt.'}
   {cooling&&' · Nguồn giới hạn đến '+ict(scan.retryAt)}
  </p>
  {!demo&&day&&<div className="daily-tasks daily-freshness" aria-label="Độ mới theo nguồn">
   {sources.map(({source,date,complete,total,missing})=>{
    const actor=source==='foreign'||source==='proprietary';
    const issue=source==='prices'?Object.keys(scan.issues).length+' lỗi tải giá':
      job?.issues[source]??(actor?participants.issues.find(note=>note.toLowerCase().includes(source==='foreign'?'khối ngoại':'tự doanh')):undefined);
    const disabled=working||scan.busy||job?.running||participants.loading||!missing.length||
      (source==='prices'?cooling||!scan.retryPrices:!run||actor&&!!participants.retryAt);
    return <section key={source} className="daily-task">
     <h4>{sourceNames[source]}</h4>
     <p>{complete}/{total} mã {source==='dividends'?'đã kiểm tra lịch':source==='fundamental'?'đủ (trễ tối đa 2 phiên)':'đủ cùng phiên'} · {date||'Thiếu ngày dữ liệu'}</p>
     {issue&&issue!=='0 lỗi tải giá'&&<small className="amber-text">{issue}</small>}
     <button type="button" className="button subtle" disabled={disabled} aria-label={'Tải phần thiếu · '+sourceNames[source]}
      onClick={()=>source==='prices'?scan.retryPrices?.(missing):job?.retry(source)}>Tải phần thiếu</button>
    </section>;
   })}
  </div>}
  {job?.message&&<p data-testid="close-progress" role="status">{job.message} · {daily.book.status} · {research.horizonStatus} {participants.issues.join(" · ")}</p>}
  {!!participants.issues.length&&<details><summary>Chi tiết lỗi nguồn giao dịch</summary>
   <ul>{participants.issues.map((issue,i)=><li key={i}>{issue}</li>)}</ul>
  </details>}
  {scan.busy&&<progress aria-label="Tiến độ tải giá" value={scan.progress[0]} max={scan.progress[1]||1}/>}
  <details onToggle={e=>setCoverageOpen(e.currentTarget.open)}><summary>Độ phủ và lỗi dữ liệu</summary>
   {coverage&&<>
    <p>Phiên so khớp VNINDEX {day||'chưa có'}{feeds.VNINDEX&&' · '+feeds.VNINDEX.source+' · nhận '+ict(feeds.VNINDEX.fetchedAt)}.</p>
    <div className="table-scroll"><table><thead><tr><th>Sàn theo hồ sơ nguồn</th><th>Yêu cầu</th><th>Đã nhận</th><th>Cùng phiên</th><th>Đã phân tích cùng phiên</th></tr></thead>
     <tbody>{coverage.boards.map(b=><tr key={b.board}><th scope="row">{b.board}</th><td>{b.requested}</td><td>{b.received}</td><td>{b.sameDay}</td><td>{b.analyzed}</td></tr>)}</tbody></table></div>
    <p>Cơ sở giá cùng phiên · {coverage.basis.map(([basis,n])=>basis+' '+n).join(' · ')||'chưa có'} · có phân ngành {matched}/{scope.length} mã.</p>
    {!!Object.keys(scan.issues).length&&<ul>{Object.entries(scan.issues).map(([symbol,note])=><li key={symbol}>{symbol} · {note}</li>)}</ul>}
   </>}
  </details>
  {!demo&&<details onToggle={e=>{if(e.currentTarget.open)openRoutine(true);}}><summary>Cảnh báo và chuyển máy</summary>
    {routine&&<ScreenBoundary><Routine day={day}/></ScreenBoundary>}
  </details>}
  {!demo&&day&&<details onToggle={e=>{if(e.currentTarget.open)setOpened(true);}}><summary>Bổ sung cơ bản, cổ tức và giao dịch</summary>
   {opened&&<ScreenBoundary><Sources key={day} {...{scope,day,apiKey,feeds,research,membership,participants}} locked={working||!run||run.snapshot.asOf!==day}/></ScreenBoundary>}
  </details>}
 </section>;
}

function download(value:string,filename:string,type:string){
 const url=URL.createObjectURL(new Blob([value],{type}));
 const link=document.createElement('a');
 link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),0);
}
const needsCondition=new Set(['PRICE','TRIGGER','POLICY','ECONOMICS','MULTIPLE']);
export function DailyPlan({daily,report,scope,day,demo,feeds,settings,onOpen,stale,working,ready}:Frame&{
 settings:Settings;onOpen:(s:string)=>void;stale:boolean;
}){
 const {run:decision,book,research}=daily;
 const [tab,setTab]=useState(()=>readUi<Tab>('dailyTab','tplus',(v):v is Tab=>typeof v==='string'&&Object.hasOwn(tabs,v)));
 const [revision,setRevision]=useState(()=>readUi('dailyRevision','',(v):v is string=>typeof v==='string'));
 const [archived,setArchived]=useState<HorizonRun[]>([]);
 const [readStatus,setReadStatus]=useState('');
 const mode=demo?'demo':'live';
 const current=decision?.snapshot.mode===mode&&decision.snapshot.asOf===day?decision:undefined;
 const scopeId=useMemo(()=>scope.filter(s=>s!=='VNINDEX').sort().join(','),[scope]);
 const saved=useMemo(()=>book.saved.filter(r=>r.snapshot.mode===mode&&r.snapshot.asOf&&r.snapshot.scope.join(',')===scopeId).reverse(),[book.saved,mode,scopeId]);
 const selected=revision?saved.find(r=>r.id===revision):undefined;
 const run=selected??current??saved[0];
 const historical=!!run&&(run.id!==current?.id||!!selected);
 const currentResearch=report?.horizonRun;
 const horizon=currentResearch?.parentRevision===run?.id?currentResearch:archived.find(r=>r.parentRevision===run?.id);
 useEffect(()=>{
  if(!historical)return;
  let active=true;
  setReadStatus('Đang đọc hồ sơ kỳ hạn đã lưu…');
  void import('../desk/storage').then(m=>m.loadRecords<HorizonRun>('tplus-horizon-runs-v1'))
   .then(rows=>{if(active){setArchived(rows.reverse());setReadStatus('');}})
   .catch(error=>{if(active)setReadStatus(String(error));});
  return()=>{active=false;};
 },[historical,run?.id]);
 const candidates=run?.records??[];
 const buy=candidates.filter(r=>r.finalStatus==='READY').length,probe=candidates.filter(r=>r.finalStatus==='PROBE').length;
 const watch=candidates.filter(r=>needsCondition.has(r.group));
 const issuedRank=useMemo(()=>current&&report?.decisionRun?.id===current.id?
  new Map((report.issued??[]).map((p,i)=>[p.symbol,i])):undefined,[current,report]);
 const change=(next:Tab)=>{setTab(next);writeUi('dailyTab',next);};
 const open=!historical?(s:string)=>{if(ready.has(s))onOpen(s);}:undefined;
 if(!run)return null;
 const validAllocation=!historical&&!demo&&!working&&!stale;
 const file=()=>dailyReport(run,horizon);
 return <section id="daily-investment-plan" className="ov-card ov-wide daily-board" aria-label="Kế hoạch đầu tư phiên">
  <div className="daily-title">
   <h2>Kế hoạch đầu tư phiên</h2>
   {saved.length>0&&<label>Revision <select value={selected?.id??''} onChange={e=>{setRevision(e.target.value);writeUi('dailyRevision',e.target.value);}}>
    <option value="">Phiên đang xem</option>
    {saved.slice(0,30).map(r=><option key={r.id} value={r.id}>{r.snapshot.asOf} · {r.id}</option>)}
   </select></label>}
  </div>
  <p>{demo?'DEMO · ':''}{historical?'Bản đã lưu · ':''}{run.snapshot.asOf} · cutoff {run.snapshot.cutoffICT?.slice(11,16)??'—'} ICT · nhận {ict(run.observedAt)} · revision <code>{run.id}</code></p>
  {historical&&<p>Đang đọc quyết định đã lưu. Giá và điều kiện thuộc phiên ghi trong revision.</p>}
  {!historical&&stale&&<p className="amber-text">Phiên đã cũ. Quét lại trước khi sử dụng để cấp vốn.</p>}
  <div className="daily-plan-summary"><b>{buy} có thể mua · {probe} thăm dò</b><span>{watch.length} mã có điều kiện theo dõi</span>
   {horizon&&<span>Hồ sơ nghiên cứu revision {horizon.id}</span>}</div>
  <div className="tabs daily-tabs" role="group" aria-label="Mục kế hoạch đầu tư">
   {Object.entries(tabs).map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>change(key as Tab)}>{label}</button>)}
  </div>
  <WorkspaceSlot name="daily-decision" active={tab==='tplus'}>
   {!historical&&<p>Phí mua/bán {settings.buyFee}%/{settings.sellFee}% · thuế bán {settings.sellTax}% · trượt giá {settings.slippage}% mỗi chiều.</p>}
   <Decisions run={run} onOpen={open} status={historical?undefined:book.status} priority={historical?undefined:issuedRank} preferencesKey="daily"/>
  </WorkspaceSlot>
  <WorkspaceSlot name="daily-research" active={tab==='research'}>
   {horizon?<Horizons run={horizon} mode={mode} status={historical?'Hồ sơ nghiên cứu đã lưu.':research.horizonStatus} onOpen={open} preferencesKey="daily"/>:
    <p role="status">{readStatus||'Chưa có hồ sơ kỳ hạn cho revision này.'}</p>}
   <p><a href="#hold">Mở Fundamental, Hold và lịch cổ tức</a></p>
  </WorkspaceSlot>
  <WorkspaceSlot name="daily-account" active={tab==='account'}>
   {validAllocation?<Allocation run={run} feeds={feeds} settings={settings}/>:
    <p>Cần dữ liệu thật đã chốt và revision hiện tại để tính room từ tài khoản xác nhận.</p>}
   <p><a href="#desk">Mở Bàn giao dịch và nhật ký vị thế</a></p>
  </WorkspaceSlot>
  <WorkspaceSlot name="daily-next" active={tab==='next'}>
   <h3>Điều kiện phiên tới</h3>
   {!watch.length&&<p>Chưa có mã thuộc nhóm chờ có điều kiện.</p>}
   {watch.length>0&&<details><summary>{watch.length} điều kiện đã ghi trong revision</summary>
    <ul>{watch.map(r=><li key={r.id}><strong>{r.symbol}</strong> · {r.nextCondition}</li>)}</ul>
   </details>}
   <p><a href="#scanner-summary">Mở kế hoạch Scanner</a> · <a href="#desk-watch">Theo dõi trong phiên</a></p>
   {!demo&&tab==='next'&&<Forward run={run} feeds={feeds}/>}
  </WorkspaceSlot>
  <div className="daily-actions">
   <button className="button ghost" type="button" onClick={()=>download(JSON.stringify(file(),null,2),'finlens-phien-'+run.id+'.json','application/json')}>Xuất phiên JSON</button>
   <button className="button ghost" type="button" onClick={()=>download('\uFEFF'+dailyCsv(file()),'finlens-phien-'+run.id+'.csv','text/csv;charset=utf-8')}>Xuất phiên CSV</button>
  </div>
 </section>;
}
