import {useState,useEffect,useRef} from 'react';
import {syncFundamentalBoard} from '../hold/fundamental-batch.mjs';
import {today} from '../hold/catalog.mjs';
import {hasFundamentals} from '../overview/close-coverage';

export default function AutoResearch({research,quotes,feeds,membership,day,apiKey}){
 const [status,say]=useState(''),[revision,retry]=useState(0),[busy,set]=useState(false);
 const request=useRef(null),latest=useRef(research);
 latest.current=research;
 const {scope,hydrated}=research;
 useEffect(()=>{
  if(!scope||scope!==hydrated)return;
  const {companies,setCompanies}=latest.current,stamp=today();
  const symbols=quotes.map(q=>q.symbol).filter(symbol=>{
   const b=companies[symbol];
   return b?.batchVersion!==2||b.asOf!==stamp||!hasFundamentals(b,day)||
    b.industryName!==(membership[symbol]?.name??null)||b.quote.date<day&&Date.now()-b.fetchedAt>6*3600000;
  });
  if(!symbols.length){set(false);say('Đã kiểm tra cơ bản phiên '+day+'.');return;}
  const task=new AbortController(),signal=task.signal;
  request.current=task;
  set(true);say('Đang cập nhật cơ bản · '+symbols.length+' mã');
  const patch={};
  let done=0;
  async function fill(){
   try{
    await syncFundamentalBoard(symbols,companies,{apiKey,signal,feeds,membership,priceDay:day,background:true},(n,total,data)=>{
     signal.throwIfAborted();
     for(const s of symbols.slice(done,n))patch[s]=data[s];
     done=n;
     say('Cơ bản tự động · '+n+'/'+total+' mã');
    });
    const missing=symbols.filter(s=>patch[s]===companies[s]||!hasFundamentals(patch[s],day));
    say('Đã cập nhật cơ bản · '+(symbols.length-missing.length)+'/'+symbols.length+' mã cần tải có kỳ, giá và P/E hoặc P/B hợp lệ.'+(missing.length?' Còn thiếu '+missing.length+' mã.':''));
   }catch(e){
    if(!signal.aborted)say('Tạm dừng cập nhật · Giữ dữ liệu đã lưu · '+([401,403].includes(e.status)?'Nguồn từ chối xác thực':String(e)));
   }
   finally{
    if(request.current===task){
     if(Object.keys(patch).length)setCompanies(prev=>({...prev,...patch}));
     request.current=null;set(false);
    }
   }
  }
  void fill();
  return ()=>{request.current=null;task.abort();};
 },[scope,hydrated,quotes,feeds,membership,day,apiKey,revision]);
 if(!status)return null;
 return <div className="ov-note" role="status">{status} · {quotes.filter(q=>q.industry).length}/{quotes.length} mã có ngành · {busy?
  <button onClick={()=>{request.current?.abort();say('Đã dừng, giữ các lô đã tải.');}}>Dừng cập nhật cơ bản</button>:
  <button onClick={()=>retry(n=>n+1)}>Kiểm tra phần thiếu</button>}</div>;
}
