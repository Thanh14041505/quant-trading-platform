import {sessionClose} from '../session-clock.mjs';
import {Tag,Pager} from './Compact';
import {netCashYield} from '../overview/events';
import {useMemo,useState} from 'react';
import type {HorizonRecord,HorizonRun,Horizon} from './horizons';
import {price} from '../model';
import {readUi,writeUi} from '../workspace/ui-state';
const labels:Record<Horizon,string>={ACCUMULATION:'Gom / tích lũy',HOLD_TECHNICAL:'Hold PTKT / Stage 2',HOLD_VALUE:'Hold chất lượng + định giá',INCOME:'Thu nhập cổ tức'};
const statuses={IN_RANGE:'Trong vùng nghiên cứu',WATCH:'Theo dõi',NO_SETUP:'Chưa đạt',UNKNOWN:'Thiếu dữ liệu'} as const;
export function HorizonPanel({run,onOpen,mode,status,preferencesKey}:{status:string;run?:HorizonRun;onOpen?:(s:string)=>void;mode:'live'|'demo';preferencesKey?:string}){
 const [h,setH]=useState<Horizon>(()=>preferencesKey?readUi(preferencesKey+'Horizon','HOLD_VALUE',(v):v is Horizon=>typeof v==='string'&&Object.hasOwn(labels,v)):'HOLD_VALUE');
 const [query,setQuery]=useState(()=>preferencesKey?readUi(preferencesKey+'ResearchQuery','',(v):v is string=>typeof v==='string'):'');
 const [requested,go]=useState(0);
 const [statusFilter,choose]=useState('');
 const [pit,setPit]=useState('');
 const rows=useMemo(()=>run?.records.filter(r=>r.horizon===h)??[],[run,h]);
 if(!run)return null;
 const order:Record<HorizonRecord['status'],number>={IN_RANGE:0,WATCH:1,NO_SETUP:2,UNKNOWN:3};
 const visible=rows.filter(r=>(!statusFilter||r.status===statusFilter)&&r.symbol.includes(query.toUpperCase().trim())).sort((a,b)=>order[a.status]-order[b.status]||a.symbol.localeCompare(b.symbol));
 const page=Math.max(0,Math.min(requested,Math.ceil(visible.length/8)-1));
 return <section className="panel ql-analysis"><h3>Hồ sơ đầu tư theo kỳ hạn</h3><p>{mode==='demo'?'DEMO · ':''}Revision {run.id} · T+ {run.parentRevision}. Mỗi mã có hồ sơ độc lập, không cộng điểm giữa kỳ hạn, không giữ tiền hai lần. Chỉ nghiên cứu; chưa cấp vốn. Dữ liệu cơ bản hiện tại không đồng nghĩa dữ liệu PIT lịch sử.</p>
 <div className="tabs">{Object.entries(labels).map(([id,label])=><button key={id} aria-pressed={h===id} onClick={()=>{setH(id as Horizon);choose('');setPit('');go(0);if(preferencesKey)writeUi(preferencesKey+'Horizon',id);}}>{label}</button>)}</div>
 <div className="ql-tools">{[['','Tất cả'],...Object.entries(statuses)].map(([id,label])=><button key={id} className={id==='UNKNOWN'?'gold':id==='IN_RANGE'?'mint':'sky'} aria-pressed={statusFilter===id} onClick={()=>{choose(id);go(0);}}>{label} <b>{rows.filter(r=>!id||r.status===id).length}</b></button>)}</div>
 <label>Tìm mã <input value={query} onChange={e=>{setQuery(e.target.value);go(0);setPit('');if(preferencesKey)writeUi(preferencesKey+'ResearchQuery',e.target.value);}}/></label>
 {mode==='live'&&<><button className="button subtle" disabled={!rows.some(r=>r.symbol===query.trim().toUpperCase()&&r.evidence.session)} onClick={async()=>{
 const symbol=query.trim().toUpperCase(),session=rows.find(r=>r.symbol===symbol)?.evidence.session;
 if(!session)return;
 setPit('Đang đọc PIT…');
 try{const {readStrictFinancial}=await import('../hold/point-in-time.mjs');
 const result=await readStrictFinancial(symbol,sessionClose(session));
 setPit(symbol+' · '+session+' 15:00 ICT · '+(result?result.fields.length+' trường đủ thời điểm, '+result.excluded.length+' trường loại; quan sát '+new Date(result.observedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'Chưa lưu quan sát đủ cutoff.'));
 }catch(e){setPit(String(e));}
 }}>Kiểm tra PIT cho mã chính xác</button><small role="status">{pit}</small></>}
 <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Trạng thái</th><th>Bằng chứng / điều kiện</th><th>Vùng (nghìn đ)</th></tr></thead><tbody>
 {visible.slice(page*8,page*8+8).map(r=><tr key={r.id}><td>{onOpen?<button className="rc-chip" onClick={()=>onOpen(r.symbol)}>{r.symbol}</button>:r.symbol}</td><td><Tag tone={r.status==="UNKNOWN"?"gold":r.status==="IN_RANGE"?"mint":"sky"}>{statuses[r.status]}</Tag>{r.strictIncome&&<small>Đạt incomePlan</small>}</td><td>{r.reason}{preferencesKey&&<small>{r.source} · {r.evidence.session??'Phiên giá chưa đủ'}{r.stop!=null&&' · Xem lại tại '+price(r.stop)}{r.evidence.yieldPct!=null&&' · Gộp '+r.evidence.yieldPct.toFixed(2)+'% · sau thuế 5% '+(netCashYield(r.evidence.yieldPct)?.toFixed(2)??'—')+'%'}</small>}{r.evidence.valuationRatio!=null&&<small>Multiple / tham chiếu: {r.evidence.valuationRatio.toFixed(2)}</small>}{r.evidence.financialObservedAt!=null&&<small>Cơ bản nhận {new Date(r.evidence.financialObservedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</small>}{r.evidence.incomeObservedAt!=null&&<small>Cổ tức nhận {new Date(r.evidence.incomeObservedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</small>}</td><td>{r.zone?r.zone.map(price).join('–'):'—'}</td></tr>)}
 </tbody></table></div>
 {!visible.length&&<p>Không có mã phù hợp bộ lọc.</p>}<Pager page={page} onPage={go} count={visible.length}/>
 <button className="button ghost" onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(run,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='finlens-horizons-'+run.id+'.json';a.click();URL.revokeObjectURL(url);}}>Xuất hồ sơ JSON</button><small role="status">{status}</small>
 </section>;
}
