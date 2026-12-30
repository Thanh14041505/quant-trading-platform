import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Layers3} from 'lucide-react';
import {pages} from '../hold/client.mjs';
import {median} from '../hold/engine.mjs';
import {readRecord} from '../hold/storage.mjs';
import {calendarLagDays} from '../quant/dates';
import {fmt} from '../model';
import {holdMetrics,mergeDaily,type Metrics} from './evidence';
import type {Props} from './Insights';

const displayDay=(date:string)=>date.split('-').reverse().join('/');
function Aggregates({rows,asOf}:{rows:Metrics[];asOf:string}){
  const [exact,setExact]=useState(false);
  const earliest=rows.flatMap(r=>[r.pe,r.pb].flatMap(v=>v&&v.value>0?[v.date]:[])).sort()[0];
  const hasLag=earliest&&earliest<asOf;
  return <>
    <div className="ov-head">
      <small>Trung vị · P/E và P/B dương</small>
      {hasLag&&<div className="ov-switch" role="group" aria-label="Ngày định giá">
        <button aria-pressed={!exact} onClick={()=>setExact(false)}>Gần nhất</button>
        <button aria-pressed={exact} onClick={()=>setExact(true)}>Đúng phiên</button>
      </div>}
    </div>
    <div className="ov-metrics">{(['pe','pb','roe'] as const).map(key=>{
      const dates:string[]=[];
      const values=rows.flatMap(row=>{
        if(key==='roe')return row.roe==null?[]:[row.roe];
        const r=row[key];
        if(!r||r.value<=0||(exact&&r.date!==asOf))return [];
        dates.push(r.date);
        return [r.value];
      });
      dates.sort();
      const sparse=key==='roe'&&(values.length<3||values.length<rows.length*.7);
      const mid=sparse?null:median(values);
      return <div key={key}><small>{{pe:'P/E',pb:'P/B',roe:'ROE'}[key]}</small>
        <strong>{mid==null?'—':key==='roe'?fmt(mid*100,1)+'%':fmt(mid,2)+'×'}</strong>
        <small>{values.length}/{rows.length} mã</small>
        {sparse&&<small>Ẩn trung vị · cần ≥3 mã và ≥70% rổ</small>}
        {dates.length>0&&<small>{dates[0]===dates.at(-1)?displayDay(dates[0]):dates.filter(d=>d===asOf).length+' đúng phiên'}</small>}
      </div>;
    })}</div>
    {hasLag&&<div className="ov-note">“Gần nhất” cho phép lùi 10 ngày. Số liệu sớm nhất từ {displayDay(earliest)}.</div>}
    {!rows.some(r=>r.pe||r.pb)&&<p>Chưa có P/E, P/B hợp lệ từ nguồn hoặc bản lưu trong 10 ngày.</p>}
    {!rows.some(r=>r.roe!=null)&&<p>Đồng bộ cơ bản trong Hold để bổ sung ROE.</p>}
  </>;
}

export function Hold({market,active,demo,apiKey}:Props){
  const panel=useRef<HTMLElement>(null);
  const [cache,setCache]=useState<{market:Props['market'];rows:Metrics[];message:string;busy:boolean}>();
  const [retry,setRetry]=useState(0);
  const lastRetry=useRef(0);
  const {quotes,asOf}=market;
  const age=calendarLagDays(asOf);
  const recent=age>=0&&age<=10;
  useEffect(()=>{
    if(!active||demo||!panel.current)return;
    const controller=new AbortController(),{signal}=controller;
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      observer.disconnect();
      void load();
    },{rootMargin:'200px'});
    observer.observe(panel.current);
    async function load(){
      const rows:Metrics[]=[],clock=Date.now();
      function publish(message:string,busy=false){
        if(!signal.aborted)setCache({market,rows:rows.map(r=>({...r})),message,busy});
      }
      try{
        for(let i=0;i<quotes.length;i+=12){
          signal.throwIfAborted();
          rows.push(...await Promise.all(quotes.slice(i,i+12).map(async ({symbol})=>
            holdMetrics(await readRecord('company:'+symbol),symbol,asOf,clock)??{symbol,pe:null,pb:null,roe:null})));
        }
        if(!recent)return publish('Phiên cũ · Chỉ đọc bản lưu trên máy.');
        const missing=rows.filter(r=>r.pe?.date!==asOf||r.pb?.date!==asOf);
        const manual=lastRetry.current!==retry;
        lastRetry.current=retry;
        // Share the existing Finfo daily cache. Never replace the full Hold company record.
        for(let i=0;i<missing.length;i+=20){
          signal.throwIfAborted();
          publish('Đang tải P/E và P/B · '+i+'/'+missing.length+' mã',true);
          const part=missing.slice(i,i+20);
          const result=await pages({action:'fundamentals',group:'daily',symbols:part.map(r=>r.symbol).join(','),asOf},
            {signal,apiKey,persist:!manual},3);
          if(result.truncated||result.responses.some(r=>!Number.isFinite(r.fetchedAt)||r.fetchedAt>Date.now()))
            throw Error('Phản hồi thiếu trang hoặc sai thời điểm');
          for(const row of part)mergeDaily(row,result.rows,asOf);
        }
        publish('P/E, P/B từ VNDirect và bản lưu · ROE theo kỳ đã công bố hoặc trễ 60 ngày.');
      }catch{
        if(!signal.aborted)publish('Chưa tải đủ định giá. Đang hiển thị phần có dữ liệu.');
      }
    }
    return ()=>{controller.abort();observer.disconnect();};
  },[active,demo,market,asOf,quotes,apiKey,recent,retry]);
  const current=cache?.market===market?cache:null;
  return <section className="ov-card ov-hold" ref={panel}>
    <div className="ov-head"><h2><Layers3 size={18}/> Nền tảng doanh nghiệp</h2>
      <a href="#hold">Fundamental &amp; Hold <ArrowUpRight size={14}/></a></div>
    {demo?<p>Demo không dùng báo cáo doanh nghiệp thật.</p>:!current?<p>Đang đọc bản lưu cơ bản…</p>:<>
      <Aggregates rows={current.rows} asOf={asOf}/>
      <div className="ov-note" role="status">{current.message}</div>
      {recent&&!current.busy&&current.rows.some(r=>r.pe?.date!==asOf||r.pb?.date!==asOf)&&
        <button className="ov-link" onClick={()=>setRetry(n=>n+1)}>Cập nhật P/E và P/B còn thiếu</button>}
    </>}
  </section>;
}
