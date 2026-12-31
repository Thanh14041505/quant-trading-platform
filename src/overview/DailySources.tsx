import FieldHealth from './FieldHealth';
import {hasDividendCalendar,hasFundamentals} from './close-coverage';
import {useEffect,useRef,useState} from 'react';
import type {useReport} from '../recommend/use-report';
import {participantRetryAt,type ParticipantHistoryClient} from '../institutional/client';
import {today} from '../hold/catalog.mjs';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import type {Feed} from '../model';

export type DailyResearch=Pick<ReturnType<typeof useReport>,'companies'|'packets'|'setCompanies'|'hydrated'|'scope'|'horizonStatus'>;
type Kind='fundamental'|'dividends';
type Job={kind:Kind;state:'running'|'partial'|'done'|'error'|'paused';done:number;total:number;detail:string;retryAt?:number};
type Pack={rows?:unknown[];asOf?:string;stamp?:number;quote?:{date?:string}};
const labels={fundamental:'Dữ liệu cơ bản',dividends:'Lịch cổ tức'};
const jobLabels={running:'Đang tải',partial:'Còn thiếu',done:'Đã tải',error:'Lỗi nguồn',paused:'Đã dừng'};
const ict=(time:number)=>new Date(time).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const fundReady=hasFundamentals;

export function DailySources({scope,day,apiKey,feeds,research,membership,participants,locked}:{
 scope:readonly string[];day:string;apiKey:string;feeds:Record<string,Feed>;research:DailyResearch;
 membership:import('../workspace/sector-context').TradingMembership;participants:ParticipantHistoryClient;locked:boolean;
}){
 const [force,refresh]=useState(false);
 const [input,setInput]=useState(''),[jobs,setJobs]=useState<Partial<Record<Kind,Job>>>({});
 const [running,setRunning]=useState<Kind|null>(null),[clock,setClock]=useState(Date.now);
 const controller=useRef<AbortController|null>(null);
 const scopeKey=scope.join(',');
 useEffect(()=>()=>controller.current?.abort(),[day,scopeKey,locked]);
 const retryAt=Math.max(jobs.fundamental?.retryAt??0,jobs.dividends?.retryAt??0);
 useEffect(()=>{
  if(retryAt<=Date.now())return;
  const timer=setTimeout(()=>setClock(Date.now()),Math.min(retryAt-Date.now()+10,2_147_483_647));
  return()=>clearTimeout(timer);
 },[retryAt,clock]);
 const codes=[...new Set(input.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean))];
 const invalid=codes.find(s=>!scope.includes(s)||s==='VNINDEX'||s==='VN30');
 const error=invalid?'Mã ngoài rổ phiên này: '+invalid:codes.length>50?'Chọn tối đa 50 mã mỗi lượt.':'';
 const blocked=locked||running!==null||participants.loading||!codes.length||!!error;
 const available=research.scope===research.hydrated;
 const missingFund=codes.filter(s=>!fundReady(research.companies[s],day));
 const run=async(kind:Kind)=>{
  if(blocked||controller.current||(jobs[kind]?.retryAt??0)>Date.now())return;
  const task=new AbortController();
  controller.current=task;setRunning(kind);setClock(Date.now());
  let done=0,total=codes.length,missing=0;
  const update=(state:Job['state'],detail:string,retryAt?:number)=>
   setJobs(old=>({...old,[kind]:{kind,state,done,total,detail,retryAt}}));
  update('running','Đang đọc dữ liệu đã lưu…');
  try{
   const options={apiKey,signal:task.signal,retryRateLimit:true};
   if(kind==='fundamental'){
    const {syncFundamentalBoard}=await import('../hold/fundamental-batch.mjs');
    const pending=force?codes:missingFund;
    const reused=total-pending.length;
    done=reused;
    if(pending.length)await syncFundamentalBoard(pending,research.companies,{...options,feeds,membership,priceDay:day},(n,_total,completed)=>{
     if(task.signal.aborted)return;
     research.setCompanies(old=>({...old,...completed}));
     done=reused+n;
     missing=pending.slice(0,n).filter(s=>!fundReady(completed[s],day)).length;
     update('running',reused+' mã dùng dữ liệu cùng phiên đã lưu.');
    });
   }else{
    const stamp=today();
    const saved=await Promise.all(codes.map(async s=>[s,await readRecord('income:'+s) as Pack|undefined] as const));
    const pending=force?codes:saved.filter(([,p])=>!hasDividendCalendar(p,day,stamp)).map(([s])=>s);
    done=total-pending.length;
    const {loadDividends}=await import('../hold/dividends.mjs');
    task.signal.throwIfAborted();
    if(pending.length)await loadDividends(pending,research.companies,{...options,quoteDay:day},async (batch:Record<string,Pack>)=>{
     await Promise.all(Object.entries(batch).map(([s,p])=>writeRecord('income:'+s,p)));
     done+=Object.keys(batch).length;
     window.dispatchEvent(new Event('tplus-income'));
     update('running','Đã lưu từng lô lịch sự kiện. Lợi suất cần giá gốc cùng phiên.');
    });
   }
   task.signal.throwIfAborted();
   update(missing?'partial':'done',missing?missing+' mã còn thiếu báo cáo hoặc giá gốc cùng phiên.':
    kind==='fundamental'?'Đã đọc gói dữ liệu cơ bản; xem độ phủ định giá trong hồ sơ.':'Đã đọc lịch sự kiện; xem độ phủ lợi suất trong hồ sơ.');
  }catch(cause){
   const issue=cause as Error&{status?:number;retryAfter?:string};
   const retry=issue.status===429?participantRetryAt(issue.retryAfter==null?null:String(issue.retryAfter),429,undefined):undefined;
   update(task.signal.aborted?'paused':done?'partial':'error',
    task.signal.aborted?'Giữ các lô đã tải.':issue.status===401||issue.status===403?
    'Nguồn từ chối xác thực. Kiểm tra khóa trong Cài đặt trước khi thử lại.':issue.message??String(cause),retry);
  }finally{
   controller.current=null;setRunning(null);
  }
 };
 const actorDone=participants.progress?.done??0;
 const actorTotal=participants.progress?.total??0;
 return <div>
  {available&&<FieldHealth {...{scope,day,research,feeds}} disabled={locked||!!running||participants.loading} choose={(list:string[])=>{setInput(list.join(', '));refresh(true);}}/>}
  <label><input type="checkbox" checked={force} onChange={e=>refresh(e.target.checked)} disabled={!!running}/> Tải lại kể cả khi đã có gói cơ bản hoặc lịch quyền</label>
  <label>Mã cần bổ sung <input value={input} onChange={e=>setInput(e.target.value)} disabled={running!==null||participants.loading} placeholder="Ví dụ SSI, VNM"/></label>
  <p>Chọn trong rổ phiên {day}. Tải theo từng nguồn và lưu từng lô để tiếp tục khi gián đoạn.</p>
  {error&&<p role="alert">{error}</p>}
  <div className="daily-tasks">
   {(['fundamental','dividends'] as const).map(kind=>{
    const j=jobs[kind],cooling=(j?.retryAt??0)>clock;
    return <section key={kind} className="daily-task" aria-label={labels[kind]}><h4>{labels[kind]}</h4>
     <p>VNDirect Finfo · {kind==='fundamental'&&codes.length&&available?(force?codes:missingFund).length+'/'+codes.length+' mã cần bổ sung':'Theo mã đã chọn'}</p>
     <button type="button" className="button subtle" disabled={blocked||cooling||(kind==='fundamental'&&!available)} onClick={()=>void run(kind)}>
      {j?.state==='partial'||j?.state==='error'||j?.state==='paused'?'Tiếp tục '+labels[kind].toLowerCase():'Tải '+labels[kind].toLowerCase()}</button>
     {running===kind&&<button type="button" className="button stop" onClick={()=>controller.current?.abort()}>Dừng tải</button>}
     {j&&<p role="status">{jobLabels[j.state]} · {j.done}/{j.total} mã · {j.detail}{cooling&&' Thử lại sau '+ict(j.retryAt!)}</p>}
    </section>;
   })}
   <section className="daily-task" aria-label="Ngoại và tự doanh"><h4>Ngoại và tự doanh</h4>
    <p>Nguồn giao dịch theo phiên · phạm vi kết thúc {day}</p>
    <button type="button" className="button subtle" disabled={blocked||!participants.ready||!!participants.retryAt}
     onClick={()=>void participants.load(codes,day)}>{participants.issues.length?'Tiếp tục dữ liệu giao dịch':'Tải dữ liệu giao dịch'}</button>
    {participants.loading&&<button type="button" className="button stop" onClick={participants.stop}>Dừng tải giao dịch</button>}
    {actorTotal>0&&<p role="status">{participants.loading?'Đang tải':participants.issues.length?'Cần kiểm tra độ phủ':'Đã kiểm tra'} · {actorDone}/{actorTotal} mã</p>}
    {!!participants.issues.length&&<details><summary>{participants.issues.length} ghi chú nguồn</summary><ul>{participants.issues.map((s,i)=><li key={i}>{s}</li>)}</ul></details>}
   </section>
  </div>
 </div>;
}
