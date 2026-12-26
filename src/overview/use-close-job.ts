import {useEffect,useRef,useState} from 'react';
import type {DailyState} from './DailyDashboard';
import type {TradingMembership} from '../workspace/industries';
import type {Feed,Settings} from '../model';
import {today} from '../hold/catalog.mjs';
import {closeScope,supplement} from './close-job';

export function useCloseJob(daily:DailyState,working:boolean,settings:Settings,scope:string[],feeds:Record<string,Feed>,membership:TradingMembership,apiKey:string){
 const job=useRef<{task:AbortController;held:string[];date:string;settings:Settings;started:boolean;scanning:boolean;source?:Record<string,Feed>}|null>(null);
 const [message,say]=useState('');
 const stop=()=>{
  const j=job.current;if(!j)return;
  j.task.abort();job.current=null;
  if(j.scanning)daily.scan.stop();
  say('Đã dừng. Dữ liệu đã lưu được giữ nguyên.');
 };
 const start=()=>{
  if(job.current||working||daily.scan.busy||daily.scan.retryAt>Date.now())return;
  try{
   const date=today(),{held,scope:all}=closeScope(scope,localStorage.getItem('tplus-ledger-v1-live')??'',date);
   const missing=all.filter(s=>!scope.includes(s));
   if(missing.length)throw Error('Bổ sung mã đang giữ vào danh sách trước khi chạy · '+missing.join(', '));
   job.current={task:new AbortController(),date,settings,held,started:false,scanning:true};
   say('Đang chốt rổ và tải giá…');daily.scan.run(daily.scan.mayRetry);
  }catch(e){say(String(e));}
 };
 useEffect(()=>()=>{job.current?.task.abort();job.current=null;},[]);
 useEffect(()=>{
  const j=job.current;
  if(!j)return;
  if(j.settings!==settings||j.date!==today()){stop();return;}
  if(j.started){if(daily.scan.busy||j.source!==feeds)stop();return;}
  if(daily.scan.busy)return;
  j.scanning=false;
  if(daily.scan.mayRetry||!feeds.VNINDEX){job.current=null;say('Thiếu giá. Tiếp tục sau khi kiểm tra nguồn.');return;}
  if(working||daily.scan.paused)return;
  if(!daily.run||daily.run.snapshot.mode!=='live'){job.current=null;say('Chưa có phiên hợp lệ. Kiểm tra lỗi phân tích.');return;}
  if(daily.research.scope!==daily.research.hydrated||!daily.participants.ready)return;
  j.started=true;j.source=feeds;
  const finish=(s:string)=>{if(job.current===j){job.current=null;say(s);}};
  void supplement(daily,j.held,feeds,membership,apiKey,j.task.signal,s=>{if(job.current===j)say(s);})
   .then(finish,e=>finish(String(e)));
 });
 return {message,running:!!job.current,start,stop};
}
