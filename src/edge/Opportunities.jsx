import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,Download,ScanLine} from 'lucide-react';
import {verifiedQuotes} from '../overview/vault.mjs';
import {REGIMES} from '../overview/regime-lab';
import {vnDateFromUnix} from '../quant/dates';
import {liquidityFloor} from '../liquidity';
import {methods} from './radar-rules.mjs';
import {alternatives,outcomes,reversalIds,scenarios,weakPolicies,waitReview} from './opportunities.mjs';
import './lab.css';
import './opportunities.css';

import {setups} from './reversal-model.mjs';
const ReversalDesk=lazy(()=>import('./ReversalDesk.jsx'));
const rules=Object.fromEntries(methods.map(m=>[m.id,m]));
const num=x=>Number.isFinite(x)?Math.round(x).toLocaleString('vi-VN'):'—';
const pct=(n,unit='%')=>Number.isFinite(n)?(n>0?'+':'')+n.toFixed(2).replace('.',',')+unit:'—';
const phases={...REGIMES,SIDEWAYS:'Trung tính'};
const label=k=>phases[k]??'Chưa rõ';
const status={BLOCKED:'Bị chặn',READY:'Có vé',PROBE:'Thăm dò',WAIT:'Chờ',UNKNOWN:'Thiếu dữ liệu'};
const colors={READY:'pos',PROBE:'pos',WAIT:'warn',BLOCKED:'neg'};
const stamp=r=>r.day+' '+r.symbol;
const trend=n=>n>0?'pos':n<0?'neg':'';
const tags={all:'Tất cả mã',signal:'Có tín hiệu',reversal:'Hồi & đảo chiều',waiting:'Sắp đủ điều kiện',new:'Thêm vé khi thử',risk:'Có cảnh báo'};
const formatDate=b=>vnDateFromUnix(b.time);
function download(result){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}));
 a.download='co-hoi-'+result.dates[0].day+'-'+result.dates.at(-1).day+'.json';
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}

function Decision({p}){
 const t=p?.finalTicket??p?.rawTicket;
 if(!p)return <small>Chưa đối chiếu</small>;
 return <>
  <b className={colors[p.status]}>{status[p.status]??'Chưa rõ'}</b>
  <small>{p.setup??'Chưa chọn thiết lập'} · Focus {p.focus??'—'}/100</small>
  {t&&<small>{p.issued?'Vé thử':'Kế hoạch'} · {num(t.low)} – {num(t.high)} đ · SL {num(t.sl)} · TP1 {num(t.tp1)} · R:R {t.netRR?.toFixed(2)??'—'} · {num(t.shares)} cp</small>}
  <small>{p.status==='UNKNOWN'?'Thiếu chuỗi cùng phiên hoặc chưa đủ 250 nến.':p.reason}</small>
  {p.gates?.map((g,i)=><small key={i}>{g.rule} · {g.reason}{g.actual!=null&&g.threshold!=null?' ('+num(g.actual)+' / '+num(g.threshold)+')':''}</small>)}
  {p.trigger&&<small>Chờ xác nhận · {p.trigger}</small>}
 </>;
}

function Details({row:r}){
 const t=r.result,decision=r.actual;
 return <div className="op-details">
  <h4>{r.symbol} · {r.day} · {r.bars} nến · GTGD20 ước tính {r.avgValue!=null?(r.avgValue/1e9).toFixed(2)+' tỷ':'—'}</h4>
  {r.ids.map(id=><div key={id}><b>{id}</b> · {rules[id]?.label}{rules[id]?.note!==rules[id]?.label&&' · '+rules[id]?.note}</div>)}
  {r.reversals?.map(p=><p key={p.family}><b>{setups[p.family].title}</b> · {p.eligible?
   'Vùng thử '+num(p.zone.low)+' – '+num(p.zone.high)+' đ · SL '+num(p.stop)+' · TP '+num(p.target)+' · R:R '+p.rr.toFixed(2):p.reasons.join(' · ')}</p>)}
  {r.warnings.length>0&&<p className="warn">{r.warnings.join(' · ')}</p>}
  {t&&<p>Thử mua mở cửa phiên kế · {t.entry??'chưa khớp'} · {t.exit?'bán '+t.exit+' · '+t.reason:'chưa có ngày bán'}
   {t.state==='done'&&<> · ròng {pct(t.net)} · so chỉ số {pct(t.excess,' đpt')} · bất lợi nhất {pct(t.mae)} · chi phí đôi {pct(t.heavy)}
    {!!t.breach&&<b className="neg"> · Chạm SL trước T+3</b>}</>}</p>}
  {decision&&<p>Scanner phiên đã quét · {status[decision.finalStatus]} · {decision.nextCondition||decision.reason}</p>}
  {r.policies&&<div className="op-four">{scenarios.map(key=><article key={key}><h4>{alternatives[key]}</h4><Decision p={r.policies[key]}/></article>)}</div>}
  {r.policies?.NEITHER?.plans?.map((p,i)=><small key={i}>{p.confirmed?'Đã xác nhận':'Đang chờ'} · {p.name} · {p.condition}</small>)}
 </div>;
}

const gateNames={confirmation:'Xác nhận',focus:'Focus',policy:'Chính sách',setup:'Thiết lập',plan:'Kế hoạch',price:'Giá',
 reward:'Dư địa',volume:'Khối lượng',rr:'R:R',veto:'Chặn mua'};
export function WaitReview({rows,phase}){
 const [policy,change]=useState('NO_MARKET'),[query,find]=useState(''),[gate,select]=useState('');
 const {counts,n,list}=waitReview(rows,phase,policy,query,gate);
 return <details>
  <summary>Vì sao còn phải chờ khi bỏ cổng pha?</summary>
  <p>Giữ cùng các lượt từ chặn sang chờ khi bỏ cổng pha. Chọn cách xét vé để xem từng điều kiện còn thiếu. Một lượt có thể vướng nhiều điều kiện.</p>
  <div className="op-filters">
   {scenarios.map(k=><button key={k} aria-pressed={policy===k} onClick={()=>{change(k);select('');}}>{alternatives[k]}</button>)}
   <input aria-label="Tra mã chuyển sang chờ" value={query} onChange={e=>{find(e.target.value);select('');}} placeholder="MSB, ABB"/>
   <select aria-label="Điều kiện còn thiếu" value={gate} onChange={e=>select(e.target.value)}>
    <option value="">Mọi điều kiện · {n}</option>
    {Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([k,v])=><option key={k} value={k}>{gateNames[k]??k} · {v}</option>)}
   </select>
  </div>
  <div className="op-scroll"><table aria-label="Từ chặn sang chờ"><thead><tr><th>Mã</th><th>Trạng thái</th><th>Focus</th><th>Điều kiện</th></tr></thead>
   <tbody>{list.map(t=>{
    const p=t.policies[policy];
    return <tr key={stamp(t)}><td>{t.symbol}<small>{t.day}</small></td><td className={colors[p.status]}>{status[p.status]}<small>{p.setup}</small></td>
     <td>{p.focus??'—'}</td><td>{p.gates?.length?p.gates.map((g,i)=><div key={i}><b className={gate===g.id?'warn':''}>{gateNames[g.id]??g.id}</b> · {g.reason}</div>):p.reason}</td></tr>;
   })}</tbody>
  </table>{!list.length&&<p>Không có lượt khớp.</p>}</div>
 </details>;
}

function WeakGates({result}){
 const groups=useMemo(()=>weakPolicies(result.rows),[result]);
 return groups.map(g=><details key={g.phase}>
  <summary>{g.phase==='STRONG_BEAR'?'Bear mạnh':'Bear'} · ảnh hưởng của cổng mua trên {g.n} lượt mã và phiên</summary>
  <p>Chỉ so khi có đủ cả bốn lần phát lại Scanner. Thiếu {g.missing} lượt. Cột ròng dùng các tín hiệu Radar đủ thời gian và đã khớp trên cùng mã, ngày. Giá vé Scanner có thể khác.</p>
  <div className="op-four">{g.comparisons.map(c=><article key={c.key}>
   <h4>{alternatives[c.key]}</h4><strong>{c.tickets} vé</strong>
   <small>Thêm {c.added} · Mất {c.lost} · Từ chặn sang chờ {c.pending}</small>
   <small>Vé thêm · Radar {c.extra.closed} lệnh · {pct(c.extra.avg)}</small>
   <small>Chuyển sang chờ · Radar {c.watch.closed} lệnh · {pct(c.watch.avg)}</small>
  </article>)}</div>
  {g.comparisons.some(c=>c.key==='NO_MARKET'&&c.pending>0)&&<WaitReview rows={result.rows} phase={g.phase}/>}
 </details>);
}
function Portfolio({result}){
 const {portfolios,dates,manifest,excluded}=result;
 if(!portfolios)return null;
 const hasWindow=dates.length>1;
 return <section aria-label="Bốn cách xét vé" className="op-comparison">
  <h3>Bốn cách xét vé · toàn phạm vi đã chạy</h3>
  <p>{dates.length} phiên · {manifest.scope.length} mã · {num(manifest.range.capital)} đ mỗi phương án. Cùng lịch, ngân sách, quy tắc khớp và bán. Xét mọi kế hoạch Scanner trong rổ, kể cả mã không báo Radar.</p>
  <WeakGates result={result}/>
  {!portfolios.length&&<p>Chưa đủ 250 nến cùng phiên để phát lại Scanner.</p>}
  <div className="op-four">{portfolios.map(v=>{
   const m=v.metrics;
   return <article key={v.name}><h4>{alternatives[v.name]}</h4><strong>{v.tickets} vé</strong>
    <small>{v.name==='CURRENT'?'Mốc so sánh':v.added.length+' thêm · '+v.lost.length+' mất'}</small>
    {v.name!=='CURRENT'&&<small>{v.waiting.length} từ bị chặn sang chờ</small>}
    {m&&<><b className={trend(m.netReturnPct)}>NAV {pct(m.netReturnPct)}</b>
     <small>{m.filled} khớp · {m.closed} đã đóng · thắng {pct(m.winRatePct)}</small>
     <small>Sụt vốn {pct(m.maxDrawdownPct)} · vốn bận TB {pct(m.meanGrossPct)}</small>
     <small>Phí {num(m.fees)} đ · {m.noFillDays} phiên không khớp</small></>}
    {!!(v.added.length+v.lost.length+v.waiting.length)&&<details><summary>Xem mã thay đổi</summary><small>Thêm · {v.added.join(', ')||'—'}</small><small>Mất · {v.lost.join(', ')||'—'}</small><small>Sang chờ · {v.waiting.join(', ')||'—'}</small></details>}
   </article>;
  })}</div>
  {!hasWindow?<p>Chọn ít nhất hai phiên để đo khớp và biến động vốn.</p>:result.blocked&&<p className="warn">{result.blocked}</p>}
  {!!Object.keys(excluded).length&&<details><summary>{Object.keys(excluded).length} mã không mô phỏng vốn</summary>{Object.entries(excluded).map(([s,x])=><small key={s}>{s} · {x}</small>)}</details>}
 </section>;
}

function Table({result,book,ready,onOpen,target}){
 const [query,search]=useState(target),[filter,select]=useState(target?'all':'signal'),[phase,group]=useState(''),[method,setMethod]=useState(''),[limit,more]=useState(80),[chosen,choose]=useState('');
 const detail=useRef(null);
 function open(key){
  choose(key===chosen?'':key);
  if(key!==chosen)requestAnimationFrame(()=>detail.current?.scrollIntoView({block:'center'}));
 }
 const raw=useMemo(()=>result.rows.map(r=>({...r,actual:book?.day===r.day?book.profiles.get(r.symbol)?.decision:null})),[result,book]);
 const view=useMemo(()=>{
  const q=query.toUpperCase().trim(),names=q.split(/[ ,]+/);
  return raw.filter(r=>{
   if(q&&!(names.length===1?r.symbol.includes(q):names.includes(r.symbol)))return false;
   if(phase&&r.scanner!==phase||method&&!r.ids.includes(method))return false;
   const p=r.policies;
   switch(filter){
    case 'signal':return !!r.ids.length;
    case 'reversal':return r.ids.some(id=>reversalIds.has(id));
    case 'waiting':return ['PRICE','TRIGGER'].includes(r.actual?.group)||['PRICE','TRIGGER'].includes(p?.NEITHER?.group);
    case 'new':return !p?.CURRENT?.issued&&scenarios.slice(1).some(k=>p?.[k]?.issued);
    case 'risk':return !!r.warnings.length;
    default:return true;
   }
  }).sort((a,b)=>b.day.localeCompare(a.day)||Number(b.liquid??false)-Number(a.liquid??false)||
   Number(!!a.warnings.length)-Number(!!b.warnings.length)||(b.avgValue??0)-(a.avgValue??0)||a.symbol.localeCompare(b.symbol));
 },[raw,filter,query,phase,method]);
 const s=outcomes(view),date=result.dates.at(-1);
 const top=view.filter(r=>r.day===date.day&&r.ids.length&&r.liquid&&!r.warnings.length).slice(0,5);
 const selected=view.find(r=>stamp(r)===chosen);
 const compare=!!result.portfolios;
 const blocked=compare?outcomes(view.filter(r=>r.policies.CURRENT?.status==='BLOCKED')):null;
 return <>
 <div className="op-context"><span>{date.day}</span> Scanner <b>{label(date.scanner)}</b> · Radar <b>{label(date.radar)}</b>
  <button onClick={()=>download(result)}><Download size={14}/> Xuất toàn bộ JSON</button></div>
 <Portfolio result={result}/>
 <div className="op-filters">
  {Object.entries(tags).map(([key,name])=><button aria-pressed={key===filter} key={key} disabled={key==='new'&&!compare} onClick={()=>select(key)}>{name}</button>)}
 </div>
 <div className="op-filters">
  <input aria-label="Tìm trong kết quả" placeholder="Tìm mã · DGW, FTS…" value={query} onChange={e=>search(e.target.value)}/>
  <select aria-label="Lọc pha Scanner" value={phase} onChange={e=>group(e.target.value)}>
   <option value="">Mọi pha Scanner</option>{Object.entries(REGIMES).map(([k,v])=><option value={k==='NEUTRAL'?'SIDEWAYS':k} key={k}>{v}</option>)}
  </select>
  <select aria-label="Lọc quy tắc" value={method} onChange={e=>setMethod(e.target.value)}><option value="">Tất cả {methods.length} quy tắc</option>
  {methods.map(m=><option key={m.id} value={m.id}>{m.id} · {m.label}</option>)}</select>
  <button onClick={()=>{search('');group('');setMethod('');select('all');}}>Xóa bộ lọc</button>
 </div>
 <div className="ql-metrics rd-summary">
  <span>Có tín hiệu trong bộ lọc<b>{s.symbols} mã · {s.signals} lượt</b></span>
  <span>Ròng TB · {s.closed} lượt đã đóng<b className={trend(s.avg)}>{pct(s.avg)}</b></span>
  <span>Lãi / lỗ · {s.days} ngày báo<b>{s.wins} / {s.losses}</b></span>
  <span>Chưa xong / không khớp<b>{s.pending} / {s.miss}</b></span>
 </div>
 {blocked&&<p>Trong nhóm bị chặn khi phát lại · {blocked.signals} lượt báo · {blocked.closed} đã đóng · {blocked.wins} lãi / {blocked.losses} lỗ · ròng TB {pct(blocked.avg)}. Một mã có thể vướng nhiều điều kiện.</p>}
 <p>Đọc trước ở phiên cuối · qua giá và thanh khoản, không kèm cảnh báo Radar. Xếp theo GTGD20 ước tính từ cao xuống thấp. Điểm và pha không quyết định thứ tự.</p>
 {top.length>0&&<div className="op-top">{top.map(r=><button key={r.symbol} aria-pressed={chosen===stamp(r)} onClick={()=>open(stamp(r))}>
  <strong>{r.symbol}</strong><small>{r.industry??'Thiếu ngành'}</small>{rules[r.ids[0]]?.label}
  <small>{(r.avgValue/1e9).toFixed(1)} tỷ/phiên · {r.ids.length} quy tắc</small>
 </button>)}</div>}
 {selected&&<div ref={detail}><button className="op-close" onClick={()=>choose('')}>Đóng chi tiết ×</button><Details row={selected}/></div>}
 <p>{view.length} dòng · Chọn mã để xem mọi điều kiện. Ròng thử theo tín hiệu tính riêng từng mã mỗi ngày, có thể chồng lệnh. Đơn vị giá là đồng.</p>
 {view.length===0?<p className="warn">Không có dòng khớp. Thử xóa bộ lọc hoặc xem toàn bộ mã, kể cả mã thiếu dữ liệu.</p>:
 <div className="op-scroll"><table aria-label="Cơ hội và điều kiện xét vé">
 <thead><tr><th>Mã / phiên</th><th>Tín hiệu của mã</th><th>Pha / Focus</th><th>{compare?'Phát lại Scanner':'Scanner phiên chốt'}</th><th>{compare?'Khi bỏ cả hai':'Điều kiện còn thiếu'}</th><th>Thử T+10</th></tr></thead>
 <tbody>{view.slice(0,limit).map(r=>{
  const key=stamp(r),p=r.policies?.CURRENT,n=r.policies?.NEITHER,t=r.result;
  const state=compare?p?.status:r.actual?.finalStatus;
  return <tr key={key} className={key===chosen?'op-active':''}>
   <td><button aria-expanded={key===chosen} onClick={()=>open(key)}>{r.symbol}</button>
    {ready.has(r.symbol)&&<button aria-label={'Mở hồ sơ '+r.symbol} onClick={e=>onOpen(r.symbol,e.currentTarget)}><ArrowUpRight size={13}/></button>}
    <small>{r.day}</small><small>{num(r.price)} đ</small></td>
   <td><b>{rules[r.ids[0]]?.label??r.missing??'Chưa phát tín hiệu'}</b>
    <small>{r.ids.join(' · ')}</small><small className="warn">{r.warnings.join(' · ')}{r.liquid===false?' · Dưới giá hoặc GTGD20':''}</small></td>
   <td>{label(r.scanner)}<small>Radar · {label(r.radar)}</small><small>Focus · {p?.focus??'—'}</small></td>
   <td><b className={colors[state]}>{status[state]??'Chưa đối chiếu'}</b><small>{p?.setup??(compare?p?.reason:r.actual?.reason)}</small></td>
   <td>{compare?<><b className={colors[n?.status]}>{status[n?.status]??'Thiếu dữ liệu'}</b><small>{n?.status==='UNKNOWN'||!n?'Cần 250 nến cùng phiên để đối chiếu':n.reason}</small></>:<small>{r.actual?.nextCondition??'Chạy so 4 cách xét vé để kiểm tra.'}</small>}</td>
   <td>{t?.state==='done'?<b className={trend(t.net)}>{pct(t.net)}</b>:t?.state==='miss'?'Không khớp':t?'Chưa đủ hạn':'—'}
    {t?.state==='done'&&!r.mature&&<small>Chưa tính vào TB</small>}
    {r.plan&&<small>SL thử ≈ {num(r.plan.stop)}</small>}{!!t?.breach&&<small className="neg">Chạm SL trước T+3</small>}</td>
  </tr>;
 })}</tbody></table>
 {limit<view.length&&<button onClick={()=>more(limit+100)}>Xem thêm 100 dòng</button>}</div>}
 </>;
}

export default function Opportunities(props){
 const [plans,show]=useState(false);
 return <>
  <div className="op op-nav" role="group" aria-label="Góc nhìn cơ hội">
   <button aria-pressed={!plans} onClick={()=>show(false)}>Tín hiệu và cổng mua</button>
   <button aria-pressed={plans} onClick={()=>show(true)}>Kế hoạch đảo chiều</button>
  </div>
  {plans?<Suspense fallback={<p>Đang mở kế hoạch…</p>}><ReversalDesk {...props}/></Suspense>:<GateStudy {...props}/>}
 </>;
}

function GateStudy({index,quotes,settings,feeds,membership,report,stale,onOpen,ready,demo,target}){
 const valid=useMemo(()=>demo?{included:quotes,unverified:[]}:verifiedQuotes(quotes,feeds),[demo,quotes,feeds]);
 const input=useMemo(()=>({index,quotes:valid.included,settings,feeds,membership,demo}),[index,valid,settings,feeds,membership,demo]);
 const day=formatDate(index.at(-1)),first=formatDate(index[0]);
 const [from,start]=useState(day),[to,end]=useState(day),[symbols,pick]=useState(target),[job,run]=useState(null),[view,set]=useState({});
 const scope=useMemo(()=>valid.included.map(q=>q.symbol),[valid]);
 const requested=[...new Set(symbols.trim().toUpperCase().split(/[,\s]+/).filter(Boolean))];
 const invalid=requested.filter(s=>!scope.includes(s));
 const count=requested.length||scope.length;
 const dates=index.filter(b=>formatDate(b)>=from&&formatDate(b)<=to);
 const active=job?.input===input?job:null;
 const fresh=view.input===input&&view.active===active;
 const result=fresh&&(view.result??view.preview);
 const loading=!fresh||!view.result&&!view.error&&!view.stopped;
 useEffect(()=>{
  if(!scope.length)return;
  const range=active??{from:day,to:day,quick:true,scope};
  const worker=new Worker(new URL('./opportunity.worker.js',import.meta.url),{type:'module'});
  let alive=true;
  const receive=data=>{if(alive)set(v=>({...v,...data}));};
  set({input,active,worker});
  worker.onmessage=e=>receive(e.data);
  worker.onerror=()=>receive({error:'Không chạy được đối chiếu. Thử thu hẹp khoảng ngày hoặc rổ mã.'});
  const selected=range.scope;
  const subset=range.quick?{}:Object.fromEntries(['VNINDEX',...selected].map(s=>[s,feeds[s]]));
  worker.postMessage({...input,feeds:subset,scope:selected,quick:range.quick,from:range.from,to:range.to});
  return ()=>{alive=false;worker.terminate();};
 },[active,scope,input,day,feeds]);
 const book=!stale&&!demo&&report?.investment?.day===day?report.investment:null;
 const launch=quick=>run({from,to,input,scope:requested.length?requested:scope,quick});
 const disabled=!!invalid.length||!scope.length||!dates.length||from<first||to>day;
 return <section className="ov-card ql-lab op" aria-label="Cơ hội mọi pha">
  <div className="op-head"><ScanLine size={23}/><h2>Cơ hội mọi pha</h2><span>{demo?'Dữ liệu Demo':stale?'Xem lại phiên cũ':'Nghiên cứu T+'}</span></div>
  <p>Xem tín hiệu của từng mã trước khi xét VNINDEX và điểm Focus. Chỉ Scanner phiên chốt cấp vé mua. Chọn mã trong bảng để biết điều kiện còn thiếu.</p>
  <div className="op-input">
   <label>Từ phiên<input type="date" value={from} min={first} max={day} onChange={e=>start(e.target.value)}/></label>
   <label>Đến phiên<input type="date" value={to} min={first} max={day} onChange={e=>end(e.target.value)}/></label>
   <label>Rổ phát lại<input placeholder="Để trống để xét cả rổ" value={symbols} onChange={e=>pick(e.target.value)}/></label>
   <button disabled={disabled} onClick={()=>launch(true)}>Đo tín hiệu</button>
   <button className="button primary" disabled={demo||disabled} onClick={()=>launch(false)}>So 4 cách xét vé</button>
  </div>
  <div className="op-filters">
   <button onClick={()=>{start(day);end(day);pick('');run({from:day,to:day,quick:true,scope,input});}}>Phiên chốt · cả rổ</button>
   <button onClick={()=>start(formatDate(index.filter(b=>formatDate(b)<=to).slice(-20)[0]??index[0]))}>20 phiên</button>
   <span>{count} mã × {dates.length} phiên · Phát lại Scanner có thể mất nhiều phút. Thử vài mã trước.</span>
  </div>
  {invalid.length>0&&<p className="warn">Ngoài rổ khớp lịch đã xác minh · {invalid.join(', ')}</p>}
  {(!dates.length||from<first||to>day)&&<p className="warn">Chọn khoảng có phiên giao dịch trong {first} – {day}.</p>}
  {!!valid.unverified.length&&<details><summary>{valid.unverified.length} mã chưa xác minh giá điều chỉnh</summary>{valid.unverified.join(', ')}</details>}
  {demo&&<p>Demo chỉ đo tín hiệu. Quét giá thật để so bốn cách xét vé.</p>}
  {!scope.length?<p>Chưa có mã đủ dữ liệu cùng lịch.</p>:loading&&<p role="status">{view.preview&&fresh?'Đang phát lại Scanner · '+(view.done??0)+'/'+view.preview.dates.length+' phiên':'Đang tính tín hiệu gốc…'}
    {fresh&&view.analyzing&&<> · {view.analyzing.day} · {alternatives[view.analyzing.name]} · {view.analyzing.n}/{view.analyzing.size} mã </>}
    {fresh&&<button onClick={()=>{view.worker.terminate();set(v=>({...v,stopped:true}));}}>Dừng</button>}</p>}
  {fresh&&view.stopped&&<p>Đã dừng. Có thể chạy lại với phạm vi khác.</p>}
  {fresh&&view.error&&<p role="alert">{view.error}</p>}
  {result&&<>
   <div className="op-label">Kết quả · {result.dates[0].day} – {result.dates.at(-1).day} · {active?.scope.length??scope.length} mã · {view.saved?'đã lưu cục bộ':'dữ liệu đến '+result.asOf}</div>
   {!!result.failures.length&&<details><summary>Lỗi dữ liệu · {result.failures.length}</summary>{result.failures.join(' · ')}</details>}
   <Table {...{result,book,onOpen,ready,target}}/>
  </>}
  <details className="op-help"><summary>Đọc đúng kết quả và giới hạn</summary>
   <p>Điểm và nhãn pha chỉ dùng cho đối chiếu. Radar tính độ rộng cả rổ và cần xác nhận 3 phiên. Scanner xét riêng VNINDEX. Quy tắc có RS vẫn dùng giá thật của chỉ số. Nhóm hồi và đảo chiều gồm 16 quy tắc. Giá tối thiểu {num(settings.minPrice)} đ và GTGD20 ước tính tối thiểu {num(liquidityFloor('entry',settings.minValue*1e6))} đ chỉ dùng để ưu tiên xem.</p>
   <p>Mỗi lượt T+10 giả sử vào ở mở cửa kế tiếp, SL cách 2 ATR14, bán sớm nhất mở cửa T+3, thoát sau 10 phiên hoặc hoãn khi khóa sàn. SL thử tạm tính từ giá đóng. Kết quả dùng dữ liệu đến {day}, kể cả sau ngày báo cuối được chọn. Có bước giá, phí, thuế và trượt giá. Các lượt cùng mã có thể chồng nhau, chưa giới hạn vốn. Ròng TB chỉ xét ngày báo đã có đủ 11 phiên kế tiếp, kể cả khi SL xảy ra sớm. Đây là thống kê mô tả.</p>
   <p>Bốn cách xét vé dùng kế hoạch riêng của Scanner, giới hạn vốn và lịch đã chọn. Bỏ pha gỡ điều kiện theo pha ở kế hoạch, Focus, mẫu hình và thang tỷ trọng thị trường. Bỏ điểm tổng chỉ gỡ ngưỡng Focus 60, vẫn cần độ phủ và thiết lập. Dữ liệu, giá, thanh khoản, xác nhận, vùng, SL/TP, R:R, ngân sách và lô vẫn áp dụng. Cấu hình thăm dò giữ nguyên.</p>
   <p>Phát lại dùng rổ hiện tại, dữ liệu giá điều chỉnh, sàn theo cấu hình và ngành hiện tại. Có thiên lệch sống sót. Thiếu ngành có thể loại mã khỏi mô phỏng vốn. Không dùng dữ liệu tổ chức hiện tại để giả lập quá khứ. Nếu bật tỷ trọng theo thị trường, rổ hẹp có thể cho kết quả khác rổ quét. Tiền bán chờ T+2, giữ vị thế còn mở ở cuối kỳ. Mã được cấp vé có thể chưa khớp.</p>
  </details>
 </section>;
}
