import {COST_VERSION} from '../trading-costs';
import {createContext,useContext,useEffect,useMemo,useState} from 'react';
import {price, type Feed,type Settings} from '../model';
import {strategyKey as settingsKey} from '../desk/settings-key';
import {changes,costs,history,outcomeRows,saveSession,type SavedDay,type Signal,type DecisionRow} from './session';
import type {RecommendReport} from './engine';

const positions=createContext({symbols:new Set<string>(),toggle:(_s:string)=>{}});
export const Positions=positions.Provider;
export function usePositions(mode:string){
 const key='tplus.recommend.held.'+mode;
 const read=()=>{try{return new Set<string>(JSON.parse(localStorage.getItem(key)||'[]'));}catch{return new Set<string>();}};
 const [symbols,set]=useState(read);
 useEffect(()=>{set(read());const sync=(e:StorageEvent)=>{if(e.key===key)set(read());};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[key]);
 return {symbols,toggle:(s:string)=>{const next=read();if(next.has(s))next.delete(s);else next.add(s);localStorage.setItem(key,JSON.stringify([...next]));set(next);}};
}
export function MarkHeld({symbol}:{symbol:string}){
 const {symbols,toggle}=useContext(positions);
 return <button className="button ghost" aria-pressed={symbols.has(symbol)} onClick={()=>toggle(symbol)}>{symbols.has(symbol)?'✓ Đang giữ':'Đánh dấu đang giữ'}</button>;
}
const textZone=(z:number[]|null)=>z?z.map(price).join(' – '):'—';
const fixed=(v:number)=>v.toFixed(1)+'%';
type Outcomes=ReturnType<typeof outcomeRows>;
function stats(rows:Outcomes){
 const valid=rows.filter(r=>r.ret!=null),avg=(f:(r:Outcomes[number])=>number)=>valid.reduce((s,r)=>s+f(r),0)/valid.length;
 return valid.length?`${valid.length} mẫu · lợi suất TB ${fixed(avg(r=>r.ret!))}`+
 (valid[0].excess==null?'':` · vượt VNINDEX TB ${fixed(avg(r=>r.excess!))} · drawdown TB ${fixed(avg(r=>r.drawdown!))}`):'Chưa có mẫu đủ điều kiện';
}
function Audit({days,feeds}:{days:SavedDay[];feeds:Record<string,Feed>}){
 const [kind,setKind]=useState<Signal['kind']>('T+'),[index,setIndex]=useState(0);
 const horizons=kind.startsWith('Hold')?[21,63,126]:[5,10,20],n=horizons[index];
 const rows=useMemo(()=>outcomeRows(days,feeds,kind,n),[days,feeds,kind,n]);
 const comparison=useMemo(()=>{
  if(!kind.startsWith('Hold'))return [];
  const tech=outcomeRows(days,feeds,'Hold PTKT',n),both=outcomeRows(days,feeds,'Hold kết hợp',n);
  const cohorts=new Map<string,{a:number[];b:number[]}>();
  for(const [group,samples] of [['a',tech],['b',both]] as const)for(const r of samples){
    if(r.ret==null||!r.sector)continue;
    const key=r.day+'/'+r.sector,g=cohorts.get(key)??{a:[],b:[]};g[group].push(r.ret);cohorts.set(key,g);
  }
  return [...cohorts].filter(([,g])=>g.a.length&&g.b.length);
 },[days,feeds,kind,n]);
 const counts=new Map<string,number>();for(const r of rows)counts.set(r.status,(counts.get(r.status)||0)+1);
 return <><p>Snapshot tại thời điểm quan sát. T+ giả lập vào ở open phiên sau nếu trong vùng, theo dõi TP/SL bằng OHLC đến hết kỳ. Lợi suất gồm chi phí cấu hình tại phiên ghi. Giả định bảo thủ: mô phỏng thoát từ phiên thứ tư tính cả phiên vào. Chạm mốc sớm hoặc cùng nến chạm TP/SL được thống kê riêng. Hold đo từ open phiên sau, drawdown theo giá đóng cửa. Mỗi mã đủ tiêu chí mỗi phiên là một quan sát, các kỳ có thể chồng lấn.</p>
 <label>Nhóm <select value={kind} onChange={e=>setKind(e.target.value as Signal['kind'])}>{['T+','Gom','Hold PTKT','Hold kết hợp'].map(k=><option key={k}>{k}</option>)}</select></label>{' '}
 <label>Kỳ hạn <select value={index} onChange={e=>setIndex(+e.target.value)}>{horizons.map((v,i)=><option key={v} value={i}>{v} phiên</option>)}</select></label>
 <p>{kind==='Gom'?rows.length+' quan sát vùng gom':stats(rows)}</p><p>{[...counts].map(([k,v])=>k+' '+v).join(' · ')}</p>
 {kind.startsWith('Hold')&&<details><summary>So hai cách Hold cùng phiên, cùng ngành · {comparison.length} nhóm đủ mẫu</summary><p>So tất cả mã đạt PTKT với tập con đạt thêm cơ bản trong từng nhóm.</p>{comparison.map(([key,g])=><p key={key}>{key} · PTKT {fixed(g.a.reduce((s,x)=>s+x,0)/g.a.length)} ({g.a.length} mã) · kết hợp {fixed(g.b.reduce((s,x)=>s+x,0)/g.b.length)} ({g.b.length} mã)</p>)}</details>}
 <details><summary>Chi tiết quan sát gần nhất</summary>{rows.slice(-100).reverse().map(r=><p key={r.day+r.symbol}>{r.day} · {r.symbol} · {r.status} {r.ret!=null&&fixed(r.ret)}</p>)}</details></>;
}
export function SessionReview({report,feeds,settings,mode,hydrated,onOpen}:{report:RecommendReport;feeds:Record<string,Feed>;settings:Settings;mode:string;hydrated:boolean;onOpen?:(s:string)=>void}){
 const {symbols}=useContext(positions),[days,setDays]=useState<SavedDay[]>([]),[error,fail]=useState(''),[audit,showAudit]=useState(false);
 const [query,search]=useState(''),[limit,more]=useState(10),[view,choose]=useState('Thay đổi');
 const rules=COST_VERSION+':'+settingsKey(settings);
 useEffect(()=>{
  let live=true;
  if(mode!=='live'){setDays([]);return;}
  async function refresh(){
   if(hydrated&&!report.provisional&&report.regime!=='UNKNOWN'&&report.eligibleCount&&report.decisions.every(r=>!feeds[r.symbol]?.source?.includes('DEMO'))){
    await saveSession({day:report.asOf,rules,observed:Date.now(),rows:report.decisions,costs:costs(settings)});
   }
   const result=await history(rules,report.asOf);if(live){setDays(result);fail('');}
  }
  refresh().catch(e=>{if(live)fail('Không đọc/ghi được nhật ký trên trình duyệt: '+String(e));});return()=>{live=false;};
 },[report,hydrated,mode,rules,settings,feeds]);
 const prior=days.filter(d=>d.rules===rules&&d.day<report.asOf).at(-1);
 const events=prior?changes(report.decisions,prior.rows,symbols):[];
 const oldScope=new Set(prior?.rows.map(r=>r.symbol)),currentScope=new Set(report.decisions.map(r=>r.symbol));
 const added=[...currentScope].filter(s=>!oldScope.has(s)).length,removed=[...oldScope].filter(s=>!currentScope.has(s)).length;
 const rows=report.decisions.filter(r=>r.symbol.includes(query.trim().toUpperCase())&&(view!=='Đang giữ'||symbols.has(r.symbol)));
 const heldMissing=[...symbols].filter(s=>!report.decisions.some(r=>r.symbol===s));
 const previousRows=new Map(prior?.rows.map(r=>[r.symbol,r]));
 function addPlan(r:DecisionRow){
  if(!r.ticket)return 'Chờ retest hoặc breakout tạo ticket mới';
  const old=previousRows.get(r.symbol);
  if(!old?.eligible)return 'Có ticket mua mới; thiếu phiên đối chiếu để xác nhận gia tăng';
  if(old.ticket && (!r.planId || !old.planId || r.planId===old.planId))return 'Ticket đang tiếp diễn · chờ tín hiệu mới cho phần gia tăng';
  return 'Ticket vừa kích hoạt · vùng '+textZone(r.ticket)+' · SL '+price(r.stop)+' · R:R '+(r.rr?.toFixed(2)??'—');
 }
 const renderRow=(r:DecisionRow)=><tr key={r.symbol}><td><button className="rc-chip" onClick={()=>onOpen?.(r.symbol)}>{r.symbol}</button><MarkHeld symbol={r.symbol}/></td><td>{r.held}</td><td>{r.eligible?r.entry:'Chờ dữ liệu hoặc thanh khoản đủ điều kiện'}<small>Vùng {textZone(r.ticket||r.holdZone||r.gom)}</small></td><td>{addPlan(r)}</td></tr>;
 return <section className="panel rc-session"><h2>Ưu tiên sau phiên</h2><div className="rc-tabs">{['Thay đổi','Đang giữ','Tra tất cả mã','Hậu kiểm'].map(v=><button key={v} className={view===v?'active':''} onClick={()=>{choose(v);more(10);showAudit(v==='Hậu kiểm');}}>{v}</button>)}</div>
 {error&&<p role="alert">{error}</p>}
 {view==='Thay đổi'&&<>{mode==='demo'?<p>Chế độ Demo. Nhật ký dùng phiên giá thật đã chốt.</p>:report.provisional?<p>Chờ chốt nến để đối chiếu hai phiên.</p>:!prior?<p>Chưa có phiên trước cùng cấu hình để so sánh. {days.some(d=>d.day===report.asOf)?'Đã ghi phiên làm mốc.':''}</p>:<><p>{prior.day} → {report.asOf} · {events.length} thay đổi · ưu tiên mã đang giữ</p>{(added>0||removed>0)&&<p>Phạm vi quan sát đổi: thêm {added} mã, vắng {removed} mã so với phiên trước.</p>}{events.slice(0,limit).map((e,i)=><p key={e.symbol+i}><button className="rc-chip" onClick={()=>onOpen?.(e.symbol)}>{e.symbol}</button> <b>{e.reason}</b> · {e.detail}</p>)}</>}{events.length>limit&&<button onClick={()=>more(limit+20)}>Xem thêm</button>}</>}
 {(view==='Đang giữ'||view==='Tra tất cả mã')&&<><label>Tìm mã <input value={query} onChange={e=>{search(e.target.value);more(10);}} /></label>
 {view==='Đang giữ'&&!symbols.size&&<p>Đánh dấu mã đang giữ từ thẻ khuyến nghị hoặc mục Tra tất cả mã.</p>}
 {view==='Đang giữ'&&heldMissing.length>0&&<p>Chưa có phân tích phiên này: {heldMissing.map(s=><span key={s}>{s} <MarkHeld symbol={s}/></span>)}</p>}
 <div className="table-scroll"><table><thead><tr>{['Mã','Nếu đang giữ','Nếu mua mới','Nếu gia tăng'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{rows.slice(0,limit).map(renderRow)}</tbody></table></div>{rows.length>limit&&<button onClick={()=>more(limit+20)}>Xem thêm</button>}</>}
 {audit&&(mode==='live'?<Audit days={days.filter(d=>d.rules===rules)} feeds={feeds}/>:<p>Hậu kiểm dùng các phiên thật đã lưu.</p>)}
 </section>;
}
