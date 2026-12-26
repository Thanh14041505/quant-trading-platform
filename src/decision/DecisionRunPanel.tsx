import {Tag,Pager} from './Compact';
import {describeSetup} from './setup-catalog';
import {useMemo,useState} from 'react';
import {fmt,price} from '../model';
import {readUi,writeUi} from '../workspace/ui-state';
import {ticketEntry} from '../execution';
import {decisionFunnel,type DecisionRun,type OpportunityGroup} from './record';
import {EvidenceLink} from '../validation/EvidenceLink';
import {GATE_LABELS} from '../recommend/buy-audit';

export const GROUP_LABEL:Record<OpportunityGroup,string>={
 READY:'Có thể mua T+',PROBE:'Thăm dò T+',PRICE:'Chờ giá',TRIGGER:'Chờ xác nhận',
 POLICY:'Chỉ thấy vướng nhóm chính sách',ECONOMICS:'Chưa đủ biên / vốn',MULTIPLE:'Nhiều trở ngại',
 NO_PLAN:'Chưa có kế hoạch',DATA:'Thiếu dữ liệu'
};
export function downloadDecisionRun(run:DecisionRun){
 const url=URL.createObjectURL(new Blob([JSON.stringify(run,null,2)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='finlens-decision-'+run.snapshot.runId+'.json';link.click();URL.revokeObjectURL(url);
}
export function DecisionRunPanel({run,onOpen,onResearch,status,priority,preferencesKey}:{run?:DecisionRun;onOpen?:(symbol:string)=>void;onResearch?:(symbol:string)=>void;status?:string;
 priority?:ReadonlyMap<string,number>;preferencesKey?:string}){
 const [group,setGroup]=useState<OpportunityGroup|'all'>(()=>preferencesKey?
  readUi(preferencesKey+'DecisionGroup','all',(v):v is OpportunityGroup|'all'=>typeof v==='string'&&(v==='all'||Object.hasOwn(GROUP_LABEL,v))):'all');
 const [query,setQuery]=useState(()=>preferencesKey?
  readUi(preferencesKey+'DecisionQuery','',(v):v is string=>typeof v==='string'):'');
 const [requested,go]=useState(0);
 const funnel=useMemo(()=>decisionFunnel(run?.records??[]),[run]);
 const counts=useMemo(()=>Object.fromEntries(Object.keys(GROUP_LABEL).map(g=>[g,run?.records.filter(r=>r.group===g).length??0])),[run]);
 if(!run)return <section className="panel"><h3>Quyết định cuối T+</h3><p>Chờ hoàn thành phân tích và dữ liệu cùng revision. Không sử dụng tín hiệu thô thay quyền mua cuối.</p></section>;
 const visible=run.records.filter(r=>(group==='all'||r.group===group)&&r.symbol.includes(query.trim().toUpperCase())).sort((a,b)=>
  Object.keys(GROUP_LABEL).indexOf(a.group)-Object.keys(GROUP_LABEL).indexOf(b.group)||
  (priority?.get(a.symbol)??Infinity)-(priority?.get(b.symbol)??Infinity)||a.symbol.localeCompare(b.symbol));
 const page=Math.max(0,Math.min(requested,Math.ceil(visible.length/8)-1));
 return <section className="panel desk-panel ql-analysis">
  <div className="panel-title"><div><h3>Quyết định cuối T+ · {run.snapshot.asOf??'Chưa có VNINDEX'}</h3>
   <p>{run.snapshot.mode==='demo'?'DEMO · ':''}{new Date(run.observedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} · revision {run.id}</p></div>
   <button type="button" className="button subtle" onClick={()=>downloadDecisionRun(run)}>Xuất quyết định JSON</button></div>
  <p>{funnel.symbols} mã · {funnel.candidates} ứng viên · {funnel.screened} qua đầu vào · {funnel.setup} có setup · <b>{funnel.ready} mua · {funnel.probe} thăm dò</b></p>
  <p>Số lượng ticket là giả định theo cấu hình, chưa cấp vốn tài khoản thật. Quét lại để kiểm tra trước phiên giao dịch. Không có chỉ tiêu số lệnh tối thiểu.</p>
  {status&&<p role="status">{status}</p>}
  <div className="tabs">{(['all',...Object.keys(GROUP_LABEL)] as (OpportunityGroup|'all')[]).map(g=><button type="button" key={g} aria-pressed={group===g} onClick={()=>{setGroup(g);go(0);if(preferencesKey)writeUi(preferencesKey+'DecisionGroup',g);}}>{g==='all'?'Tất cả':GROUP_LABEL[g]} <span>{g==='all'?funnel.symbols:counts[g]}</span></button>)}</div>
  <details className="ql-funnel"><summary>Phễu theo lỗi đầu tiên và các lỗi giao nhau</summary>
   <p>Đây là nhóm lỗi đầu tiên được quan sát, không phải một phép mô phỏng bỏ luật. Các lỗi đồng thời không cộng thành tổng số mã.</p>
   <div role="region" aria-label="Thống kê lỗi" tabIndex={0} className="table-scroll" style={{contain:"inline-size",overflowX:"auto"}}><table><thead><tr><th>Nhóm</th><th>Lỗi đầu tiên / trạng thái</th><th>Tất cả lỗi</th></tr></thead><tbody>
    {[...new Set([...Object.keys(funnel.first),...Object.keys(funnel.all)])].map(key=><tr key={key}><td>{GATE_LABELS[key as keyof typeof GATE_LABELS]??key}</td><td><progress max={Math.max(1,funnel.symbols)} value={funnel.first[key]??0}/> {funnel.first[key]??0}</td><td><progress max={Math.max(1,funnel.symbols)} value={funnel.all[key]??0}/> {funnel.all[key]??0}</td></tr>)}
   </tbody></table></div></details>
  <label>Tìm mã <input value={query} onChange={e=>{setQuery(e.target.value);go(0);if(preferencesKey)writeUi(preferencesKey+'DecisionQuery',e.target.value);}} placeholder="Mã cổ phiếu"/></label>
  {!visible.length&&<p>Không có mã trong nhóm này.</p>}
  {visible.slice(page*8,page*8+8).map(r=>{const zone=ticketEntry(r.finalTicket),selected=r.candidates.find(c=>c.id===r.selectedId);return <details key={r.id} className="buy-audit-result">
   <summary><b>{r.symbol}</b> <Tag tone={r.group==='READY'?'mint':r.group==='DATA'?'gold':r.finalStatus==='BLOCKED'?'red':'sky'}>{GROUP_LABEL[r.group]}</Tag> {selected?.name??'Chưa chọn setup'} <small>{r.source??'—'} · {r.finalStatus}</small></summary>
   <p>Scanner gốc: {r.rawStatus??'Chưa có'} → Quyết định cuối: {r.finalStatus}</p>
   <p>{r.reason}</p><p><b>Điều kiện tiếp theo:</b> {r.nextCondition}</p>
   {zone&&r.finalTicket&&<p>Vùng ticket (nghìn đ): {price(zone.low)}–{price(zone.high)} · SL {price(r.finalTicket.sl)} · TP1 {price(r.finalTicket.tp1)} · {r.finalTicket.shares} cp giả định
    {preferencesKey&&<> · Giá tối đa {price(zone.high)} · TP2 {price(r.finalTicket.tp2)} · R:R ròng {fmt(r.finalTicket.netRR,2)}
     {' · hiệu lực đến '+(r.finalTicket.validUntilSession??'chưa ghi hết hạn')}</>}</p>}
   {r.heldContext&&<p>Nếu đang giữ: {r.heldContext.reason}</p>}
   {r.diagnosticGates.length>0&&<ul>{r.diagnosticGates.map(g=><li key={g.id+g.detail}>{GATE_LABELS[g.id]} · {g.detail}</li>)}</ul>}
   <details><summary>{r.candidates.length} ứng viên trước khi chọn</summary>{r.candidates.map(c=><p key={c.id}>{c.id===r.selectedId?'Được chọn · ':''}{c.name} · {describeSetup(c.setupId,c.source).group??(c.source==='STRUCTURE'?'Cấu trúc':'Chưa phân nhóm')} · {c.source} · {c.rawDecision} · {c.trigger}{c.conflicts.length?' · '+c.conflicts.join(' · '):''}</p>)}</details>
   {onOpen&&<button type="button" className="button ghost" onClick={()=>onOpen(r.symbol)}>Mở mã {r.symbol}</button>}
   <EvidenceLink row={r} asOf={run.snapshot.asOf}/>
   {onResearch&&<button type="button" className="button ghost" onClick={()=>onResearch(r.symbol)}>Backtest mã {r.symbol}</button>}
  </details>})}
  <Pager page={page} onPage={go} count={visible.length}/>
 </section>;
}
