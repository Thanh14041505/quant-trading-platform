import {RuleWindow,Recovery} from './WindowPanels';
import {useState} from 'react';
import {stages,exitLabel,exits,phaseList} from './exit-paths.mjs';
import {phaseNames} from './reversal-study.mjs';
import {dailySetups} from './reversal-model.mjs';
import {qualityComparison} from './quality-history.mjs';

const fmt=(v,unit='%')=>Number.isFinite(v)?v.toFixed(2).replace('.',',')+unit:'—';
const level=v=>Number.isFinite(v)?Math.round(v).toLocaleString('vi-VN'):'—';
function Value({v,unit}){return <span className={v>0?'up':v<0?'down':''}>{fmt(v,unit)}</span>;}
const resultLabel=s=>s?.choice?exitLabel(s.choice):!s||s.n<12?'Thiếu mẫu':'Chưa qua kiểm định';
const names={pass:'Đạt',fail:'Chưa đạt',missing:'Thiếu dữ liệu'};
const industries=rows=>[...new Set(rows.map(r=>r.industry).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi'));
function Filter({value,set,options,title}){
 return <select value={value} onChange={e=>set(e.target.value)} aria-label={title}>{Object.entries(options).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select>;
}
function Phase({phase,set}){
 return <div className="ed-controls">{phaseList.map(k=><button key={k} aria-pressed={phase===k} onClick={()=>set(k)}>{phaseNames[k]}</button>)}</div>;
}
function ExitGrid({study,family}){
 if(!study)return <p>Chưa có lệnh đủ cửa sổ 60 phiên.</p>;
 return <>
  {study.families.length>0&&<><h4>Phương pháp đã có lệnh · dấu ● là họ đang xem</h4>
  <table><thead><tr><th>Họ</th><th>Lệnh</th><th>Ròng T+10</th><th>Chọn toàn lịch</th><th>Chọn trước</th><th>Phí ×2</th><th>Qua kiểm định</th></tr></thead>
   <tbody>{study.families.map(s=><tr key={s.family}>
    <td>{family===s.family?'● ':''}{dailySetups[s.family]?.title}</td><td>{s.n}</td><td><Value v={s.base}/></td><td>{exitLabel(s.candidate)}</td>
    <td><Value v={s.net}/> / {s.checked}</td><td><Value v={s.stress}/></td><td>{exitLabel(s.choice)}</td>
   </tr>)}</tbody></table></>}
  <h4>Gộp lệnh trong phạm vi đang xem</h4>
  <table><thead><tr><th>Kỳ thoát</th><th>Lệnh / cụm</th><th>Ròng</th><th>Trung vị</th><th>Phí ×2</th><th>Hơn VNINDEX</th><th>So T+10</th><th>Chênh sau bỏ cặp tốt nhất</th></tr></thead>
   <tbody>{study.grid.map(s=><tr key={s.choice}>
    <td>{exitLabel(s.choice)}{study.choice===s.choice?' ✓':''}</td><td>{s.n} / {s.blocks}</td>
    {[s.net,s.median,s.stress,s.excess,s.lift,s.robust].map((x,i)=><td key={i}><Value v={x} unit={i>=3?' đpt':'%'}/></td>)}
   </tr>)}</tbody></table>
  <p>Chọn trên toàn lịch · {exitLabel(study.candidate)}. Kiểm tra chọn trước · {study.fit.n} lệnh, ròng <Value v={study.fit.net}/>, {study.repeat}/3 đoạn dương. <b>{resultLabel(study)}</b></p>
  {study.folds.map((s,i)=><span className="ed-stat" key={i}>Đoạn {i+1} · {s.choice?exitLabel(s.choice)+' · '+s.n+' lệnh · '+fmt(s.net):'Bỏ qua'}</span>)}
 </>;
}
export function RouteDetail({r,routes}){
 const [view,set]=useState('stock');
 if(!r.stage)return null;
 const {stage:s}=r;
 const family=r.best?.family,phase=r.best?.signalPhase??r.phase;
 const options={stock:'Riêng '+r.symbol,sector:r.industry||'Thiếu ngành'};
 if(family)options.method=dailySetups[family].title+' · '+phaseNames[phase];
 return <div className="ed-route-detail">
  <h4><span className="ed-stage">{stages[s.key]}</span>{s.reason}</h4>
  <p>Đáy 20 phiên {level(s.floor)} · Đỉnh 20 phiên {level(s.cap)} · MA20 {level(s.ma20)} · {s.strong?'Mạnh hơn':'Chưa vượt'} VNINDEX trong 20 phiên.</p>
  {routes&&<details>
   <summary>So 5 cách thoát · {r.route.level==='stock'?'riêng mã':r.route.level==='sector'?'theo ngành':'thiếu mẫu'} · {exitLabel(r.route.choice)}</summary>
   <div className="ed-controls">{Object.entries(options).map(([k,label])=><button key={k} aria-pressed={view===k} onClick={()=>set(k)}>{label}</button>)}</div>
   <ExitGrid family={family} study={view==='stock'?routes.stocks[r.symbol]:view==='sector'?routes.sectors[r.industry]:routes.methods[[phase,family].join('|')]}/>
   <p>Riêng mã và ngành gộp các pha, các họ. Ngành gồm cả mã. Họ theo pha lấy trên cả rổ. So cách thoát trên cùng lần mua mở trong vùng hoặc mở cao rồi lùi qua trần vùng. SL và TP giữ nguyên. Đây là kiểm tra độc lập với kỳ ghi trên vé.</p>
  </details>}
 </div>;
}
function Ranking({rows,routes,open}){
 const [key,stage]=useState(''),[method,setMethod]=useState(''),[industry,sector]=useState(''),[q,query]=useState(''),[only,check]=useState(false);
 const wanted=q.toUpperCase().trim().split(/[, ]+/).filter(Boolean);
 const evidence=study=>{
  if(!method)return study;
  const hit=study?.families.find(f=>f.family===method);
  return hit&&{...hit,fit:{net:hit.net,n:hit.checked}};
 };
 const chosen=r=>{
  const own=evidence(routes.stocks[r.symbol]),group=evidence(routes.sectors[r.industry]);
  return own?.n>=12?{level:'Riêng mã',choice:own.choice}:group?.n>=12?{level:'Theo ngành',choice:group.choice}:{level:'Thiếu mẫu'};
 };
 const list=rows.filter(r=>(!key||r.stage.key===key)&&(!industry||r.industry===industry)&&
  (!only||r.plans.some(p=>p.eligible&&(!method||p.family===method)))&&(!wanted.length||wanted.some(s=>r.symbol.includes(s))))
  .sort((a,b)=>Number(!!chosen(b).choice)-Number(!!chosen(a).choice)||Number(b.plans.some(p=>p.family===method))-Number(a.plans.some(p=>p.family===method))||Number(!!b.best?.eligible)-Number(!!a.best?.eligible)||b.route.n-a.route.n||a.symbol.localeCompare(b.symbol));
 return <>
  <div className="ed-controls">
   <Filter title="Cấu trúc hiện tại" value={key} set={stage} options={{'':'Mọi cấu trúc',...stages}}/>
   <Filter title="Họ so cách thoát" value={method} set={setMethod} options={{'':'Gộp các họ',...Object.fromEntries(Object.entries(dailySetups).map(([k,v])=>[k,v.title]))}}/>
   <Filter title="Ngành kiểm định"  value={industry} set={sector} options={{'':'Tất cả ngành',...Object.fromEntries(industries(rows).map(v=>[v,v]))}}/>
   <input aria-label="Mã so cách thoát" value={q} placeholder="Tra một hoặc nhiều mã" onChange={e=>query(e.target.value)}/>
   <label><input type="checkbox" checked={only} onChange={e=>check(e.target.checked)}/> Có vùng thử hợp lệ</label>
   <b>{list.length} mã · {list.filter(r=>chosen(r).choice).length} có kỳ qua lọc</b>
  </div>
  <div className="ed-scroll"><table aria-label="Kỳ thoát theo mã và ngành"><thead><tr><th>Mã / ngành</th><th>Cấu trúc</th><th>Vùng thử</th><th>Riêng mã</th><th>Ngành</th><th>Kỳ được chọn</th></tr></thead>
   <tbody>{list.map(r=><tr key={r.symbol}>
    <td><button onClick={()=>open(r.symbol)}>{r.symbol} ↗</button><small>{r.industry}</small></td>
    <td>{stages[r.stage.key]}<small>{r.stage.reason}</small></td><td>{method?(r.plans.some(t=>t.family===method&&t.eligible)?'Có vùng':r.plans.some(t=>t.family===method)?'Thiếu điều kiện':'Chưa báo'):r.shortLabel}<small>{method?dailySetups[method].title:r.best?.title}</small></td>
    {[routes.stocks[r.symbol],routes.sectors[r.industry]].map(evidence).map((v,i)=><td key={i}>{v?.n??0} lệnh<small>{v?.candidate?'Toàn lịch · '+exitLabel(v.candidate):'Chưa chọn được'}</small>
     <small>Chọn trước · <Value v={v?.fit.net}/> / {v?.fit.n??0}</small></td>)}
    <td className={chosen(r).choice?'up':''}>{exitLabel(chosen(r).choice)}<small>{chosen(r).level}</small></td>
   </tr>)}</tbody></table>{!list.length&&<p>Chưa có mã khớp.</p>}
  </div>
  <p>Nhấn mã để xem bảng so kỳ bán. Đo trên mọi pha. Khi lọc theo họ, chỉ tính lệnh của họ được chọn trước khớp, vẫn hiện các mã chưa có lệnh để đối chiếu ngành. Ưu tiên nguồn riêng mã khi có 12 lệnh, sau đó mới dùng ngành. Chỉ chọn kỳ sau khi kiểm định theo thời gian. Chọn được kỳ trên toàn lịch vẫn có thể thất bại trên đoạn kế tiếp.</p>
 </>;
}
function Decisions({routes,current}){
 const [phase,set]=useState(current);
 const p=routes.panels.find(r=>r.phase===phase)??routes.panels[4];
 const c=p.conversion;
 const group=[['Mọi kế hoạch',p.base],['Chọn theo cấu trúc',p.selective],['Còn lại',p.excluded],...p.stages.map(t=>[stages[t.key],t])];
 return <>
  <Phase phase={p.phase} set={set}/>
  <h4>Giữ thêm sau T+10 · {c.n} / {c.all} lệnh đủ điều kiện · {c.blocks} cụm</h4>
  <div className="ed-ranges">{[['Bán ở T+10',c.baseline],['Giữ có điều kiện',c.net],['Chênh lệch trên cặp',c.lift,' đpt']].map(([name,value,unit])=><div key={name}>{name}<b><Value v={value} unit={unit}/></b></div>)}</div>
  <p>Chênh trên toàn bộ lệnh <Value v={c.totalLift} unit=" đpt"/> · Riêng các cặp chuyển, bỏ cặp cải thiện lớn nhất còn <Value v={c.robust} unit=" đpt"/>. {c.n<12||c.blocks<4?'Mẫu chuyển còn mỏng.':''}</p>
  <p>Chỉ xét lệnh còn mở, chưa xếp bán vì SL. Cuối T+9 phải có lãi theo giá, giữ nền, MA20 đi lên, mạnh hơn chỉ số, vượt cản hoặc xác nhận xu hướng và CMF20 dương. Giữ nguyên SL/TP, bán sau hai lần đóng dưới MA20 hoặc tối đa T+60, hoãn nếu khóa sàn.</p>
  <h4>So chính sách mở cơ hội trong {phaseNames[p.phase]} · bán tối đa T+10</h4>
  <table><thead><tr><th>Điều kiện khi báo</th><th>Lệnh / cụm</th><th>Ròng</th><th>Trung vị</th><th>Phí ×2</th><th>Bỏ lệnh tốt nhất</th><th>Hơn VNINDEX</th><th>SL trước T+3</th></tr></thead>
   <tbody>{group.map(([name,t])=><tr key={name}><td>{name}</td><td>{t.n} / {t.blocks}</td>
    {[t.net,t.median,t.stress,t.trimmed,t.excess].map((v,i)=><td key={i}><Value v={v} unit={i===4?' đpt':'%'}/></td>)}<td>{fmt(t.hit)}</td></tr>)}</tbody></table>
  <p>Chọn theo cấu trúc gồm tạo nền, đảo chiều có xác nhận và xu hướng tăng. Đứng ngoài toàn pha có 0 lệnh, lợi nhuận mỗi lệnh không xác định. Hai nhóm có thể khác thời điểm và mức rủi ro. Đây là đối chứng từ vùng thử, chưa mô phỏng lại từng cổng Scanner. <a href="#opportunities">Xem bốn cách xét vé ↗</a></p>
 </>;
}
function Quality({items}){
 const [h,set]=useState('60'),[phase,change]=useState(''),[band,position]=useState(''),[strict,toggle]=useState(false),[sector,industry]=useState('');
 const [valuation,filter]=useState('');
 const study=qualityComparison(items,h,phase,band,sector,strict,valuation);
 return <>
  <div className="ed-controls">
   <Filter title="Pha tích sản" value={phase} set={change} options={{'':'Mọi pha',...Object.fromEntries(phaseList.map(k=>[k,phaseNames[k]]))}}/>
   <Filter title="Vị trí tích sản" value={band} set={position} options={{'':'Cả biên',low:'Gần đáy',mid:'Giữa biên',high:'Neo cao'}}/>
   <Filter title="Ngành tích sản" value={sector} set={industry} options={{'':'Mọi ngành',...Object.fromEntries(industries(items).map(k=>[k,k]))}}/>
   <Filter title="Định giá trước ngày báo" value={valuation} set={filter} options={{'':'Mọi mức định giá',discount:'Chiết khấu ≥15%',other:'Chiết khấu dưới 15% hoặc cao',missing:'Thiếu định giá'}}/>
   <Filter title="Kỳ tích sản" value={h} set={set} options={{60:'3 tháng',126:'6 tháng',252:'1 năm',504:'2 năm',756:'3 năm',trend:'Theo MA50'}}/>
   <label><input type="checkbox" checked={strict} onChange={e=>toggle(e.target.checked)}/> Chỉ ngày công bố rõ ràng</label>
  </div>
  <table><thead><tr><th>Chất lượng ngành</th><th>Cặp / cụm</th><th>Ngày ước tính</th><th>T+10</th><th>Giữ</th><th>Trung vị giữ</th><th>Bỏ lệnh tốt nhất</th></tr></thead>
   <tbody>{study.map(s=><tr key={s.key}><td>{names[s.key]}</td><td>{s.n} / {s.blocks}</td><td>{s.estimated}</td>
    {[s.short,s.avg,s.median,s.trimmed].map((v,i)=><td key={i}><Value v={v}/></td>)}</tr>)}</tbody></table>
  <p>Chỉ dùng chỉ tiêu quý đã công bố trước ngày tín hiệu, tối đa 200 ngày kể từ cuối kỳ. Khi thiếu ngày, ước tính sau 60 ngày. Chế độ nghiêm ngặt chuyển các ca này sang thiếu dữ liệu. Yêu cầu đủ tiêu chí ngành và động lượng kinh doanh dương. Bộ lọc định giá so P/E hoặc P/B theo ngành với trung vị một năm trước đó. Chỉ lấy ngày trước khi báo, trễ tối đa 7 ngày. Lịch sử có sau lần tải hệ số từ API hoặc từ biểu đồ đã lưu. Mức chiết khấu 15% là giả thuyết nghiên cứu. Báo cáo có thể đã điều chỉnh.</p>
  {study.filter(s=>s.n>0).map(s=><details key={s.key}><summary>{names[s.key]} · {s.n} lần hồi tại hỗ trợ</summary>
   <div className="ed-scroll"><table><thead><tr><th>Mã</th><th>Ngày báo</th><th>Kỳ báo cáo</th><th>Có thể dùng từ</th><th>Hệ số / trung vị</th><th>Đối chiếu</th><th>Ròng giữ</th></tr></thead>
    <tbody>{s.items.map(t=><tr key={t.symbol+t.start}><td>{t.symbol}</td><td>{t.day}</td><td>{t.quality.date??'—'}</td><td>{t.quality.available??'—'}{t.quality.estimated?' · ước tính':''}</td>
    <td>{t.multiple?.date?<>{t.multiple.metric.toUpperCase()} · {fmt(t.multiple.ratio,'×')}<small>{t.multiple.date} · {t.multiple.n} mẫu</small></>:'Thiếu'}</td>
    <td>{strict&&t.quality.estimated?'Thiếu ngày công bố':t.quality.reason}</td><td><Value v={t.net[h]}/></td></tr>)}</tbody></table></div>
  </details>)}
 </>;
}
const states={new:'Chờ phiên kế',open:'Đang mở',done:'Đã bán',miss:'Không khớp',missing:'Thiếu dữ liệu'};
function Forward({book}){
 const [kind,set]=useState(''),[query,find]=useState('');
 const list=book.items.filter(t=>(!kind||kind===t.kind)&&t.symbol.includes(query.trim().toUpperCase()));
 const finished=list.filter(t=>t.result.state==='done');
 return <>
  <p>{book.message}</p>
  <div className="ed-controls">
   <Filter title="Loại quan sát" value={kind} set={set} options={{'':'Tất cả', 'T+':'T+ thử',Hold:'Tích sản','Hồi':'Hồi sau bán tháo'}}/>
   <input aria-label="Mã đã quan sát" value={query} onChange={e=>find(e.target.value)} placeholder="Tra mã đã lưu"/>
   {Object.entries(states).map(([key,label])=><span key={key}>{label} · {list.filter(t=>t.result.state===key).length}</span>)}
   {kind&&finished.length>0&&<b>Ròng đã bán · {fmt(finished.reduce((n,t)=>n+t.result.net,0)/finished.length)}</b>}
  </div>
  {list.length>0&&<div className="ed-scroll"><table><thead><tr><th>Mã / ngày</th><th>Khi báo</th><th>Kỳ / cổng</th><th>Trạng thái</th><th>Ngày mua / bán</th><th>Ròng</th><th>Chuyển kỳ so T+10</th></tr></thead>
   <tbody>{list.map(t=>{
    const r=t.result;
    return <tr key={t.id}><td>{t.symbol} · {t.kind}<small>{t.day}</small>{t.kind==='Hồi'&&<small>Đợt {t.origin}</small>}</td><td>{stages[t.stage]}<small>{t.tested?'Khớp kiểm định':t.kind==='Hold'?'Đạt vùng tích sản':t.touch?'Chạm vùng thử':'Chờ về vùng'}</small></td>
     <td>{t.term} phiên<small>{t.status}</small></td><td>{states[r.state]}<small>{r.reason}</small></td>
     <td>{r.entry??'—'}<small>{r.exit??'—'}</small></td><td><Value v={r.net}/></td>
     <td>{r.next?<b className="amber">Rà soát chuyển kỳ</b>:r.ride?.switched?<Value v={r.delta} unit=" đpt"/>:'—'}</td></tr>;
   })}</tbody></table></div>}
  <p>Ghi nhận tự động lần đầu trong ngày sau khi đóng cửa trên dữ liệu thật. Theo dõi kế hoạch thử bằng giá phiên sau. Khi chưa chọn được hạn, dùng T+10 để đối chứng. Tích sản cần mở trong vùng, bán sau khi đóng dưới mốc vô hiệu hoặc đủ 60 phiên. Đây là kết quả giả lập sau ngày ghi nhận.</p>
 </>;
}
export function RoutePanels({rows,result,open,quality,book,input,offline}){
 const [page,set]=useState('');
 const tabs={shock:'Hồi sau bán tháo',rules:'Kỳ thoát 88 quy tắc',rank:'Kỳ thoát theo mã',switch:'T+ sang Hold và pha yếu',quality:'Chất lượng lúc mua',forward:'Theo dõi sau phiên'};
 const pending=book.items.filter(t=>t.result.next).length;
 return <section className="ed-routes" aria-label="Kiểm tra cách thoát">
  <div className="ed-controls"><strong>Kiểm tra cách thoát</strong>
   {Object.entries(tabs).map(([key,title])=><button key={key} aria-pressed={page===key} onClick={()=>set(page===key?'':key)}>{title}{key==='shock'&&result.recovery?' · '+new Set(result.recovery.events.filter(e=>e.signal===result.recovery.limit).map(t=>t.symbol)).size+' mã':''}{key==='forward'&&pending?' · '+pending+' cần rà soát':''}</button>)}
  </div>
  <RuleWindow input={input} offline={offline} visible={page==='rules'} open={s=>{set('');open(s);}}/>
  {page==='shock'&&result.recovery&&<Recovery result={result} rows={rows} open={s=>{set('');open(s);}}/>}
  {page==='rules'||page==='shock'?null:page==='forward'?<Forward book={book}/>:page&&!result.routes?<p>Đang kiểm định trên toàn lịch…</p>:<>
   {page==='rank'&&<Ranking rows={rows} routes={result.routes} open={s=>{set('');open(s);}}/>}
   {page==='switch'&&<Decisions routes={result.routes} current={result.phase}/>}
   {page==='quality'&&<Quality items={quality}/>}
  </>}
  {(page==='rank'||page==='switch')&&<p>Thử trước một kế hoạch mỗi mã theo R:R ròng cao nhất. Mua phiên sau nếu mở trong vùng hoặc mở cao rồi lùi đủ một bước. Cách nhau ít nhất 21 phiên. Mỗi lệnh trọng số bằng nhau, có thể chồng thời gian. Chỉ so lệnh đủ 60 phiên. Bảng pha dùng nửa sau lịch từ {result.validation[0]}. Chỉ Scanner cấp vé.</p>}
 </section>;
}
