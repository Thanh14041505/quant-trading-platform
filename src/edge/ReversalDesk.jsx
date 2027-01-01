import {useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,Download,Activity} from 'lucide-react';
import {verifiedQuotes} from '../overview/vault.mjs';
import {methods} from './radar-rules.mjs';
import {setups} from './reversal-model.mjs';
import {phaseNames,statistics,retestRows} from './reversal-study.mjs';
import './reversals.css';

const sources=['Riêng mã','Cùng ngành','Cả rổ'];
const labels=Object.fromEntries([...methods.map(m=>[m.id,m.label]),['SHOCK_RECLAIM','Lấy lại nửa biên sau bán mạnh']]);
const families=Object.keys(setups);
const num=v=>Number.isFinite(v)?Math.round(v).toLocaleString('vi-VN'):'—';
const pct=(v,suffix='%')=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2).replace('.',',')+suffix:'—';
const sign=v=>v>0?'pos':v<0?'neg':'';
const id=r=>r.day+' '+r.symbol+' '+r.family;
const title=r=>setups[r.family].title;
const state={new:'Chờ mở cửa',open:'Đang giữ thử',blocked:'Chưa đủ điều kiện',miss:'Không khớp',done:'Đã thoát'};
const eligibleFirst=(a,b)=>Number(b.eligible)-Number(a.eligible)||
 (a.prior?.source>=0?a.prior.source:3)-(b.prior?.source>=0?b.prior.source:3)||b.value-a.value||a.symbol.localeCompare(b.symbol);

function save(result){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}));
 link.download='dao-chieu-'+result.version+'-'+result.day+'.json';
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}

function Summary({rows,live,full}){
 const s=statistics(rows);
 const names=new Set(rows.map(r=>r.symbol)).size,ready=rows.filter(r=>r.eligible);
 return <div className="ql-metrics rd-summary">
  <span>Tín hiệu · {names} mã<b>{rows.length} lượt theo họ</b></span>
  <span>Đủ vùng và ngân sách<b>{ready.length} kế hoạch</b></span>
  {live?<><span>Có bằng chứng trước phiên<b>{full?ready.filter(r=>r.prior?.source>=0).length+" kế hoạch":"Chưa đo"}</b></span>
   <span>Kèm cảnh báo Radar<b>{ready.filter(r=>r.warnings.length).length} kế hoạch</b></span></>:<>
   <span>Khớp được tính / trượt vùng hoặc khóa<b>{s.n} / {s.miss}</b></span>
   <span>Ròng TB · {s.wins} lãi / {s.n} lệnh<b className={sign(s.net)}>{pct(s.net)}</b></span>
  </>}
 </div>;
}

function Evidence({rows,inspect,chosen,only}){
 const [group,by]=useState('family'),[limit,more]=useState(60);
 const data=useMemo(()=>{
  const sample=rows.filter(r=>!chosen||r.source>=0);
  const groups=new Map();
  for(const r of sample){
   for(const name of group==='rule'?r.ids:[group==='family'?title(r):r[group]||'Thiếu ngành']){
    const key=JSON.stringify([name,r.family,r.phase]);
    if(!groups.has(key))groups.set(key,{name,family:r.family,phase:r.phase,list:[]});
    groups.get(key).list.push(r);
   }
  }
  const cells=[...groups.values()].map(({name,family,phase,list})=>({name,family,phase,s:statistics(list)}));
  cells.sort((a,b)=>Number(b.s.supported)-Number(a.s.supported)||Number(b.s.n>=8)-Number(a.s.n>=8)||
   (b.s.net??-Infinity)-(a.s.net??-Infinity)||b.s.n-a.s.n||a.name.localeCompare(b.name));
  return {cells,sample,folds:[1,2,3].map(k=>statistics(sample.filter(r=>r.fold===k)))};
 },[rows,group,chosen]);
 return <>
  <div className="op-filters">
   {Object.entries({family:'Theo họ',rule:'Theo tín hiệu',industry:'Theo ngành',symbol:'Theo mã'}).map(([k,t])=>
    <button key={k} aria-pressed={group===k} onClick={()=>by(k)}>{t}</button>)}
   <label><input type="checkbox" checked={chosen} onChange={e=>only(e.target.checked)}/> Chỉ xét họ qua lọc trước mỗi đoạn</label>
  </div>
  <Summary rows={data.sample}/>
  <p>{data.folds.map((s,i)=><span className="rv-segment" key={i}>Đoạn {i+1} · <b className={sign(s.net)}>{pct(s.net)}</b> · {s.n} lệnh</span>)}</p>
  <p>Đầu bảng ưu tiên nhóm bền qua nhiều cụm, sau đó nhóm có từ 8 lệnh. Bấm một dòng để tra các lần báo. Một mã có thể cùng báo nhiều tín hiệu, nên các dòng có thể trùng lệnh.</p>
  <div className="op-scroll"><table aria-label="Đảo chiều ngoài mẫu"><thead><tr>
   <th>Nhóm / pha</th><th>Họ kế hoạch</th><th>Báo → đủ điều kiện</th><th>Ròng TB</th><th>Độ bền</th><th>So bán cũ</th>
  </tr></thead><tbody>{data.cells.slice(0,limit).map(({name,family,phase,s})=>
   <tr key={JSON.stringify([name,family,phase])}>
    <td><button onClick={()=>inspect(group,name,family,phase,chosen)}>{group==='family'?phaseNames[phase]:name}</button>
     {group!=='family'&&<small>{phaseNames[phase]}</small>}</td>
    <td>{setups[family].title}<small>{s.supported?'Đạt sau khi đo':s.n<8?'Mẫu ít':'Chưa bền'}</small></td>
    <td>{s.signals} → {s.eligible}<small>{s.n} lệnh · {s.blocks} cụm</small></td>
    <td><b className={sign(s.net)}>{pct(s.net)}</b><small>Lãi {s.wins}/{s.n} · chạm SL trước T+3 {s.breach}</small></td>
    <td>So chỉ số {pct(s.excess,' đpt')}<small>Phí đôi {pct(s.stress)} · bỏ tốt nhất {pct(s.trimmed)}</small></td>
    <td className={sign(s.delta)}>{pct(s.delta,' đpt')}<small>{s.paired} cặp</small></td>
   </tr>)}</tbody></table>
   {!data.cells.length&&<p>Không có mẫu phù hợp với bộ lọc.</p>}
   {data.cells.length>limit&&<button onClick={()=>more(limit+100)}>Xem thêm</button>}
  </div>
 </>;
}

function Plans({rows,live,book,onOpen,ready,full}){
 const [limit,more]=useState(80);
 return <>
  <Summary rows={rows} live={live} full={full}/>
  {live&&<p>Ưu tiên vùng hợp lệ, sau đó bằng chứng cùng pha của mã, ngành, cả rổ và GTGD20. {full?'Mẫu mỏng vẫn hiện để theo dõi.':'Chạy kiểm định để đo bằng chứng lịch sử.'}</p>}
  {!rows.length?<p className="warn">Chưa có kế hoạch khớp bộ lọc. Thử xóa bộ lọc hoặc tra lịch sử.</p>:
  <div className="op-scroll"><table aria-label="Kế hoạch hồi theo mã"><thead><tr>
   <th>Mã / tín hiệu</th><th>Điều kiện và trạng thái</th><th>Vùng mở cửa</th><th>SL / TP</th><th>{live?'Bằng chứng trước phiên':'Kết quả khớp'}</th><th>{live?'Scanner':'Đối chứng'}</th>
  </tr></thead><tbody>{rows.slice(0,limit).map(r=>{
   const t=r.trade,s=r.prior?.stats,decision=book?.profiles.get(r.symbol)?.decision;
   return <tr key={id(r)}>
    <td><b className="rv-code">{r.symbol}</b> {ready?.has(r.symbol)&&<button aria-label={'Mở hồ sơ '+r.symbol} onClick={e=>onOpen(r.symbol,e.currentTarget)}><ArrowUpRight size={14}/></button>}
     <small>{r.day} · {phaseNames[r.phase]}</small><small>{r.industry||'Thiếu ngành'}</small><small>Đóng {num(r.price)} đ</small></td>
    <td><b>{title(r)}</b><small className={r.eligible?'pos':'warn'}>{state[t.state]} · {r.ids.join(' · ')}</small>
     <small>{r.reasons.join(' · ')||t.reason}</small>
     <details><summary>Điều kiện và mốc giá</summary>
      {r.ids.map(k=><small key={k}>{labels[k]}</small>)}
      <small>{setups[r.family].confirm} {r.confirmed?'Đã xác nhận.':'Chưa xác nhận.'}</small>
      <small>Đáy {setups[r.family].low} phiên trừ {setups[r.family].buffer} ATR · đích {setups[r.family].target} · tối đa {setups[r.family].days} phiên sau khi mua.</small>
      <small>ATR14 {num(r.atr)} đ · GTGD20 ước tính {(r.value/1e9).toFixed(1)} tỷ · {r.board}</small>
      <small>Rủi ro tại SL với khối lượng thử {num(r.risk)} đ. Giá có thể xuyên SL.</small>
     </details>
     <small className="warn">{r.warnings.join(' · ')}</small></td>
    <td>{r.zone?num(r.zone.low)+' – '+num(r.zone.high):'—'}<small>R:R {r.rr?.toFixed(2)??'—'}</small>
     <small>{r.eligible?num(r.shares)+' cp thử':'Chưa phân bổ'}</small></td>
    <td><b className="neg">{num(r.stop)}</b><small className="pos">{num(r.target)}</small><small>{setups[r.family].days} phiên</small></td>
    {live?<><td>{!full?'Chưa đo':sources[r.prior?.source]??'Chưa qua lọc'}
     {s&&<small>{sources[r.prior.level]} · {pct(s.net)} · {s.n} lệnh · {s.blocks} cụm</small>}
     {s&&<small>Phí đôi {pct(s.stress)}</small>}</td>
     <td>{decision?decision.finalStatus==='READY'?'Có vé':decision.finalStatus==='PROBE'?'Thăm dò':'Chưa có vé':'Chưa đối chiếu'}<small>{decision?.reason}</small></td></>:
    <><td><b className={sign(t.net)}>{pct(t.net)}</b>
     <small>{t.entry||'Mở'} · {num(t.open)}{t.pullback&&' ↘ '+num(t.priceIn)}{t.exit&&' → '+t.exit}</small><small>{t.state==='done'?'Lãi/lỗ thử '+num(t.pnl)+' đ · bất lợi '+pct(t.mae):''}</small>
     {t.breach&&<small className="neg">Chạm SL trước T+3</small>}</td>
     <td>{r.counted?'T+10 '+pct(r.base):r.overlap?'Trùng vị thế':t.state==='done'?'Qua mốc chia':'—'}
      <small>{r.fold?'Đoạn '+r.fold:'Đoạn đầu'} · {sources[r.source]??'Chưa chọn trước'}</small></td></>}
   </tr>;
  })}</tbody></table>{limit<rows.length&&<button onClick={()=>more(limit+100)}>Xem thêm 100 dòng</button>}</div>}
 </>;
}

const clear={symbol:'',industry:'',family:'',phase:'',rule:'',from:'',to:'',eligible:false,oos:false,chosen:false};
export function ReversalResults({result,book,ready,onOpen,target=''}){
 const [retest,toggle]=useState(false);
 const [mode,show]=useState('live'),[filters,set]=useState({...clear,symbol:target});
 const live=mode==='live',full=!result.latestOnly;
 const update=(name,value)=>set(f=>({...f,[name]:value}));
 const bind=name=>({value:filters[name],onChange:e=>update(name,e.target.value)});
 const check=name=>({type:'checkbox',checked:filters[name],onChange:e=>update(name,e.target.checked)});
 const industries=useMemo(()=>[...new Set(result.rows.map(r=>r.industry||'Thiếu ngành'))].sort((a,b)=>a.localeCompare(b,'vi')),[result]);
 const rows=useMemo(()=>{
  const {symbol,industry,family,phase,rule,from,to,eligible,oos}=filters;
  const names=symbol.trim().toUpperCase().split(/[,\s]+/).filter(Boolean);
  return result.rows.filter(r=>{
   if(live&&r.day!==result.day)return false;
   if(!live&&(r.day<from||to&&r.day>to||!r.fold&&(mode==='evidence'||oos)))return false;
   return (!names.length||names.includes(r.symbol))&&(!industry||(r.industry||'Thiếu ngành')===industry)&&
    (!family||r.family===family)&&(!phase||r.phase===phase)&&(!rule||r.ids.includes(rule))&&(!eligible||r.eligible);
  });
 },[result,filters,mode,live]);
 const options=useMemo(()=>[[...rows],retestRows(rows)].map(data=>({
  data:data.sort((a,b)=>b.day.localeCompare(a.day)||eligibleFirst(a,b)),
  s:statistics(data.filter(r=>r.fold&&(!filters.chosen||r.source>=0))),
 })),[rows,filters.chosen]);
 const selection=options[+retest].data;
 function inspect(group,name,family,phase,chosen){
  set({...filters,family,phase,oos:true,chosen,...(group==='family'?{}:{[group]:name})});
  show('history');
 }
 return <>
  <div className="op-label">{result.version} · {result.day} · VNINDEX {phaseNames[result.phase]} · {result.size} mã trong rổ</div>
  {!!result.issues.length&&<details><summary>Bỏ qua {result.issues.length} mã</summary>{result.issues.join(' · ')}</details>}
  <div className="op-filters rv-tabs">
   {Object.entries({live:'Phiên chốt',evidence:'Hiệu quả ngoài mẫu',history:'Lịch tín hiệu'}).map(([key,name])=>
    <button key={key} disabled={!full&&key!=='live'} aria-pressed={mode===key} onClick={()=>show(key)}>{name}</button>)}
   {full&&<button onClick={()=>save(result)}><Download size={14}/> Xuất JSON</button>}
  </div>
  <div className="op-filters rv-filters">
   <input aria-label="Lọc mã đảo chiều" placeholder="DGW, GEL, NKG" {...bind('symbol')}/>
   <select aria-label="Ngành" {...bind('industry')}><option value="">Mọi ngành</option>{industries.map(n=><option key={n}>{n}</option>)}</select>
   <select aria-label="Họ đảo chiều" {...bind('family')}><option value="">Cả 5 họ</option>{families.map(k=><option key={k} value={k}>{setups[k].title}</option>)}</select>
   <select aria-label="Mã quy tắc" {...bind('rule')}><option value="">Mọi tín hiệu</option>{families.flatMap(k=>setups[k].ids.map(n=><option key={n} value={n}>{n}</option>))}</select>
   <select aria-label="Pha VNINDEX" {...bind('phase')}><option value="">Mọi pha</option>{Object.entries(phaseNames).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select>
   {!live&&<><label>Từ <input type="date" min={result.first} max={result.day} {...bind('from')}/></label>
    <label>đến <input type="date" min={result.first} max={result.day} {...bind('to')}/></label></>}
   <label><input {...check('eligible')}/> Chỉ kế hoạch hợp lệ</label>
   {mode==='history'&&<><label><input {...check('oos')}/> Ngoài mẫu</label><label><input {...check('chosen')}/> Qua lọc trước đoạn</label></>}
   <button onClick={()=>set(clear)}>Xóa bộ lọc</button>
  </div>
  <div className="rv-entries">
   {options.map(({s},k)=><button key={k} onClick={()=>toggle(!!k)} aria-pressed={+retest===k}>
    <b>{k?'Mở cao thì chờ về vùng':'Chỉ mua khi mở trong vùng'}</b>
    <small>{k?'Chờ tối đa trong phiên kế, cần xuyên biên trên một bước giá.':'Bỏ qua khi giá mở cửa nằm ngoài vùng.'}</small>
    {!live&&<span>Ngoài mẫu · {s.n} lệnh · ròng <b className={sign(s.net)}>{pct(s.net)}</b> · so bán cũ {pct(s.delta,' đpt')}<small>Chạm SL trước T+3 · {s.n?s.breach+'/'+s.n+' lệnh':'Chưa có lệnh'}</small></span>}
   </button>)}
  </div>
  {mode==='evidence'?<Evidence rows={selection} inspect={inspect} chosen={filters.chosen} only={v=>update('chosen',v)}/>:
   <Plans key={mode} rows={live||!filters.chosen?selection:selection.filter(r=>r.source>=0)} {...{live,book,ready,onOpen,full}}/>}
  <details className="op-help"><summary>Cách đặt mốc và đọc kiểm định</summary>
   <p>Giá và khối lượng chỉ mô tả nhịp bán mạnh. Không xác định được giải chấp. Tín hiệu trong cùng một họ gộp theo mã và ngày. Mở cửa phiên kế phải nằm trong vùng đã tính ở ngày báo. Nếu mở dưới vùng luôn bỏ qua. Giá biên trên tính trước trượt giá. Quy mô thử dùng một nửa ngân sách rủi ro mỗi lệnh, làm tròn lô. Chỉ Scanner phiên chốt cấp vé.</p>
   <p>Nếu chạm SL trước T+3, chờ bán ở lần mở cửa bán được từ T+3. Hoãn khi khóa sàn. Cùng nến chạm SL và TP thì tính SL trước. So với SL 2 ATR, T+10 trên những cặp cùng điểm mua đã kết thúc. Đơn vị so sánh là điểm phần trăm. Đối chiếu VNINDEX từ mở cửa ngày mua đến mở cửa ngày bán, kể cả khi thoát trong phiên.</p>
   <p>Ba đoạn ngoài mẫu bắt đầu từ {result.validation.join(' · ')}. Mỗi đoạn chỉ chọn họ theo đúng pha bằng kết quả đã biết trước đoạn, ưu tiên mã rồi ngành và cả rổ. Cần ≥8 lệnh trong ≥4 cụm 20 phiên, thắng chỉ số trung bình, còn lãi khi bỏ lệnh tốt nhất và khi nhân đôi chi phí. Ngành gồm cả mã đang xét. Bộ lọc màn hình chỉ thu hẹp kết quả hiển thị.</p>
   <p>Chỉ tính lệnh đủ cửa sổ của cả hai cách bán trong đoạn và đã thoát. Bỏ lượt trùng vị thế cùng mã và họ. Mỗi lệnh trọng số bằng nhau, chưa giới hạn vốn giữa các mã và các họ. Rổ và ngành hiện tại có thiên lệch sống sót. So nhiều nhóm dễ thấy kết quả đẹp do ngẫu nhiên.</p>
  </details>
 </>;
}

export default function ReversalDesk({index,quotes,settings,feeds,demo,stale,ready,report,onOpen,target}){
 const valid=useMemo(()=>demo?{included:quotes,unverified:[]}:verifiedQuotes(quotes,feeds),[demo,quotes,feeds]);
 const input=useMemo(()=>({index,quotes:valid.included,settings,demo}),[index,valid,settings,demo]);
 const [job,run]=useState(null),[view,set]=useState({});
 const active=job?.input===input?job:null;
 useEffect(()=>{
  if(!input.quotes.length)return;
  const worker=new Worker(new URL('./reversal.worker.js',import.meta.url),{type:'module'});
  let alive=true;
  const receive=data=>{if(alive)set(v=>({...v,...data}));};
  set(v=>({input,active,worker,preview:v.input===input?v.result??v.preview:null}));
  worker.onmessage=e=>receive(e.data);
  worker.onerror=()=>receive({error:'Không chạy được kiểm định. Hãy thử lại.'});
  worker.postMessage({...input,latestOnly:!active});
  return ()=>{alive=false;worker.terminate();};
 },[input,active]);
 const fresh=view.input===input&&view.active===active,result=fresh&&(view.result??view.preview);
 const loading=!fresh||!(view.result||view.error||view.stopped);
 const book=!stale&&!demo&&report?.investment?.day===result?.day?report?.investment:null;
 return <section className="ov-card ql-lab op rv" aria-label="Kế hoạch đảo chiều">
  <div className="op-head"><Activity size={22}/><h2>Kế hoạch đảo chiều</h2><span>{demo?'Dữ liệu Demo':stale?'Xem lại phiên cũ':'Mô phỏng T+'}</span></div>
  <p>Tìm nhịp hồi trong mọi pha. VNINDEX và điểm Focus không chặn kế hoạch thử. Xem vùng mua, mức cắt lỗ và mục tiêu của từng họ trước khi đối chiếu với Scanner.</p>
  {!!valid.unverified.length&&<details><summary>{valid.unverified.length} mã chưa xác minh giá điều chỉnh</summary>{valid.unverified.join(', ')}</details>}
  {!input.quotes.length?<p>Chưa có mã cùng lịch.</p>:<>
   <div className="op-filters">
    {(!result||result.latestOnly)&&<button className="button primary" disabled={loading&&!!active} onClick={()=>run({input})}>Kiểm định cả rổ</button>}
    {loading?<span role="status">{active?'Đang kiểm định':'Đang tính phiên chốt'} · {fresh&&view.done||0}/{input.quotes.length} mã
     {fresh&&<button onClick={()=>{view.worker.terminate();set(v=>({...v,stopped:true}));}}>Dừng</button>}</span>:
     view.error?<span role="alert">{view.error}</span>:view.stopped?'Đã dừng.':view.cached?'Đã đọc bản lưu trên máy.':view.saved?'Đã lưu trên máy.':view.saved===false?'Không lưu được. Hãy xuất JSON để giữ kết quả.':result?.latestOnly?'Chạy cả rổ để xem lịch sử và so cách bán.':''}
   </div>
   {result&&<ReversalResults {...{result,book,ready,onOpen,target}}/>}
  </>}
 </section>;
}
