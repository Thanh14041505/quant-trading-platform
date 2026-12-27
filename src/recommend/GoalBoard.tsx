import {Tag} from '../decision/Compact';
const tone=(s:string)=>['READY','IN_RANGE'].includes(s)?'mint':s==='BLOCKED'?'red':s==='UNKNOWN'?'gold':s==='PROBE'?'lilac':'sky';
import {useMemo,useState} from 'react';
import {goalRows,previousSession,type Goal} from '../decision/goals';
import type {DecisionRun} from '../decision/record';
import type {RecommendReport} from './engine';
import type {TradingMembership} from '../workspace/industries';
import {EvidenceLink} from '../validation/EvidenceLink';
import {price} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import type {Feed} from '../model';
import './goal-board.css';
const observed=(ms:number|null)=>ms&&Number.isFinite(ms)?new Date(ms).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
const money=(x?:number|null)=>x!=null&&Number.isFinite(x)?price(x):'—';
const names:Record<string,string>={READY:'Đạt',PROBE:'Thăm dò',WAIT:'Chờ',BLOCKED:'Bị chặn',UNKNOWN:'Thiếu dữ liệu',IN_RANGE:'Trong vùng',WATCH:'Theo dõi',NO_SETUP:'Chưa đạt'};
export default function GoalBoard({run,report,history,industry,benchmark,feeds,onOpen}:{run:DecisionRun;report:RecommendReport;history:DecisionRun[];industry:TradingMembership;benchmark?:Feed;feeds:Record<string,Feed>;onOpen?:(s:string)=>void}){
 const [goal,choose]=useState<Goal>('T+'),[query,find]=useState(''),[filter,setFilter]=useState(''),[sector,setSector]=useState('');
 const [page,setPage]=useState(0);
 const [group,selectGroup]=useState('');
 const [checked,compare]=useState<string[]>([]),[active,show]=useState('');
 const prior=useMemo(()=>previousSession(run,history,benchmark?.candles.map(x=>vnDateFromUnix(x.time))??[]),[run,history,benchmark]);
 const rows=useMemo(()=>goalRows(run,report.horizonRun,goal,prior),[goal,run,report.horizonRun,prior]);
 const scoped=rows.filter(x=>(!group||x.setup?.group===group)&&(!sector||industry[x.symbol]?.name===sector)&&x.symbol.includes(query.trim().toUpperCase()));
 const visible=scoped.filter(x=>!filter||x.status===filter);
 const pages=Math.max(1,Math.ceil(visible.length/8)),at=Math.min(pages-1,page);
 const batch=visible.slice(at*8,at*8+8);
 const reset=()=>{setPage(0);show('');};
 const selected=rows.filter(x=>checked.length?checked.includes(x.symbol):x.symbol===active);
 const detail=selected.length?selected:batch.slice(0,1);
 const options=[...new Set(rows.map(x=>industry[x.symbol]?.name).filter(Boolean))].sort();
 return <section className="panel goals" aria-label="Đối chiếu mục tiêu">
 <div className="goal-tools">{(['T+','Hold','Cổ tức'] as const).map((g,i)=><button key={g} className="button subtle" aria-pressed={g===goal}
 onClick={()=>{choose(g);selectGroup('');compare([]);setFilter('');reset();}}>{g} · {['3–15 phiên','3–12 tháng','≥12 tháng'][i]}</button>)}
 <small>{run.snapshot.asOf} · {visible.length}/{rows.length} mã · revision {run.id}</small></div>
 <div className="ql-tools">
 {['',...new Set(rows.map(x=>x.status))].map(k=><button key={k} className={tone(k)} aria-pressed={k===filter}
 onClick={()=>{setFilter(k);reset();}}>{names[k]??'Tất cả'} <b>{k?scoped.filter(x=>x.status===k).length:scoped.length}</b></button>)}
 </div>
 <div className="goal-tools"><input aria-label="Tìm mã theo mục tiêu" placeholder="Tìm mã" value={query} onChange={e=>{find(e.target.value);reset();}}/>
 <select aria-label="Ngành mục tiêu" value={sector} onChange={e=>{setSector(e.target.value);reset();}}><option value="">Mọi ngành</option>{options.map(n=><option key={n}>{n}</option>)}</select>
 {goal==='T+'&&<select aria-label="Nhóm chiến thuật" value={group} onChange={e=>{selectGroup(e.target.value);reset();}}><option value="">Mọi chiến thuật</option>
 {[...new Set(rows.map(x=>x.setup?.group).filter(Boolean))].map(n=><option key={n}>{n}</option>)}</select>}
 <button className="button ghost" onClick={()=>compare([])}>Bỏ so sánh · {checked.length}/4</button></div>
 {checked.length>=2&&selected.length>=2&&<div className="table-scroll"><table aria-label="So sánh mã đã chọn">
  <thead><tr><th>Tiêu chí cùng phiên</th>{selected.map(x=><th key={x.symbol} scope="col">{x.symbol}</th>)}</tr></thead>
  <tbody>{comparisonRows(goal,selected).map(row=><tr key={row.label}><th scope="row">{row.label}</th>
   {row.values.map((value,i)=><td key={selected[i].symbol}>{value}</td>)}</tr>)}</tbody>
 </table></div>}
 <div className="goal-content"><div style={{minWidth:0}}><div className="goal-scroll"><table><thead><tr><th>So</th><th>Mã</th><th>Trạng thái</th><th>Giá</th><th>Vùng</th><th>SL</th><th>TP1</th></tr></thead>
 <tbody>{batch.map(x=><tr key={x.symbol} className={detail.includes(x)?"ql-selected":""}><td><input type="checkbox" aria-label={'So sánh '+x.symbol} checked={checked.includes(x.symbol)}
 disabled={checked.length>=4&&!checked.includes(x.symbol)} onChange={e=>compare(e.target.checked?[...checked,x.symbol]:checked.filter(s=>s!==x.symbol))}/></td>
 <td><button className="ov-link" onClick={()=>{show(x.symbol);compare([]);}}>{x.symbol}</button></td><td><Tag tone={tone(x.status)}>{names[x.status]}{x.status==='WAIT'&&(x.r?.group==='PRICE'?' giá':' xác nhận')}</Tag></td>
 <td>{money(x.price)}</td><td>{x.zone?x.zone.map(money).join(' – '):'—'}</td><td>{money(x.sl)}</td><td>{money(x.target)}</td></tr>)}</tbody></table>
 {!visible.length&&<p>Không có mã phù hợp bộ lọc.</p>}</div>
 {pages>1&&<div className="ql-page">{at+1} / {pages}
 <button disabled={!at} onClick={()=>{setPage(at-1);show('');}}>‹ Trước</button>
 <button disabled={at+1===pages} onClick={()=>{setPage(at+1);show('');}}>Sau ›</button></div>}</div>
 <aside>
 {detail.map(x=><article key={x.symbol}><h3>{x.symbol} <Tag tone={tone(x.status)}>{names[x.status]}</Tag></h3>
 <HistoryLine feed={feeds[x.symbol]} asOf={run.snapshot.asOf} symbol={x.symbol}/>
 <div className="ql-prices">{[['Giá',x.price],['Dừng lỗ',x.sl],['Mục tiêu',x.target]].map(([label,n])=><div key={label}><small>{label}</small><b>{money(n as number)}</b></div>)}</div>
 <small>{industry[x.symbol]?.name??'Chưa rõ ngành'} · {x.before?'Phiên trước '+names[x.before]:''}</small>
 {x.r&&<><p>{x.setup?.group??'Chưa phân loại'} · {x.setup?.id??'Chưa chọn'} · {x.r.source??'—'}</p>
 <p>R:R ròng {x.rr?.toFixed(2)??'—'} · Hạn {x.r.finalTicket?.validUntilSession??'—'}</p>
 <p>{x.reason}</p><p>{x.r.nextCondition}</p>
 {x.risks.map(r=><p key={r}><b>Rủi ro</b> · {r}</p>)}
 {x.alternatives.length>0&&<details><summary>Phương án khác · {x.alternatives.length}</summary>
 {x.alternatives.map(c=><p key={c.id}>{c.source} · {c.setupId} · {c.name} · {c.trigger}</p>)}</details>}
 <details><summary>Điều kiện kiểm tra</summary>{x.r.gates.filter(g=>g.scope==='FINAL').map((g,i)=><p key={i}>{g.ruleId} · {g.reason} {g.actual??'—'} / {g.threshold??'—'} {g.unit}</p>)}</details>
 <EvidenceLink row={x.r} asOf={run.snapshot.asOf}/></>}
 {goal!=='T+'&&!x.picks.length&&<p>{x.reason}</p>}
 {x.picks.map(r=><div key={r.id}><b>{r.horizon==='HOLD_TECHNICAL'?'Kỹ thuật':r.horizon==='HOLD_VALUE'?'Cơ bản':'Thu nhập'} · {names[r.status]}</b>
 <p>{r.reason}</p><small>{r.source} · Giá ngày {r.evidence.session??'—'} · Dữ liệu ghi nhận {observed(r.horizon==='INCOME'?r.evidence.incomeObservedAt:r.evidence.financialObservedAt)}</small>
 <p>Vùng {r.zone?.map(money).join(' – ')??'—'} · Mốc sai {money(r.stop)}</p><p>Định giá {r.evidence.valuationRatio?.toFixed(2)??'—'} · Chất lượng {r.evidence.quality==null?'—':r.evidence.quality?'Đạt':'Chưa đạt'} · Lợi suất {r.evidence.yieldPct?.toFixed(2)??'—'}%</p></div>)}
 <button className="button subtle" onClick={()=>onOpen?.(x.symbol)}>Biểu đồ {x.symbol}</button></article>)}
 {!detail.length&&<p>Chọn lại bộ lọc để xem chi tiết mã.</p>}
 {goal==='T+'&&!prior&&<small>Thiếu phiên liền trước có cùng rổ và cấu hình.</small>}</aside></div>
 <small>Quan sát theo mục tiêu. Chỉ phiếu T+ cuối mới được xét cấp vốn. Không cộng điểm giữa các mục tiêu.</small></section>;
}

function comparisonRows(goal:Goal,selected:ReturnType<typeof goalRows>){
 type Row=ReturnType<typeof goalRows>[number];
 const row=(label:string,read:(x:Row)=>string)=>({label,values:selected.map(read)});
 const zone=(x:Row)=>x.zone?x.zone.map(money).join(' – '):'Thiếu';
 const common=[row('Trạng thái',x=>names[x.status]??'Thiếu'),row('Giá · nghìn đ',x=>money(x.price)),
  row('Vùng giá · nghìn đ',zone),row('Mốc vô hiệu · nghìn đ',x=>money(x.sl))];
 const digits=(value:number|null|undefined,unit='')=>value==null?'Thiếu':value.toFixed(2)+unit;
 if(goal==='T+')return [...common,row('R:R ròng',x=>digits(x.rr,'×')),row('Mục tiêu 1 · nghìn đ',x=>money(x.target))];
 const evidence=(x:Row)=>x.picks.find(r=>r.horizon===(goal==='Hold'?'HOLD_VALUE':'INCOME'))?.evidence;
 return [...common,row('Định giá so tham chiếu',x=>digits(evidence(x)?.valuationRatio,'×')),
  row('Chất lượng ngành',x=>evidence(x)?.quality==null?'Thiếu':evidence(x)?.quality?'Đạt':'Chưa đạt'),
  row('Lợi suất tiền mặt',x=>digits(evidence(x)?.yieldPct,'%'))];
}

function HistoryLine({feed,asOf,symbol}:{feed?:Feed;asOf?:string|null;symbol:string}){
 if(!feed||feed.sessionDate!==asOf)return null;
 const bars=feed.candles.slice(-21);
 if(bars.length<2||vnDateFromUnix(bars.at(-1)!.time)!==asOf||
    bars.some(b=>!Number.isFinite(b.close)||b.close<=0))return null;
 const closes=bars.map(b=>b.close),lo=Math.min(...closes),hi=Math.max(...closes);
 const change=100*(closes.at(-1)!/closes[0]-1);
 const points=closes.map((p,i)=>[4+i*292/(closes.length-1),hi===lo?30:55-50*(p-lo)/(hi-lo)]);
 const caption=(change>0?'+':'')+change.toFixed(2)+'%';
 const color=change>0?'#56dfb7':change<0?'#ff879b':'#9eb6d4';
 return <figure style={{margin:'6px 0'}}>
  <figcaption style={{display:'flex',justifyContent:'space-between',fontSize:12,color:'#aec2db'}}>
   <span>Giá đóng cửa · {bars.length} nến</span><b style={{color}}>{caption}</b>
  </figcaption>
  <svg role="img" aria-label={symbol+' từ '+vnDateFromUnix(bars[0].time)+' đến '+asOf+' · '+caption}
    viewBox="0 0 300 60" width="100%" height="60" preserveAspectRatio="none">
   <path d={'M4 '+points[0][1]+'H296'} stroke="#50607a" strokeDasharray="3 4"/>
   <polygon points={'4,60 '+points.join(' ')+' 296,60'} fill={color} opacity=".09"/>
   <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round"/>
   <circle cx="296" cy={points.at(-1)![1]} r="3" fill={color}/>
  </svg>
 </figure>;
}
