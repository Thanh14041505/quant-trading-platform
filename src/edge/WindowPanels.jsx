import {useEffect,useMemo,useState} from 'react';
import {phaseNames} from './reversal-study.mjs';
import {phaseList} from './exit-paths.mjs';
import {methods} from './radar-rules.mjs';
import {testPaths,ruleTable,paths,longComparison,matchedNow} from './rule-window.mjs';
import {confirmations,orders,recoveryStats} from './recovery.mjs';

const price=v=>Number.isFinite(v)?Math.round(v).toLocaleString('vi-VN'):'—';
const num=(v,unit='')=>Number.isFinite(v)?v.toFixed(2).replace('.',',')+unit:'—';
const label=k=>paths[k]?.[0]??'Chưa chọn';
const groups=arr=>[...new Set(arr.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi'));
function Stat({v,delta=false}){return <span className={v>0?'up':v<0?'down':''}>{num(v,delta?' đpt':'%')}</span>;}
function Choice({title,value,options,set}){
 return <select aria-label={title} value={value} onChange={e=>set(e.target.value)}>
  {Object.entries(options).map(([k,v])=><option key={k} value={k}>{v}</option>)}
 </select>;
}
function Scope({title,stocks,scope,set}){
 const update=key=>v=>set(cur=>({...cur,[key]:v}));
 return <>
  <Choice title={'Pha '+title} value={scope.phase} set={update('phase')} options={{'':'Mọi pha',...Object.fromEntries(phaseList.map(p=>[p,phaseNames[p]]))}}/>
  <Choice title={'Ngành '+title} value={scope.industry} set={update('industry')} options={{'':'Mọi ngành',...Object.fromEntries(groups(stocks.map(s=>s.industry)).map(x=>[x,x]))}}/>
  <input aria-label={'Mã '+title} value={scope.query} placeholder="ACB, MSB, ABB" onChange={e=>update('query')(e.target.value)}/>
 </>;
}
const selection={phase:'',industry:'',query:''};

export function Recovery({result,rows,open}){
 const {events,windows,cut,limit}=result.recovery;
 const [scope,set]=useState(selection),[key,choose]=useState('reclaim'),[order,enter]=useState('pull');
 const [all,expand]=useState(false),[reason,filter]=useState('');
 const {phase,industry,query}=scope;
 const terms=query.trim().toUpperCase().split(/[,\s]+/).filter(Boolean);
 const include=e=>(!industry||e.industry===industry)&&(!terms.length||terms.includes(e.symbol));
 const live=events.filter(t=>t.signal===limit&&include(t));
 const waiting=windows.filter(t=>{
  if(t.age>=5||!include(t))return false;
  const keys=events.filter(e=>e.start===t.start&&e.symbol===t.symbol).map(e=>e.key);
  return keys.includes('reclaim')?!keys.includes('retest'):t.age<3;
 });
 const sample=events.filter(t=>t.signal<limit&&(all||t.signal>=cut)&&include(t)&&(!phase||phase===t.phase));
 const subset=sample.filter(t=>t.key===key),plan=t=>order==='support'?t.near:t.normal;
 const base=recoveryStats(subset,order,limit);
 const list=subset.filter(t=>!reason||plan(t).reasons.includes(reason)).sort((a,b)=>b.signal-a.signal||a.symbol.localeCompare(b.symbol));
 const reset=()=>filter('');
 const line=(t,n)=>{
  const p=plan(t),r=t.trades[order],now=t.signal===limit;
  const status=now?(p.eligible?'Có vùng thử':'Thiếu điều kiện'):
    t.signal+11>=limit||r.end>=limit?'Chưa đủ kỳ':({blocked:'Vướng điều kiện',new:'Chờ',open:'Đang mở',done:'Đã bán',miss:'Không khớp'})[r.state];
  return <tr key={n}><td><button onClick={()=>open(t.symbol)}>{t.symbol}</button><small>{t.industry}</small></td>
   <td>{t.origin}<small>{num(t.change,'%')} · {num(t.volume,'× KL')}</small></td>
   <td>{t.day} · {confirmations[t.key]}<small>{phaseNames[t.initial]} → {phaseNames[t.phase]} · {price(t.price)} đ</small></td>
   <td>{p.zone?price(p.zone.low)+' – '+price(p.zone.high):'Chưa có vùng'}<small>SL {price(p.stop)} · TP {price(p.target)}</small>
    <small>R:R {num(p.rr)} · cần {num(p.required)}{p.ceiling>0?' · trần '+price(p.ceiling):''}</small></td>
   <td><b className={p.eligible?'up':'amber'}>{status}</b><small>{r.reason||p.reasons.join(' · ')}</small>{p.freed&&<small>Chỉ vướng R:R</small>}
    {r.entry&&<small>{r.entry} · {price(r.price)} → {r.exit??'đang mở'}</small>}</td>
   <td>{now?<>{rows.find(x=>x.symbol===t.symbol)?.status??'Chưa có vé'}</>:t.signal+11<limit&&r.end<limit?<><Stat v={r.net}/>{r.breach&&<small className="down">SL trước T+3</small>}</>:'—'}</td>
  </tr>;
 };
 const table=(list,now)=><div className="ed-scroll"><table aria-label={now?'Hồi vừa báo':'Lịch sử hồi'}><thead><tr>
  <th>Mã</th><th>Ngày giảm</th><th>Ngày xác nhận</th><th>Vùng thử · đồng</th><th>Diễn biến</th><th>{now?'Scanner':'Ròng'}</th>
 </tr></thead><tbody>{list.map(line)}</tbody></table>{!list.length&&<p>Không có tín hiệu khớp bộ lọc.</p>}</div>;
 return <>
  <div className="ed-controls">
   <Scope title="hồi" stocks={rows} scope={scope} set={fn=>{set(fn);reset();}}/>
   <Choice title="Cách khớp khi hồi" value={order} set={v=>{enter(v);reset();}} options={orders}/>
   <label><input type="checkbox" checked={all} onChange={e=>{expand(e.target.checked);reset();}}/> Toàn lịch</label>
  </div>
  <h4>{result.day} · {phaseNames[result.phase]} · {new Set(live.map(t=>t.symbol)).size} mã xác nhận</h4>
  <p>Pha và mốc thời gian chỉ lọc lịch sử. Mỗi dòng là một cách xác nhận. Kế hoạch nghiên cứu có hiệu lực một phiên, chỉ Scanner cấp vé.</p>
  {table(live,true)}
  <details><summary>Còn thời gian xác nhận hoặc kiểm tra lại · {waiting.length} mã</summary>
   <div className="ed-controls">{waiting.map(w=><button key={w.symbol} onClick={()=>open(w.symbol)}>{w.symbol} · {w.age} phiên · mốc {price(w.floor)}</button>)}</div>
   <p>Xét lấy lại hỗ trợ trong ba phiên đầu. Sau đó chỉ kiểm tra lại nếu đã lấy lại hỗ trợ. Hết hạn sau phiên thứ năm.</p>
  </details>
  {result.quick?<p>Đang tính lịch sử…</p>:<>
   <h4>So cách xác nhận · {all?'Toàn lịch':'Từ '+result.validation[0]} · {phaseNames[phase]??'Mọi pha'}</h4>
   <div className="ed-scroll"><table aria-label="So cách khớp khi hồi"><thead><tr>
    <th>Xác nhận</th><th>Vào lệnh</th><th>Báo / vướng</th><th>Trượt / chờ</th><th>Khớp / cụm</th><th>Ròng / lãi</th><th>Phí ×2</th><th>Hơn chỉ số</th><th>Đều cụm / bỏ nhất</th><th>SL sớm</th>
   </tr></thead><tbody>{Object.entries(confirmations).flatMap(([k,name])=>Object.keys(orders).map(m=>{
    const s=recoveryStats(sample.filter(t=>t.key===k),m,limit);
    return <tr key={k+m} className={k===key&&m===order?'ed-selected':''}>
     <td><button onClick={()=>{choose(k);enter(m);reset();}}>{name}</button></td><td>{orders[m]}</td>
     <td>{s.total} / {s.blocked}</td><td>{s.miss} / {s.pending}</td><td>{s.n} / {s.blocks}</td><td><Stat v={s.net}/><small>{s.win} lãi</small></td>
     <td><Stat v={s.heavy}/></td><td><Stat v={s.excess} delta/></td><td><Stat v={s.equal}/><small><Stat v={s.omit}/></small></td><td>{s.breach}</td>
    </tr>;
   }))}</tbody></table></div>
   <h4>{confirmations[key]} · {orders[order]}</h4>
   <p>So riêng {base.rawN} lượt mở phiên sau và SL 2 ATR, ròng <Stat v={base.raw}/>. Đối chứng này bỏ yêu cầu vùng và vốn, có thể khác tập khớp. Trong {base.blocked} lượt vướng điều kiện, bỏ riêng yêu cầu R:R tạo thêm {base.freed} vùng đủ lô. Không dùng các vùng này để tính lãi.</p>
   <div className="ed-controls"><button aria-pressed={!reason} onClick={reset}>Tất cả · {subset.length}</button>
    {Object.entries(base.reasons).sort((a,b)=>b[1]-a[1]).map(([k,n])=><button key={k} aria-pressed={reason===k} onClick={()=>filter(k)}>{k} · {n}</button>)}</div>
   {table(list,false)}
  </>}
  <p>Giảm ≥8% trong 5 phiên, chạm đáy 20 phiên và KL ≥1,6 lần bình quân trước đó. Không xác định được nguyên nhân bán. Thử hồi xanh trên giữa nến bán, lấy lại hỗ trợ trong 3 phiên, hoặc kiểm tra lại với KL thấp hơn trong 5 phiên. SL dưới đáy 0,25 ATR, TP tại MA20, tối đa 10 phiên. Khi xuyên SL trước T+3, đợi lần bán được đầu tiên. Cụm 20 phiên tính đều. Một mã có thể thuộc nhiều hàng và vướng nhiều điều kiện. Mẫu ít chỉ để theo dõi.</p>
 </>;
}

export function RuleWindow({input,offline,visible,open}){
 const [run,start]=useState(null),[state,set]=useState({});
 useEffect(()=>{
  if(!input||run?.input!==input)return;
  let alive=true;
  const worker=new Worker(new URL('./rule-window.worker.js',import.meta.url),{type:'module'});
  set({input});
  worker.onmessage=e=>{if(alive)set({input,...e.data});};
  worker.onerror=()=>{if(alive)set({input,error:'Không mở được bộ kiểm định.'});};
  worker.postMessage(input);
  return ()=>{alive=false;worker.terminate();};
 },[run,input]);
 if(!visible)return null;
 const report=offline??(input&&state.input===input?state.report:null);
 if(!report){
  const waiting=input&&run?.input===input&&!state.error;
  return <div className="ed-controls">
   {waiting?<><span role="status">Đang so cách thoát · {state.done??0}/{input.quotes.length} mã</span><button onClick={()=>start(null)}>Dừng</button></>:
    <button disabled={!input} onClick={()=>start({input})}>Kiểm định {methods.length} quy tắc</button>}
   <p>{state.input===input&&state.error||'Chạy riêng trên rổ đã quét. Có thể mất vài phút. Bản tính được lưu theo dữ liệu và cấu hình.'}</p>
  </div>;
 }
 return <RuleResults report={report} message={offline?'Bản ngoại tuyến':state.cached?'Đã đọc bản lưu':state.saved?'Đã lưu trên máy':'Chưa lưu được'} open={open}/>;
}

function RuleResults({report,open,message}){
 const [scope,set]=useState({...selection,phase:report.phase==='UNKNOWN'?'':report.phase,family:'',active:false}),[id,select]=useState('');
 const list=useMemo(()=>ruleTable(report,scope),[report,scope]);
 const item=list.find(t=>t.id===id)??list[0];
 const active=new Set(list.flatMap(m=>m.live.map(t=>t.symbol)));
 const liquid=report.stocks.filter(s=>s.liquid&&active.has(s.symbol)).length;
 const matches=useMemo(()=>matchedNow(report,list),[report,list]);
 const counts=k=>report.stocks.reduce((a,s)=>a+s[k],0);
 return <>
  <div className="ed-controls"><Scope title="so quy tắc" stocks={report.stocks} scope={scope} set={set}/>
   <Choice title="Họ so quy tắc" options={{'':'Mọi họ',...Object.fromEntries(groups(methods.map(m=>m.family)).map(k=>[k,k]))}} value={scope.family} set={family=>set({...scope,family})}/>
   <label><input type="checkbox" checked={scope.active} onChange={e=>set({...scope,active:e.target.checked})}/> Có mã đang báo</label>
   <button onClick={()=>set({...selection,family:'',active:false})}>Xem toàn rổ</button>
  </div>
  <div className="ed-ranges">
   <div>Đang báo · {phaseNames[report.phase]}<b>{active.size} mã · {liquid} đủ giá và KL</b></div>
   <div>Quy tắc trong phạm vi<b>{list.length} / {methods.length}</b></div>
   <div>Qua kiểm định kỳ thoát<b>{list.filter(s=>s.choice!=null).length} quy tắc</b></div>
  </div>
  <div className="ed-controls"><strong>Đúng mã, quy tắc và pha phiên chốt · {new Set(matches.map(t=>t.symbol)).size} mã</strong>
   {matches.map(m=><button key={m.symbol+m.id} onClick={()=>{select(m.id);set({...scope,phase:report.phase,query:m.symbol});}}>{m.symbol} · {m.id} · {label(m.choice)} · {m.fit.n} lệnh kiểm tra</button>)}
  </div>
  <p>{message} · {report.day} · {report.stocks.length} mã đã tính. Pha VNINDEX chỉ lọc lịch sử. Dòng khớp phiên chốt luôn kiểm tra riêng mã, đúng pha hiện tại, đã qua giá và thanh khoản. Đang báo lấy tín hiệu gốc phiên chốt, kể cả mã thiếu thanh khoản. Mỗi phép thử là một lệnh độc lập.</p>
  <div className="ed-scroll"><table aria-label="Toàn bộ phương pháp và kỳ thoát"><thead><tr>
   <th>Chọn phương pháp</th><th>Đang báo</th><th>Lệnh / cụm</th><th>T+10</th><th>Ứng viên toàn lịch</th><th>Chọn trước</th><th>Đoạn lãi</th><th>Đủ bằng chứng</th>
  </tr></thead><tbody>{list.map(s=><tr key={s.id} className={s===item?'ed-selected':''}>
   <td><button onClick={()=>select(s.id)}>{s.id}</button><small>{s.label}</small></td>
   <td>{s.live.length} mã<small>{s.live.slice(0,3).map(v=>v.symbol).join(' · ')}</small></td>
   <td>{s.n} / {s.grid[2].blocks}</td><td><Stat v={s.grid[2].net}/></td>
   <td>{label(s.candidate)}</td><td><Stat v={s.fit.net}/><small>{s.fit.n} lệnh</small></td>
   <td>{s.folds.filter(f=>f.net>0).length}/3</td><td>{label(s.choice)}</td>
  </tr>)}</tbody></table>{!list.length&&<p>Không có quy tắc khớp.</p>}</div>
  {item&&<Method key={item.id} item={item} report={report} open={open}/>}
  <details><summary>Cách đọc và độ phủ · {report.issues.length} mã bỏ qua</summary>
   <p>Toàn rổ có {counts('signals')} lượt mã và ngày báo, {counts('screened')} lượt dưới giá hoặc thanh khoản, {counts('miss')} lượt không khớp hoặc thiếu mốc, {counts('unready')} lượt chưa đủ kỳ. {report.issues.join(' · ')}</p>
   <p>Mua mở phiên kế. T+3 đến T+60 dùng SL 2 ATR. MA20 và bám đỉnh giữ tối đa 60 phiên. Giữ 60 không có SL. Bán sớm nhất T+3, hoãn khi khóa sàn. Mỗi mã và quy tắc chỉ lấy lượt kế sau khi hết cửa sổ 60 phiên và đã thoát. Chỉ số đối chứng dùng mở cửa ngày bán. Pha VNINDEX theo Scanner, có thể khác Radar dùng độ rộng.</p>
   <p>Chọn trước từng đoạn bằng lệnh kết thúc trước đó. Cần 12 lệnh, 4 cụm 20 phiên, lãi sau phí đôi, vượt chỉ số và còn lãi khi bỏ cụm tốt nhất. Đổi khỏi T+10 phải còn cải thiện khi bỏ cụm chênh tốt nhất. Để ghi nhận kỳ cần đạt ở nửa lịch sau, bộ chọn đạt và có ít nhất hai đoạn lãi. Kết quả có thể do thử nhiều phương án và thiên lệch rổ hiện tại. Chỉ dành cho nghiên cứu.</p>
  </details>
 </>;
}

function Method({item,report,open}){
 const [scope,set]=useState('symbol'),[only,toggle]=useState(false);
 const members=useMemo(()=>{
  const entries=new Map();
  const group=t=>{
   const k=t[scope]||'Thiếu ngành';
   if(!entries.has(k))entries.set(k,{k,list:[],now:[]});
   return entries.get(k);
  };
  for(const t of item.events)group(t).list.push(t);
  for(const t of item.live)group(t).now.push(t);
  return [...entries.values()].map(g=>({...g,...testPaths(g.list,report.cuts)}))
   .sort((a,b)=>Number(b.choice!=null)-Number(a.choice!=null)||Number(!!b.now.length)-Number(!!a.now.length)||b.n-a.n);
 },[scope,item,report]);
 const live=members.filter(r=>!only||r.now.length);
 return <section aria-label="Chi tiết kỳ thoát theo quy tắc" className="ed-route-detail">
  <h4>{item.id} · {item.note}</h4>
  <p>{item.live.length} mã đang báo. Kết quả từng mã, từng ngành ở dưới. Pha đang tra có thể khác pha phiên chốt.</p>
  <div className="ed-controls">{item.live.map(s=><button key={s.symbol} onClick={()=>open(s.symbol)}>{s.symbol}{s.liquid?'':' · giá/KL yếu'}</button>)}</div>
  <div className="ed-scroll"><table aria-label="Tám cách bán cùng điểm vào">
   <thead><tr><th>Cách bán</th><th>Lệnh / cụm</th><th>Ròng</th><th>Kỳ lãi</th><th>Hơn chỉ số</th><th>Phí ×2</th><th>Bỏ cụm tốt</th><th>So T+10 theo cụm</th><th>Bất lợi TB</th><th>Giữ TB</th></tr></thead>
   <tbody>{item.grid.map(s=><tr key={s.path} className={item.choice===s.path?'ed-selected':''}>
    <td>{label(s.path)}{s.path===item.candidate&&<small>Ứng viên</small>}</td><td>{s.n} / {s.blocks}</td>
    <td><Stat v={s.net}/></td><td>{num(s.win,'%')}</td><td><Stat v={s.excess} delta/></td><td><Stat v={s.heavy}/></td>
    <td><Stat v={s.trimmed}/></td><td><Stat v={s.lift} delta/></td><td>{num(s.mae,'%')}</td><td>{num(s.days,' phiên')}</td>
   </tr>)}</tbody>
  </table></div>
  <h4>Chọn trước mỗi đoạn · {item.fit.n} lệnh · ròng <Stat v={item.fit.net}/> · phí ×2 <Stat v={item.fit.heavy}/></h4>
  <div className="ed-ranges">{item.folds.map((f,i)=><div key={i}>{report.dates[report.cuts[i]]} · học từ {f.train} lệnh
   <b>{label(f.pick)}</b><small>{f.n} lệnh đã đo · <Stat v={f.net}/></small></div>)}</div>
  <p>Kết quả trên đo bộ chọn từng đoạn. Ứng viên toàn lịch đã biết kết quả các đoạn này. Không gán lợi nhuận của bộ chọn cho riêng ứng viên.</p>
  <details><summary>Giữ từ 6 tháng tới 3 năm · so T+10 trên cùng lần mua</summary>
   <table><thead><tr><th>Phiên</th><th>Lệnh / cụm</th><th>Giữ</th><th>T+10</th><th>Phí ×2</th><th>Hơn chỉ số</th><th>Kỳ lãi</th></tr></thead>
    <tbody>{longComparison(item.events).map(r=><tr key={r.h}><td>{r.h}</td><td>{r.n} / {r.blocks}</td><td><Stat v={r.net}/></td><td><Stat v={r.base}/></td>
     <td><Stat v={r.heavy}/></td><td><Stat v={r.excess} delta/></td><td>{num(r.win,'%')}</td></tr>)}</tbody></table>
   <p>Giữ đến hạn, không SL. Cùng mã chỉ giữ một lần tại một thời điểm cho từng kỳ. Cụm dài bằng kỳ giữ. Mẫu khác nhau giữa các kỳ, chưa xét chất lượng doanh nghiệp và không cộng cổ tức vào giá đã điều chỉnh.</p>
  </details>
  <div className="ed-controls">
   <button aria-pressed={scope==='symbol'} onClick={()=>set('symbol')}>Theo mã</button>
   <button aria-pressed={scope==='industry'} onClick={()=>set('industry')}>Theo ngành</button>
   <label><input type="checkbox" checked={only} onChange={e=>toggle(e.target.checked)}/> Chỉ nhóm đang báo</label>
   <strong>{live.length} dòng · {item.id}</strong>
  </div>
  <div className="ed-scroll"><table aria-label="Kiểm tra từng mã hoặc ngành"><thead><tr><th>{scope==='symbol'?'Mã':'Ngành'}</th><th>Lệnh</th><th>T+10</th><th>Ứng viên</th><th>Chọn trước</th><th>Đủ bằng chứng</th><th>Vừa báo</th></tr></thead>
   <tbody>{live.map(r=><tr key={r.k}><td>{scope==='symbol'?<button onClick={()=>open(r.k)}>{r.k}</button>:r.k}</td><td>{r.n}</td><td><Stat v={r.grid[2].net}/></td>
    <td>{label(r.candidate)}</td><td><Stat v={r.fit.net}/> · {r.fit.n} lệnh</td><td>{label(r.choice)}</td><td>{r.now.map(t=>t.symbol).join(', ')||'—'}</td></tr>)}</tbody></table>
  </div>
 </section>;
}
