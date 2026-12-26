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
export default function GoalBoard({run,report,history,industry,benchmark,onOpen}:{run:DecisionRun;report:RecommendReport;history:DecisionRun[];industry:TradingMembership;benchmark?:Feed;onOpen?:(s:string)=>void}){
 const [goal,choose]=useState<Goal>('T+'),[query,find]=useState(''),[filter,setFilter]=useState(''),[sector,setSector]=useState('');
 const [group,selectGroup]=useState('');
 const [checked,compare]=useState<string[]>([]),[active,show]=useState('');
 const prior=useMemo(()=>previousSession(run,history,benchmark?.candles.map(x=>vnDateFromUnix(x.time))??[]),[run,history,benchmark]);
 const rows=useMemo(()=>goalRows(run,report.horizonRun,goal,prior),[goal,run,report.horizonRun,prior]);
 const visible=rows.filter(x=>(!group||x.setup?.group===group)&&(!sector||industry[x.symbol]?.name===sector)&&x.symbol.includes(query.trim().toUpperCase())&&(!filter||x.status===filter));
 const selected=rows.filter(x=>checked.length?checked.includes(x.symbol):x.symbol===active);
 const detail=selected.length?selected:visible.slice(0,1);
 const options=[...new Set(rows.map(x=>industry[x.symbol]?.name).filter(Boolean))].sort();
 return <section className="panel goals" aria-label="Đối chiếu mục tiêu">
 <div className="goal-tools">{(['T+','Hold','Cổ tức'] as const).map((g,i)=><button key={g} className="button subtle" aria-pressed={g===goal}
 onClick={()=>{choose(g);selectGroup('');compare([]);setFilter('');show('');}}>{g} · {['3–15 phiên','3–12 tháng','≥12 tháng'][i]}</button>)}
 <small>{run.snapshot.asOf} · {visible.length}/{rows.length} mã · revision {run.id}</small></div>
 <div className="goal-tools"><input aria-label="Tìm mã theo mục tiêu" placeholder="Tìm mã" value={query} onChange={e=>{find(e.target.value);show('');}}/>
 <select aria-label="Ngành mục tiêu" value={sector} onChange={e=>{setSector(e.target.value);show('');}}><option value="">Mọi ngành</option>{options.map(n=><option key={n}>{n}</option>)}</select>
 <select aria-label="Trạng thái mục tiêu" value={filter} onChange={e=>{setFilter(e.target.value);show('');}}><option value="">Mọi trạng thái</option>{[...new Set(rows.map(x=>x.status))].map(s=><option value={s} key={s}>{names[s]}</option>)}</select>
 {goal==='T+'&&<select aria-label="Nhóm chiến thuật" value={group} onChange={e=>{selectGroup(e.target.value);show('');}}><option value="">Mọi chiến thuật</option>
 {[...new Set(rows.map(x=>x.setup?.group).filter(Boolean))].map(n=><option key={n}>{n}</option>)}</select>}
 <button className="button ghost" onClick={()=>compare([])}>Bỏ so sánh · {checked.length}/3</button></div>
 <div className="goal-content"><div className="goal-scroll"><table><thead><tr><th>So</th><th>Mã</th><th>Trạng thái</th><th>Giá</th><th>Vùng</th><th>SL</th><th>TP1</th></tr></thead>
 <tbody>{visible.map(x=><tr key={x.symbol}><td><input type="checkbox" aria-label={'So sánh '+x.symbol} checked={checked.includes(x.symbol)}
 disabled={checked.length>=3&&!checked.includes(x.symbol)} onChange={e=>compare(e.target.checked?[...checked,x.symbol]:checked.filter(s=>s!==x.symbol))}/></td>
 <td><button className="ov-link" onClick={()=>{show(x.symbol);compare([]);}}>{x.symbol}</button></td><td>{names[x.status]}{x.status==='WAIT'&&(x.r?.group==='PRICE'?' giá':' xác nhận')}</td>
 <td>{money(x.price)}</td><td>{x.zone?x.zone.map(money).join(' – '):'—'}</td><td>{money(x.sl)}</td><td>{money(x.target)}</td></tr>)}</tbody></table>
 {!visible.length&&<p>Không có mã phù hợp bộ lọc.</p>}</div>
 <aside>{goal==='T+'&&!prior&&<small>Thiếu phiên liền trước có cùng rổ và cấu hình.</small>}
 {detail.map(x=><article key={x.symbol}><h3>{x.symbol} · {names[x.status]}</h3>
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
 <button className="button subtle" onClick={()=>onOpen?.(x.symbol)}>Biểu đồ {x.symbol}</button></article>)}</aside></div>
 <small>Quan sát theo mục tiêu. Chỉ phiếu T+ cuối mới được xét cấp vốn. Không cộng điểm giữa các mục tiêu.</small></section>;
}
