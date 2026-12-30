import type {ReactNode} from 'react';
import {useEffect,useMemo,useState} from 'react';
import {appendRecords,loadRecords} from '../desk/storage';
import {participantCalendar} from '../institutional/participant-history';
import {displayHistory} from '../institutional/display';
import type {ParticipantHistoryClient} from '../institutional/client';
import type {DecisionRun} from '../decision/record';
import type {RecommendReport} from '../recommend/engine';
import {price,type Analysis} from '../model';
import {closeDigest,digestChanges,type CloseDigest} from './session-digest';

const BOOK='quantlens-close-digest-v1';

export default function SessionDigest({run,report,analyses,participants,onOpen}:{
 run?:DecisionRun;report:RecommendReport|null;analyses:readonly Analysis[];
 participants:ParticipantHistoryClient;onOpen:(symbol:string)=>void;
}){
 const {benchmark,rows}=participants;
 const current=useMemo(()=>{
  if(!run||!report||run.snapshot.mode!=='live'||!run.snapshot.asOf)return null;
  const flow=displayHistory({rows,symbols:run.snapshot.scope,calendar:participantCalendar(benchmark),asOf:run.snapshot.asOf});
  return closeDigest(run,report,analyses,flow,Date.now());
 },[run,report,analyses,benchmark,rows]);
 const [prior,setPrior]=useState<CloseDigest>(),[status,setStatus]=useState('');
 useEffect(()=>{
  if(!current)return;
  let active=true;
  setStatus('Đang lưu bản tin phiên…');
  setPrior(undefined);
  void appendRecords(BOOK,[current]).then(()=>loadRecords<CloseDigest>(BOOK)).then(records=>{
   if(!active)return;
   setStatus('');
   setPrior(records.filter(r=>r.cohort===current.cohort&&r.day<current.day)
    .sort((a,b)=>b.day.localeCompare(a.day)||b.observedAt-a.observedAt)[0]);
  }).catch(()=>{if(active)setStatus('Chưa thể đọc hoặc ghi bản tin phiên trên trình duyệt.');});
  return()=>{active=false;};
 },[current?.id]);
 if(!current)return null;
 const changes=prior?digestChanges(prior,current):null;
 const compact=(items:ReactNode[])=>items.length?<><ul>{items.slice(0,5)}</ul>
  {items.length>5&&<details><summary>Xem thêm {items.length-5}</summary><ul>{items.slice(5)}</ul></details>}</>:'Chưa ghi nhận';
 const list=(symbols:string[])=>symbols.length?<>{symbols.slice(0,8).map(symbol=>
   <button type="button" key={symbol} className="ov-link" style={{marginRight:8}} onClick={()=>onOpen(symbol)}>{symbol}</button>)}
   {symbols.length>8&&<details><summary>Xem thêm {symbols.length-8} mã</summary>{symbols.slice(8).map(symbol=>
    <button type="button" key={symbol} className="ov-link" style={{marginRight:8}} onClick={()=>onOpen(symbol)}>{symbol}</button>)}</details>}</>:'Chưa ghi nhận';
 return <section className="ov-card" aria-label="Hôm nay có gì đổi">
  <h2>Hôm nay có gì đổi</h2>
  {status?<p role="status">{status}</p>:changes&&prior?<><p>Phiên {prior.day} → {current.day} · Cùng rổ quét</p>
   {changes.market&&<p>Trạng thái thị trường · {changes.market.from} → {changes.market.to}</p>}
   <div className="daily-tasks">
    <section className="daily-task"><h3>Mới đạt mua hoặc thăm dò</h3>{list(changes.newlyEligible)}</section>
    <section className="daily-task"><h3>Gãy hỗ trợ đã ghi</h3>
     {compact(changes.breaks.map(row=><li key={row.symbol}>
      <button type="button" className="ov-link" onClick={()=>onOpen(row.symbol)}>{row.symbol}</button> · {price(row.support)}</li>))}</section>
    <section className="daily-task"><h3>Ngành đổi hạng</h3>{compact(changes.ranks.map(row=>
     <li key={row.name}>{row.name} · {row.from} → {row.to}</li>))}</section>
    <section className="daily-task"><h3>Khối ngoại đảo chiều</h3>
     <div>Sang mua ròng · {list(changes.foreign.filter(x=>x.positive).map(x=>x.symbol))}</div>
     <div>Sang bán ròng · {list(changes.foreign.filter(x=>!x.positive).map(x=>x.symbol))}</div></section>
   </div><small>Chỉ so tín hiệu có dữ liệu ở cả hai bản lưu.</small>
  </>:<p>Đã lưu phiên {current.day}. Cần thêm một bản lưu trước đó cho cùng rổ.</p>}
 </section>;
}
