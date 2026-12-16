import {Macro} from '../research/Macro.jsx';
import {livePolicies,livePolicy,sectorEvidence} from '../hold/sector-evidence.mjs';
import {useEffect,useMemo,useRef,useState} from 'react';
import {today} from '../hold/catalog.mjs';
import {fields,policies,fiscalComparison,peerReference,resolveSector,sectorSignal,snapshotInputs,ruleText} from './sector.mjs';
import {sectorHistory} from '../hold/client.mjs';
import {readRecord,writeRecord,updateRecord} from '../hold/storage.mjs';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix} from '../quant/dates';
import {lists,theses,quadrant,valuationGap,validatePack,zone} from './valuation.mjs';
import {evaluate,periods} from './simulation.mjs';
import {macroAt,macroFields,tapeAt,mergeMacro} from './monitor.mjs';
import observed from '../../docs/examples/sector-finfo-2026-06.json';
import release from '../../docs/examples/macro-nso-2026-09.json';
import {models,scenario} from './scenarios.mjs';
import {examplePack} from './example.mjs';
import {sectorTapeExample} from './tape-example.mjs';

const n=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('vi-VN',{maximumFractionDigits:d}):'—';
const pct=v=>Number.isFinite(v)?n(v*100,1)+'%':'—';
const states=['Accumulation candidate','Cheap but risky','Fair value','Overvalued','Thiếu dữ liệu'];
function Table({labels,rows}){
 return <div style={{overflowX:'auto'}}><table className="hl-table"><thead><tr>{labels.map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{rows.map(([key,...cells])=><tr key={key}>{cells.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table>{!rows.length&&<p>Chưa có quan sát phù hợp.</p>}</div>;
}
function Pick({label,value,values,set}){
 return <label>{label}<select value={value} onChange={e=>set(e.target.value)}>{values.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>;
}
function snapshot(row,metric,years){
 const profile=livePolicy(row.symbol,row.industry?.name,row.form);
 const key=metric==='auto'?profile?.metric:metric,s=row.val?.stats?.[key]?.[years],p=s?.percentile;
 const evidence=profile?sectorEvidence(profile,row,today(),p):null;
 const sig=evidence?.signal??sectorSignal(null,p,{}),gap=valuationGap(row.val?.[key],s?.median);
 if(profile){
  const warnings=[...evidence.failures];
  if(key!==profile.metric)warnings.push('Chỉ tiêu tham khảo · ngành dùng '+profile.metric.toUpperCase());
  if(!row.val?.[key+'Check']?.ready)warnings.push('Chưa khớp giá và chỉ tiêu');
  if(warnings.length){
   if(sig.state==='Accumulation candidate')sig.state='Cheap but risky';
   sig.detail=warnings.join(' · ');
  }
 }
 return {row,key,s,p,gap,profile,inputs:snapshotInputs(row,today()),...sig,q:quadrant(p,sig.m)};
}
function History({snaps,work,busy}){
 const [selected,setSelected]=useState(''),[stored,setStored]=useState(null);
 const snap=snaps.find(r=>r.row.symbol===selected)||snaps.find(r=>r.profile),symbol=snap?.row.symbol,profile=snap?.profile;
 const storageKey=profile?'cycle-history:'+symbol+':'+profile.id:'';
 useEffect(()=>{let live=true;setStored(null);if(storageKey)readRecord(storageKey).then(h=>{if(live&&h)setStored(current=>current||h);});return()=>{live=false;};},[storageKey]);
 const history=stored&&stored.symbol===symbol&&stored.profile===profile?.id?stored:null;
 return <details className="panel hl-section"><summary>Lịch sử chỉ tiêu ngành từ 2020</summary><div className="hl-control-actions"><Pick label="Mã nghiên cứu" value={symbol||''} values={snaps.filter(r=>r.profile).map(r=>[r.row.symbol,r.row.symbol])} set={setSelected}/><button disabled={!profile||busy} onClick={()=>work(async options=>setStored(await sectorHistory(symbol,profile,options)))}>Tải lịch sử chỉ tiêu ngành</button></div>
 {history&&<><p>{history.rows.length} kỳ có dữ liệu · {history.rows.at(-1)?.date||'—'} → {history.rows[0]?.date||'—'} · VNDirect Finfo · bản cập nhật hiện tại. Ngày trong bảng là ngày kỳ tài chính.</p><Table labels={['Chỉ tiêu','Kỳ mới nhất','Thực tế','Median 3 năm (mẫu)','Median 5 năm (mẫu)']} rows={history.keys.map(k=>{const a=fiscalComparison(history.rows,k,3),b=fiscalComparison(history.rows,k,5),fmt=v=>k==='debtEquity'?n(v)+'×':pct(v);return [k,fields[k],a.last?.date,fmt(a.last?.values[k]),fmt(a.median)+' ('+a.count+')',fmt(b.median)+' ('+b.count+')'];})}/><p>Dữ liệu theo kỳ đang dùng phiên bản hiện có tại nguồn. So các kỳ trước của chính mã theo cùng mã chỉ tiêu. CFO/DT lũy kế chỉ so cùng tháng kết thúc kỳ.</p>{history.issues.length>0&&<p>{history.issues.join(' · ')}</p>}<Table labels={['Kỳ',...history.keys.map(k=>fields[k])]} rows={history.rows.map(r=>[r.date,r.date,...history.keys.map(k=><span title={r.codes[k]}>{k==='debtEquity'?n(r.values[k])+'×':pct(r.values[k])}</span>)])}/></>}
 <details><summary>Đối chiếu snapshot 5 mã · kỳ 30/06/2026</summary><Table labels={['Mã','Ngành','Chỉ tiêu quan sát','Động lượng','Nguồn']} rows={observed.map(r=>{const p=resolveSector(r.symbol),sig=sectorSignal(p,null,r.values);return [r.symbol,r.symbol,p.name,p.rules.map(x=>fields[x.field]+' '+(x.field==='debtEquity'?n(r.values[x.field])+'×':pct(r.values[x.field]))).join(' · '),pct(sig.m),<a href={r.source}>VNDirect</a>];})}/><p>Snapshot lưu ngày 25/10/2026. Giá trị thiếu hiển thị dấu gạch. Trang này dùng để kiểm tra cách đọc từng ngành.</p></details>
 <details><summary>MBB · tham khảo ROE/ROA thực tế theo năm</summary><Table labels={['Năm','ROE','ROA']} rows={[[2020,19.1,1.9],[2021,23.5,2.4],[2022,25.6,2.7],[2023,23.9,2.5],[2024,21.5,2.2],[2025,21.1,2]].map(([y,e,a])=>[y,y,n(e)+'%',n(a)+'%'])}/><p>ROE/ROA trên số dư bình quân đầu–cuối năm. Bảng tham khảo độc lập với TTM và backtest. <a href="https://taichinh.com/chung-khoan/mbb">Nguồn và cách tính</a></p></details></details>;
}
function Scenario(){
 const [key,setKey]=useState('rnav'),[inputs,setInputs]=useState({});
 const labels=models[key][1],v=scenario(key,labels.map((_,i)=>inputs[i]?.trim()?Number(inputs[i]):NaN));
 return <details className="panel hl-section"><summary>Kịch bản định giá theo ngành · RNAV, EV/EBITDA, DCF, ROIC, P/E chuẩn hóa</summary><p>Nhập giả định riêng cho doanh nghiệp. Kiểm tra phạm vi hợp nhất và chỉ trừ các nghĩa vụ chưa nằm trong giá trị tài sản. DCF dùng FCFF cuối năm, chiết khấu 5 năm và giá trị cuối kỳ.</p><div className="hl-control-actions"><Pick label="Phương pháp" value={key} values={Object.entries(models).map(([k,v])=>[k,v[0]])} set={k=>{setKey(k);setInputs({});}}/>{labels.map((label,i)=><label key={label}>{label}<input type="number" step="any" value={inputs[i]??''} onChange={e=>setInputs({...inputs,[i]:e.target.value})}/></label>)}</div><p>{key==='roic'?'ROIC theo vốn bình quân: '+pct(v):'Giá trị vốn chủ theo kịch bản: '+n(v,0)+' đ/CP'}</p></details>;
}
function Study({metric,years}){
 const [sector,setSector]=useState('');
 const [pack,setPack]=useState(null),[period,setPeriod]=useState('2020 → nay'),[capital,setCapital]=useState(100000000),[result,setResult]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;readRecord('cycle-study-pack').then(x=>{if(active&&x)setPack(p=>p||x);});return ()=>{active=false;};},[]);
 useEffect(()=>setResult(null),[pack,period,capital,years,metric,sector]);
 async function load(file){if(!file)return;try{if(file.size>12e6)throw Error('Giới hạn 12 MB.');const x=validatePack(JSON.parse(await file.text()));setPack(x);setSector('');setError('');await writeRecord('cycle-study-pack',x);}catch(e){setError(e.message);}}
 function run(){try{const options={metric,sectorId:sector,years,period,capital:Number(capital)};setResult([true,false].map(staged=>evaluate(pack,{...options,staged})));setError('');}catch(e){setResult(null);setError(e.message);}}
 return <section className="panel hl-section"><h3>Backtest tích sản theo ngày công bố</h3><p>Cùng vùng percentile, checklist và động lượng của ngành đã chọn. So sánh giải ngân bốn lần với giải ngân 85% một lần. Thoát tại percentile của chiến thuật ngành hoặc khi động lượng ngành của mã chuyển âm. Lệnh khớp ở giá mở cửa phiên sau.</p>
 <div className="hl-control-actions"><label>Nhập lịch sử một mã (.json)<input type="file" accept=".json" onChange={e=>load(e.target.files[0])}/></label><button onClick={()=>{setPack(examplePack());setSector('');setError('');}}>Dùng dữ liệu giả lập</button><Pick label="Ngành áp dụng cho giai đoạn" value={sector} set={setSector} values={ [['','Theo tệp / mã · '+(policies.find(p=>p.id===pack?.sectorId)?.name||resolveSector(pack?.symbol)?.name||'chọn ngành')],...policies.map(p=>[p.id,p.name]) ]}/><Pick label="Giai đoạn kiểm định" value={period} set={setPeriod} values={Object.keys(periods).map(k=>[k,k])}/><label>Vốn ban đầu (đ)<input type="number" min="1" value={capital} onChange={e=>setCapital(e.target.value)}/></label><button disabled={!pack} onClick={run}>So sánh hai chiến thuật</button></div>
 <p>{pack?pack.symbol+' · '+pack.source+' · '+pack.bars[0].date+' → '+pack.bars.at(-1).date:'Chọn tệp theo mẫu trong docs/CYCLE-DATA.md hoặc chạy ví dụ giả lập.'} · Phí mỗi chiều 0,15%, thuế bán 0,1%, trượt giá 0,1% mỗi chiều. Đây là giả định mô phỏng.</p>{error&&<p role="alert">{error}</p>}
 {result&&<><Table labels={['Giải ngân','Đủ điều kiện đánh giá / đủ percentile / phiên','Số lệnh','Lợi suất','Drawdown','Tiền cuối kỳ','CP cuối kỳ']} rows={result.map((r,i)=>[i,i?'85% một lần':'10 / 20 / 30 / 25%',r.eligible+' / '+r.covered+' / '+r.sessions,r.orders.length,pct(r.ret),pct(r.drawdown),n(r.cash,0),n(r.shares)])}/><p>{result[0].profileName} · {result[0].strategy} · mua từ P10 đến dưới P{result[0].entry}, thoát từ P{result[0].target}. Quan sát thực tế {result[0].first||'—'} → {result[0].last||'—'}. Phiên đầu đủ dữ liệu ngành và định giá: {result[0].firstEligible||'—'}. Mua và giữ 85% từ open sau phiên đầu đủ percentile: {pct(result[0].passive)}. Phiên thiếu độ phủ vẫn tính vào thời gian nắm giữ. Vị thế mở được định giá theo giá đóng cửa cuối kỳ.</p>{result.map((r,i)=><details key={i}><summary>Nhật ký {i?'một lần':'bốn giai đoạn'} · {r.orders.length} lệnh</summary><Table labels={['Ngày tín hiệu','Ngày khớp','Lệnh','Số CP','Giá (đ)','Điều kiện']} rows={r.orders.map(o=>[o.day,o.signal,o.day,o.side,n(o.qty),n(o.price),o.reason])}/></details>)}</>}</section>;
}
const tapePhases={Capitulation:'Bán tháo',Bottoming:'Tạo đáy',Downtrend:'Xu hướng giảm',Expansion:'Mở rộng đà tăng',Recovery:'Phục hồi'};
const exclusionText={
 missing:'Chưa tải giá',offSession:'Thiếu nến phiên đang xem',priceWindow:'Thiếu 61 nến giá hợp lệ',benchmark:'VNINDEX thiếu dữ liệu đối chiếu',calendar:'Lệch lịch 61 phiên với VNINDEX',noTrade:'Phiên đang xem không có giao dịch',volume:'Thiếu khối lượng hợp lệ để tính CMF20',
};
const tapeHeaders=['Phạm vi','Mẫu đồng phiên','Pha','Trên MA20','Đáy mới 60 phiên','Drawdown TB','RS60','CMF20','Hồi đỉnh'];

function TapeTable({scopes,expanded,onExpand}){
 return <div className="table-scroll cycle-tape-scroll"><table className="hl-table cycle-tape-table">
  <thead><tr>{tapeHeaders.map(column=><th key={column} scope="col">{column}</th>)}</tr></thead>
  <tbody>{scopes.map(row=>{
   const phase=row.id==='__market'?row.state:row.sectorState;
   return <tr key={row.id} className={row.id===expanded?'cycle-tape-selected':undefined}>
    <th scope="row"><button type="button" className="ticker" aria-expanded={row.id===expanded} aria-controls={row.id===expanded?'cycle-sample-detail':undefined} onClick={event=>onExpand(row.id,event.currentTarget)}>{row.name}</button></th>
    <td><strong>{row.n}/{row.total}</strong> <small>· {row.total?n(row.coverage,1)+'%':'—'}</small></td>
    <td className={row.ready&&phase?undefined:'cycle-tape-muted'}>{row.ready?tapePhases[phase]||phase||'Chưa xếp ngành':'Thiếu độ phủ'}</td>
    <td>{pct(row.breadth)}</td><td>{pct(row.lows)}</td><td>{pct(row.dd)}</td><td>{pct(row.rs)}</td><td>{n(row.cmf,3)}</td>
    <td>{row.ready&&row.recovered>0?`${n(row.recovery,0)} phiên`:'—'}{row.ready&&<small> · {row.recovered}/{row.n} mã</small>}</td>
   </tr>;
  })}</tbody>
 </table></div>;
}

function TapeSample({scope,session,onClose}){
 const exclusions=Object.entries(exclusionText).filter(([reason])=>scope.counts[reason]>0);
 const heading=useRef(null);
 useEffect(()=>{heading.current?.focus();},[scope.id]);
 return <section className="cycle-tape-detail" id="cycle-sample-detail" aria-labelledby="cycle-sample-title">
  <div className="hl-section-head"><div><h4 id="cycle-sample-title" ref={heading} tabIndex={-1}>Mẫu chi tiết · {scope.name}</h4><p>{scope.n}/{scope.total} mã đủ điều kiện{session?' ở phiên '+session:''}.</p></div><button type="button" className="button subtle" onClick={onClose}>Đóng chi tiết mẫu</button></div>
  {!scope.ready&&<p>Cần ít nhất 3 mã và 70% phạm vi của dòng này để xếp pha.</p>}
  {exclusions.length>0&&<ul className="cycle-tape-exclusions">{exclusions.map(([reason,label])=><li key={reason}>{label} · {scope.counts[reason]} mã</li>)}</ul>}
  <Table labels={['Mã','Điều kiện mẫu','RS60','CMF20']} rows={[
   ...scope.observations.map(read=>[read.symbol,<strong>{read.symbol}</strong>,'Đủ dữ liệu cùng phiên',pct(read.rs),n(read.cmf,3)]),
   ...scope.excluded.map(({symbol,reason})=>[symbol,<strong>{symbol}</strong>,exclusionText[reason]||'Thiếu dữ liệu','—','—']),
  ]}/>
 </section>;
}

function MacroEditor({save}){
 const [series,setSeries]=useState('cpi');
 const [busy,setBusy]=useState(false);
 async function submit(event){
   event.preventDefault();
   const data=Object.fromEntries(new FormData(event.currentTarget));
   setBusy(true);
   try{await save([{...data,value:Number(data.value),source:data.source.trim()}]);}
   finally{setBusy(false);}
 }
 return <details><summary>Thêm kỳ hoặc bản điều chỉnh</summary>
   <form className="hl-control-actions" onSubmit={submit}>
     <label>Chỉ tiêu<select name="series" value={series} onChange={e=>setSeries(e.target.value)}>
       {Object.entries(macroFields).map(([id,[label]])=><option key={id} value={id}>{label}</option>)}
     </select></label>
     <label>Ngày cuối kỳ<input required type="date" name="period" max={today()}/></label>
     <label>Ngày công bố<input required type="date" name="availableOn" max={today()}/></label>
     <label>Giá trị ({macroFields[series][1]})<input required type="number" step="any" name="value"/></label>
     <label>Nguồn công bố<input required name="source" placeholder="Cơ quan hoặc liên kết"/></label>
     <button disabled={busy} className="button subtle">Lưu quan sát</button>
   </form>
   <p>Giữ cùng ngày cuối kỳ khi nhập số liệu điều chỉnh, dùng ngày công bố mới. Tra cứu theo ngày để xem phiên bản đã biết.</p>
 </details>;
}

function Monitor({apiKey,feeds,membership,symbols,onIndustries,busy}){
 const [rows,setRows]=useState(release),[err,setErr]=useState(''),[day,setDay]=useState(today());
 const [example,setExample]=useState(null),[exampleDay,setExampleDay]=useState(null),[expanded,setExpanded]=useState(null);
 const opener=useRef(null);
 useEffect(()=>{let active=true;readRecord('cycle-macro').then(x=>{if(active&&x)setRows(old=>old===release?x:old);});return ()=>{active=false;};},[]);
 const sourceFeeds=example?.feeds||feeds;
 const shownDay=example?exampleDay||example.day:day;
 const latestDay=example?.day||today();
 const closed=useMemo(()=>Object.fromEntries(Object.entries(sourceFeeds).map(([symbol,feed])=>[
  symbol,{...feed,candles:Number.isFinite(feed.fetchedAt)?closedDaily(feed.candles||[],feed.fetchedAt):[]},
 ])),[sourceFeeds]);
 const cutoff=closed.VNINDEX?.candles.findLast(bar=>vnDateFromUnix(bar.time)<=shownDay);
 const session=cutoff?vnDateFromUnix(cutoff.time):null;
 const scope=example?.symbols||symbols,groups=example?.membership||membership;
 const tape=useMemo(()=>tapeAt(closed,session,groups,scope),[closed,session,groups,scope]);
 const macro=useMemo(()=>macroAt(rows,shownDay),[rows,shownDay]);
 const scopes=[...(tape.market?[tape.market]:[]),...tape.groups];
 const sample=scopes.find(row=>row.id===expanded);
 const unknown=tape.groups.find(row=>row.id==='__unknown');
 function changeDay(event){
  const next=event.target.value;
  if(!next||next>latestDay)return;
  if(example)setExampleDay(next);else setDay(next);
 }
 function toggleExample(){
  setExpanded(null);
  setExampleDay(null);
  setExample(example?null:sectorTapeExample());
 }
 function toggleScope(id,button){
  opener.current=button;
  setExpanded(expanded===id?null:id);
 }
 function closeSample(){
  setExpanded(null);
  opener.current?.focus();
 }
 const [notice,setNotice]=useState('');
 const [auto,setAuto]=useState(false);
 async function save(incoming,automatic=false){
   setNotice('');setErr('');
   try{
     const next=await updateRecord('cycle-macro',(old=[])=>mergeMacro(old,automatic?incoming.filter(r=>{
       const prev=old.filter(x=>x.series===r.series&&x.period===r.period).sort((a,b)=>b.availableOn.localeCompare(a.availableOn))[0];
       return !prev||prev.availableOn<r.availableOn&&prev.value!==r.value;
     }):incoming));
     setRows(next);setNotice('Đã lưu '+next.length+' quan sát và phiên bản.');
     window.dispatchEvent(new Event('tplus-macro'));
   }catch(e){setErr(e.message);}
 }
 async function load(file){
   if(!file)return;
   try{
     if(file.size>12e6)throw Error('Giới hạn 12 MB.');
     await save(JSON.parse(await file.text()));
   }catch(e){setErr(e.message);}
 }
 return <section id="chu-ky-nganh" className="panel hl-section cycle-tape">
  <div className="hl-section-head"><h3>Vĩ mô, đòn bẩy và chu kỳ ngành</h3><button type="button" className="button ghost" onClick={toggleExample}>{example?'Về dữ liệu của tôi':'Thử mẫu độ phủ ngành'}</button></div>
  <div className="hl-control-actions"><label>Biết đến ngày<input type="date" value={shownDay} max={latestDay} onChange={changeDay}/></label></div>
  <p className="cycle-tape-session" role="status">
   {session?<><strong>Phiên {session}</strong> · VNINDEX đã chốt{session!==shownDay?' · ngày tra cứu '+shownDay:''}</>:<>Chưa có phiên VNINDEX đã chốt tới ngày {shownDay}. Tải OHLCV Hold để đối chiếu.</>}
   {example&&<> · {example.label}</>}
  </p>
  {session&&tape.benchmark&&!tape.benchmark.ready&&<p>VNINDEX có {tape.benchmark.count}/{tape.benchmark.expected} phiên hợp lệ cho cửa sổ đối chiếu.</p>}
  <p>Mẫu đồng phiên tính trên toàn bộ phạm vi của từng dòng, kể cả mã chưa tải. Cần ít nhất 3 mã và 70% độ phủ để xếp pha. Bấm tên phạm vi để xem mã nào vào mẫu.</p>
  {unknown&&<div className="cycle-tape-unmapped"><p>{unknown.total} mã chưa có phân ngành trong phạm vi đang xem.</p>{!example&&onIndustries&&<button type="button" className="button subtle" disabled={busy} onClick={onIndustries}>Đồng bộ phân ngành VNDirect</button>}</div>}
  {scopes.length>0?<TapeTable scopes={scopes} expanded={expanded} onExpand={toggleScope}/>:<p>Danh sách Hold đang trống.</p>}
  {sample&&<TapeSample scope={sample} session={session} onClose={closeSample}/>}
  <details><summary>Cách tính và thời gian hồi đỉnh</summary><p>MA20, đáy mới, drawdown, RS60 và CMF20 dùng cùng một mẫu mã. Mỗi mã cần khớp 61 ngày với VNINDEX và có khối lượng hợp lệ trong cửa sổ CMF20. Drawdown so với đỉnh đóng cửa trong tối đa 252 phiên. Hồi đỉnh là số phiên trung bình của lần giá lấy lại đỉnh sau drawdown ít nhất 10%, chỉ tính nhịp đã hồi xong.</p></details>
  <details onToggle={e=>setAuto(e.currentTarget.open)}><summary>Vĩ mô & nguồn · {macro.regime}</summary>
   {auto&&!example&&shownDay===today()&&<Macro apiKey={apiKey} save={save} macro={macro} day={shownDay}/>}
   <p>Margin/free float {pct(macro.marginFloat)} · Margin/ADTV {n(macro.marginDays)} ngày.</p>
   {rows===release&&<p>Dữ liệu minh họa. Khi lưu, chỉ các quan sát bạn nhập được đưa vào sổ vĩ mô.</p>}
   <MacroEditor save={save}/>
   {notice&&<p role="status">{notice}</p>}
   <div className="hl-control-actions"><label>Nạp quan sát vĩ mô (.json)<input type="file" accept=".json" onChange={e=>load(e.target.files[0])}/></label></div>{err&&<p role="alert">{err}</p>}
   <Table labels={['Chỉ tiêu','Giá trị','Kỳ','Biết từ','Nguồn']} rows={Object.entries(macroFields).map(([key,[label,unit]])=>{const value=macro.series[key];return [key,label,value.valid?n(value.b.value)+' '+unit:value.b?'Quá hạn':'—',value.b?.period,value.b?.availableOn,/^https?:\/\//i.test(value.b?.source)?<a href={value.b.source} target="_blank" rel="noreferrer">Nguồn công bố</a>:value.b?.source];})}/>
  </details>
 </section>;
}

export default function CyclePanel({apiKey='',records,feeds,membership,symbols,onSymbol,onList,onFiscal,onIndustries=undefined,busy,work}){
 const [metric,setMetric]=useState('auto'),[years,setYears]=useState(3),[filter,setFilter]=useState('Tất cả'),[wl,selectList]=useState(Object.keys(lists)[0]);
 const [group,setGroup]=useState('');
 const snaps=useMemo(()=>records.map(r=>snapshot(r,metric,years)),[records,metric,years]);
 const ranked=useMemo(()=>snaps.map(s=>({...s,peers:peerReference(snaps,s)})),[snaps]);
 const shown=ranked.filter(r=>(!group||r.profile?.id===group)&&(filter==='Tất cả'||filter===r.state));
 return <><Monitor apiKey={apiKey} feeds={feeds} membership={membership} symbols={symbols} onIndustries={onIndustries} busy={busy}/><section className="panel hl-section"><h2>Định giá × chu kỳ kinh doanh</h2><div className="hl-control-actions"><Pick label="Watchlist nghiên cứu" value={wl} set={selectList} values={Object.keys(lists).map(k=>[k,k])}/><button disabled={busy} onClick={()=>onList(lists[wl].split(' ').join(', '))}>Dùng danh sách này</button><button disabled={busy||!records.length} onClick={onFiscal}>Tải chỉ tiêu theo kỳ cho danh sách</button><Pick label="Multiple" value={metric} set={setMetric} values={ [['auto','Tự chọn theo ngành'],['pe','P/E'],['pb','P/B']] }/><Pick label="Lịch sử" value={years} set={x=>setYears(Number(x))} values={[1,3,5,10].map(k=>[k,k+' năm'])}/><Pick label="Ngành tích sản" value={group} set={setGroup} values={[['','Tất cả ngành'],...livePolicies.map(p=>[p.id,p.name])]}/><Pick label="Lọc trạng thái" value={filter} set={setFilter} values={['Tất cả',...states].map(k=>[k,k])}/></div>
 <p>Watchlist {wl}: {lists[wl]}. Sau khi chọn danh sách, đồng bộ cơ bản và tải lịch sử P/E, P/B. Để có trục kinh doanh, mở mã và tải chỉ tiêu theo kỳ.</p>
 <p>Trái: định giá dưới P50 · Phải: từ P50. Hàng trên: động lượng TTM YoY theo ngành dương. Hàng dưới: âm. Chạm tên mã để xem kỳ báo cáo và dữ liệu gốc.</p>
 <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8}}>{['Accumulate','Quality hold','Value trap?','High risk'].map((q,i)=><div key={q} style={{padding:14,background:['#15392e','#203444','#443722','#432c32'][i],color:'#fff',borderRadius:8}}><b>{q}</b><div>{shown.filter(r=>r.q===q).map(r=><button key={r.row.symbol} onClick={()=>onSymbol(r.row.symbol)}>{r.row.symbol}</button>)}{!shown.some(r=>r.q===q)&&'—'}</div></div>)}</div>
 <Table labels={['Mã','Multiple','Median '+years+'N','Median 3N / 5N','Median cùng ngành (số mã)','Vùng định giá','Chiết khấu','Dư địa về median¹','Động lượng theo ngành','Phân loại','Kiểm tra theo ngành']} rows={shown.map(({row,key,s,p,m,state,gap,profile,detail,peers,inputs})=>[row.symbol,<button onClick={()=>onSymbol(row.symbol)}>{row.symbol}</button>,(key?.toUpperCase()||'—')+' '+n(row.val?.[key]),n(s?.median),[3,5].map(y=>n(row.val?.stats?.[key]?.[y]?.median)).join(' / '),n(peers.median)+' ('+peers.count+')',zone(p)||'Thiếu lịch sử',pct(gap?.discount),pct(gap?.upside),pct(m),state,profile?<details><summary>{profile.name} · {detail}</summary>{profile.rules.map(r=><div key={r.field}>{ruleText(r)} · thực tế {r.field==='debtEquity'?n(inputs[r.field])+'×':pct(inputs[r.field])}</div>)}<small>{profile.note}</small></details>:detail])}/>
 <p>¹ Giả định EPS hoặc BVPS giữ nguyên. Ví dụ 0,9x về 1,5x tương ứng chiết khấu 40% và dư địa 66,7%. Các ngưỡng là giả thuyết nghiên cứu. Mã chưa xác định ngành sẽ báo thiếu dữ liệu. P/E hoặc P/B chọn thủ công sẽ thay multiple khi lọc và khi backtest.</p></section>
 <History snaps={snaps} work={work} busy={busy}/><details className="panel hl-section"><summary>Quy tắc theo ngành</summary><Table labels={['Ngành','Định giá','Chiến thuật','Vùng vào / thoát','Chất lượng tối thiểu','Động lượng YoY','Đối chiếu chuyên sâu']} rows={livePolicies.map(p=>[p.id,p.name,p.metric.toUpperCase(),p.playbook.name,'P10–<P'+p.playbook.entry+' / ≥P'+p.playbook.exit,p.rules.map(ruleText).join(', '),p.momentum.map(k=>fields[k]).join(' + '),p.note])}/></details><details className="panel hl-section"><summary>Thời điểm rà soát theo mục đích nắm giữ</summary><Table labels={['Phong cách','Mã để nghiên cứu','Luận điểm','Khi nào rà soát']} rows={theses.map(x=>[x[0],...x])}/></details><Scenario/><Study metric={metric} years={years}/></>;
}
