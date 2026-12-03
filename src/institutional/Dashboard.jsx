import {priceContexts,classifyFlows,hypotheses,hypothesisStudy} from './study.mjs';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {flowBoard} from './engine.mjs';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix} from '../quant/dates';
const fmt=v=>Number.isFinite(v)?v.toLocaleString('vi-VN',{maximumFractionDigits:2}):'—';
const pct=v=>Number.isFinite(v)?fmt(100*v)+'%':'—';
const bn=v=>Number.isFinite(v)?fmt(v/1e9):'—';
export function Institutional({feeds,analyses,onOpen,apiKey,mode}){
 const [data,setData]=useState([]),[source,setSource]=useState(''),[error,fail]=useState(''),[ready,setReady]=useState(false),[loading,busy]=useState(false),[n,windowSize]=useState(20),[day,setDay]=useState(''),[group,filter]=useState(''),[min,setMin]=useState(0),[symbol,choose]=useState('');
 useEffect(()=>{let alive=true;readRecord('institutional-cafef-v1').then(v=>{if(alive){setData(v?.rows||[]);setSource(v?.source||'');setReady(true);}});return()=>{alive=false;};},[]);
 const [query,setQuery]=useState('VCB'),[progress,setProgress]=useState('');
 const controller=useRef(null);
 useEffect(()=>()=>controller.current?.abort(),[mode]);
 async function load(symbols){
  if(controller.current||mode==='demo')return;
  const codes=[...new Set(symbols.map(s=>s.trim().toUpperCase()).filter(Boolean))];
  if(!codes.length||codes.some(s=>!/^[A-Z][A-Z0-9]{1,7}$/.test(s))){fail('Nhập mã cổ phiếu hợp lệ.');return;}
  const c=new AbortController();controller.current=c;busy(true);fail('');setProgress('');
  const updated=new Map(data.map(r=>[r.symbol+'/'+r.date,r])),issues=[];
  let count=0;
  try{
   for(const code of codes){
    c.signal.throwIfAborted();
    try{
     const res=await fetch('/api/institutional?symbol='+code,{signal:c.signal,headers:apiKey?{'x-market-key':apiKey}:{}});
     const out=await res.json();if(!res.ok)throw Error(out.error||'HTTP '+res.status);
     if(out.symbol!==code||!Array.isArray(out.rows))throw Error('Sai mã hoặc dữ liệu không hợp lệ.');
     if(!out.rows.length)issues.push(code+' chưa có phiên.');
     for(const [side,msg] of Object.entries(out.errors))issues.push(code+' '+(side==='f'?'ngoại':'tự doanh')+' · '+msg);
     for(const r of out.rows){
      const k=r.symbol+'/'+r.date,old=updated.get(k);
      updated.set(k,{...r,v:old?.v??null,f:r.f??old?.f??null,p:r.p??old?.p??null});
     }
    }catch(e){if(c.signal.aborted)throw e;issues.push(code+' · '+e.message);}
    setProgress(++count+'/'+codes.length+' mã đã tra');
   }
  }catch(e){if(!c.signal.aborted)issues.push(e.message);}finally{
   const rows=[...updated.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.symbol.localeCompare(b.symbol));
   const source='CafeF · API';await writeRecord('institutional-cafef-v1',{rows,source});setSource(source);setData(rows);setDay('');
   fail([c.signal.aborted?'Đã dừng.':'',...issues.slice(0,5),issues.length>5?'Còn '+(issues.length-5)+' cảnh báo.':''].filter(Boolean).join(' · '));
   controller.current=null;busy(false);
  }
 }
 const [turnScope,setTurnScope]=useState('total');
 async function fillTurnover(){
  fail('');busy(true);
  try{
   const activity=new Map();
   for(const [symbol,feed] of Object.entries(feeds||{})){
    for(const r of feed.activity?.rows||[]){
     if(!Number.isFinite(r.matchedValue)||r.matchedValue<0)continue;
     if(turnScope==='total'&&(!Number.isFinite(r.putThroughValue)||r.putThroughValue<0))continue;
     activity.set(r.date+symbol,r.matchedValue+(turnScope==='total'?r.putThroughValue:0));
    }
   }
   let filled=0;
   const rows=data.map(r=>{
    const value=activity.get(r.date+r.symbol);
    if(r.v!=null||!(value>0))return r;
    filled++;return {...r,v:value};
   });
   if(!filled)throw Error('Chưa có GTGD cùng mã và ngày để bổ sung. Hãy quét giá để bổ sung.');
   const updated=source+' · GTGD '+(turnScope==='total'?'gồm thỏa thuận':'khớp lệnh');
   await writeRecord('institutional-cafef-v1',{rows,source:updated});setData(rows);setSource(updated);
  }catch(e){fail(e.message);}finally{busy(false);}
 }
 const bench=feeds?.VNINDEX;
 const dates=useMemo(()=>[...new Set(bench?.candles?.length?closedDaily(bench.candles,bench.fetchedAt).map(b=>vnDateFromUnix(b.time)):data.map(r=>r.date))].sort(),[bench,data]);
 const available=dates.filter(d=>d<= (data.at(-1)?.date||'')),asOf=day||available.at(-1);
 const rows=useMemo(()=>flowBoard(data,dates,n,asOf||''),[data,dates,n,asOf]);
 const bySymbol=new Map(analyses.map(a=>[a.row.symbol,a]));
 const context=useMemo(()=>{
  const m=new Map();
  if(!bench)return m;
  for(const symbol of new Set(data.map(r=>r.symbol))){
   const feed=feeds[symbol];if(!feed)continue;
   const c=closedDaily(feed.candles,feed.fetchedAt).filter(b=>vnDateFromUnix(b.time)<=asOf).slice(-45);
   const b=closedDaily(bench.candles,bench.fetchedAt).filter(b=>vnDateFromUnix(b.time)<=asOf).slice(-50);
   if(c.length&&vnDateFromUnix(c.at(-1).time)===asOf)m.set(symbol,priceContexts(c,b).at(-1));
  }
  return m;
 },[data,feeds,bench,asOf]);
 const enriched=rows.map(r=>({...r,labels:classifyFlows(r,context.get(r.symbol))}));
 const filtered=enriched.filter(r=>(!group||r.quadrant===group||r.labels.includes(group))&&Math.abs(r.streak)>=min);
 const points=filtered.filter(r=>r.f.ratio!=null&&r.p.ratio!=null),max=Math.max(.001,...points.flatMap(r=>[Math.abs(r.f.ratio),Math.abs(r.p.ratio)]));
 const current=filtered.find(r=>r.symbol===symbol)||filtered[0],covered=rows.filter(r=>r.f.net!=null);
 const [rule,setRule]=useState(hypotheses[0]),[test,setTest]=useState(null),[cost,setCost]=useState(40);
 useEffect(()=>{setTest(null);},[current?.symbol,asOf,n,rule,cost,data,feeds]);
 function study(){
  const feed=feeds[current.symbol];
  setTest(hypothesisStudy(data.filter(r=>r.symbol===current.symbol),dates,closedDaily(feed.candles,feed.fetchedAt),closedDaily(bench.candles,bench.fetchedAt),n,rule,asOf,cost));
 }
 if(mode==='demo')return <section className="panel"><h2>Khối ngoại & tự doanh</h2><p>Chuyển sang dữ liệu thật để tra giao dịch theo phiên.</p></section>;
 return <section className="panel hl-section"><h2>Khối ngoại & tự doanh</h2><p>CafeF · giá trị mua trừ bán, theo ngày nguồn công bố. Mỗi lần tra tối đa 250 dòng gần nhất mỗi nguồn. Có thể chậm hơn phiên giá đang quét.</p>
 <div className="hl-control-actions"><label>Mã cần tra<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="VCB, HPG, MBB"/></label>
 <button className="button primary" disabled={!ready||loading} onClick={()=>load(query.split(/[,\s]+/))}>Tra dữ liệu</button>
 <button className="button ghost" disabled={!ready||loading||!analyses.length} onClick={()=>load(analyses.map(a=>a.row.symbol))}>Đồng bộ {analyses.length} mã đã quét</button>
 {loading&&<button className="button ghost" onClick={()=>controller.current?.abort()}>Dừng</button>}<span role="status">{progress}</span></div>
 <div className="hl-control-actions"><label>Cửa sổ<select value={n} onChange={e=>windowSize(+e.target.value)}>{[5,10,20,40,60,120,252,504].map(x=><option key={x} value={x}>{x} phiên</option>)}</select></label>
 <label>Đến ngày<select value={asOf||''} onChange={e=>setDay(e.target.value)}>{available.slice().reverse().map(d=><option key={d}>{d}</option>)}</select></label>
 <label>Nhóm<select value={group} onChange={e=>filter(e.target.value)}><option value="">Tất cả</option>{[...new Set(enriched.flatMap(r=>[r.quadrant,...r.labels]))].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Chuỗi đồng thuận tối thiểu<input type="number" min="0" value={min} onChange={e=>setMin(Math.max(0,+e.target.value))}/></label></div>
 {data.length>0&&<div className="hl-control-actions"><label>Cơ sở GTGD dùng đối chiếu<select value={turnScope} onChange={e=>setTurnScope(e.target.value)}><option value="total">Khớp lệnh + thỏa thuận</option><option value="matched">Chỉ khớp lệnh</option></select></label><button className="button ghost" disabled={loading} onClick={fillTurnover}>Bổ sung GTGD trống từ dữ liệu đã quét</button></div>}
 {error&&<p role="alert">{error}</p>}<p>{source||'Chưa tra dữ liệu'} · {data.length} dòng · Lịch {bench?.candles?.length?'VNINDEX':'các ngày nguồn trả về (có thể thiếu phiên)'} · Ngoại mua ròng {covered.filter(r=>r.f.net>0).length}/{covered.length} mã đủ cửa sổ · tổng {rows.length} mã.</p>
 {points.length>0&&<svg viewBox="0 0 640 300" style={{width:'100%',maxHeight:330}} aria-label="Ma trận tỷ lệ mua ròng trên GTGD">
 <rect x="52" y="18" width="560" height="240" fill="#182537"/><path d="M332 18v240 M52 138h560" stroke="#95a3b1"/><text x="55" y="15" fill="#afcad7">↑ Tự doanh mua</text><text x="370" y="280" fill="#afcad7">Ngoại mua →</text>
 {points.map(r=><g key={r.symbol} onClick={()=>choose(r.symbol)}><circle cx={332+259*r.f.ratio/max} cy={138-105*r.p.ratio/max} r={r===current?8:5} fill={r.p.net>0?'#58ddae':'#f89888'}><title>{r.symbol} · ngoại {pct(r.f.ratio)} · tự doanh {pct(r.p.ratio)}</title></circle>{r.symbol===current?.symbol&&<text x={336+259*r.f.ratio/max} y={132-105*r.p.ratio/max} fill="white">{r.symbol}</text>}</g>)}</svg>}
 <div className="table-scroll"><table><thead><tr>{['Mã','Ngoại (tỷ đ)','Tự doanh (tỷ đ)','Ròng / GTGD ngoại · TD','Phiên mua ngoại · TD','Chuỗi +/-','Giả thuyết'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{filtered.map(r=><tr key={r.symbol}><td><button onClick={()=>choose(r.symbol)}>{r.symbol}</button></td><td>{bn(r.f.net)}</td><td>{bn(r.p.net)}</td><td>{pct(r.f.ratio)} · {pct(r.p.ratio)}</td><td>{pct(r.f.buy)} · {pct(r.p.buy)}</td><td>{r.streak}</td><td>{[r.quadrant,...r.labels].join(' · ')}</td></tr>)}</tbody></table></div>
 {current&&<><h3>{current.symbol} · {asOf}</h3>{[['f','Khối ngoại'],['p','Tự doanh']].map(([k,label])=>{
 const last=data.filter(r=>r.symbol===current.symbol&&r.date<=asOf&&Number.isFinite(r[k])).at(-1);
 return <p key={k}>{label} · phiên gần nhất {last?.date||'—'} · ròng {bn(last?.[k])} tỷ đồng</p>;
 })}{[['Ngoại',current.f],['Tự doanh',current.p]].map(([name,v])=><p key={name}>{name} · ròng 5/20/60 phiên (tỷ đ) {bn(v.t5)} / {bn(v.t20)} / {bn(v.t60)} · TB5 − TB20 {bn(v.acc)} tỷ đ/phiên · Z tỷ lệ phiên cuối so 60 phiên trước {fmt(v.z)} · phủ {v.count}/{n}</p>)}{bySymbol.has(current.symbol)&&<button className="button ghost" onClick={()=>onOpen(current.symbol)}>Chart & ticket</button>}</>}
 {current&&<details><summary>Kiểm định giả thuyết trên mã đang chọn</summary><p>Giả định số liệu ròng đã công bố trước mở cửa phiên sau. Mua giả lập ở open kế tiếp, đo tới close phiên thứ năm. Với nhãn rủi ro, lợi suất thấp là dấu hiệu cần kiểm tra. Tách thời gian 70/30 và bỏ lệnh vượt ranh giới.</p>
 <div className="hl-control-actions"><label>Giả thuyết<select value={rule} onChange={e=>setRule(e.target.value)}>{hypotheses.map(h=><option key={h}>{h}</option>)}</select></label><label>Chi phí hai chiều (bp)<input type="number" min="0" value={cost} onChange={e=>setCost(Math.max(0,+e.target.value))}/></label><button className="button ghost" disabled={!bench||!feeds[current.symbol]} onClick={study}>Kiểm định 5 phiên</button></div>
 {!bench||!feeds[current.symbol]?<p>Cần OHLCV thật của mã và VNINDEX.</p>:null}
 {test&&<><p>Mốc chia {test.cut||'—'}</p>{[['70% đầu',test.first],['30% sau',test.test]].map(([l,v])=><p key={l}>{l} · {v.count} lệnh, trung bình ròng {pct(v.mean)} · đối chứng định kỳ {v.baselineN} lệnh / {pct(v.baseline)}</p>)}</>}</details>}
 </section>;
}
