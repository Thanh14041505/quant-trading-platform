import {usePage,Track} from './Browse';
import {useState} from 'react';
import {fmt,price} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import {WYCKOFF_PHASE_LABELS,WYCKOFF_PHASES,wyckoffBiasLabel} from '../strategy-lab/wyckoff-display';
import type {WyckoffPhaseRead} from '../strategy-lab/wyckoff-phase';
import type {OpenSetup} from './StructureSetups';
import {matchesWyckoffView,WYCKOFF_FOCUS_LIMIT,WYCKOFF_PLAN_LABELS} from './wyckoff-watch';
import type {WyckoffWatchRow,WyckoffWatchView} from './wyckoff-watch';

const VIEWS: {id:WyckoffWatchView;label:string}[] = [
  {id:'watch',label:'Nền gom C/D'},
  {id:'risk',label:'Rủi ro phân phối'},
  {id:'all',label:'Mọi pha'},
];
const STATUS_LABELS: Record<WyckoffPhaseRead['status'],string> = {
  ACTIVE:'Đang theo dõi',
  INVALIDATED:'Đã mất hiệu lực',
  EXPIRED:'Quá cửa sổ theo dõi',
  UNAVAILABLE:'Thiếu bằng chứng',
};
const formatDay = (day:string) => day.split('-').reverse().join('/');

function PhaseRows({row,onOpen}: {row:WyckoffWatchRow;onOpen?:OpenSetup}) {
  const {symbol,read,ticket,entry,state,quote}=row;
  const onChart=()=>onOpen?.(symbol,row.execution?.source==='STRUCTURE' ? row.execution.structure : undefined);
  const phaseDay=read.phaseAt ? vnDateFromUnix(read.phaseAt) : null;
  const events=read.events.slice(-4);
  const extraGate=row.execution?.status==='WAIT' ? row.execution.gates.find(gate=>gate.detail!==row.reason) : undefined;
  return <tr>
    <th scope="row">{onOpen ? <button type="button" className="rc-ticker" onClick={onChart}>{symbol}</button> : <b>{symbol}</b>}
      <small><time dateTime={row.day}>{formatDay(row.day)}</time>{quote!=null&&<> · {price(quote)}</>}</small>
    </th>
    <td>
      <b className="qr-bias" data-bias={read.bias} title={read.phase ? WYCKOFF_PHASE_LABELS[read.phase] : undefined}>Pha {read.phase} · {wyckoffBiasLabel(read.bias)}</b>
      <small>{STATUS_LABELS[read.status]}{phaseDay&&<> · từ <time dateTime={phaseDay}>{formatDay(phaseDay)}</time></>}</small>
      <div>{read.summary}</div>
      {events.length>0&&<details>
        <summary>Dấu hiệu ghi nhận</summary>
        <ul>{events.map((e,i)=>{
          const detected=vnDateFromUnix(e.knownAt);
          return <li key={e.kind+e.time+i}><b>{e.kind}</b> tại {price(e.price)} · đủ bằng chứng <time dateTime={detected}>{formatDay(detected)}</time>
            {e.rvol!=null&&<> · RVOL {fmt(e.rvol,2)}×</>}</li>;
        })}</ul>
      </details>}
    </td>
    <td>
      <div>{read.next}</div>
      {read.range&&<small>Biên {price(read.range.low)}–{price(read.range.high)}</small>}
      {read.range&&quote!=null&&read.range.high>read.range.low&&<div className="qr-range">Giá {quote<read.range.low?'dưới biên':quote>read.range.high?'trên biên':'trong biên'}<Track value={Math.max(0,quote-read.range.low)} max={read.range.high-read.range.low}/></div>}
      {read.invalidation&&<small className="qr-alert">Mốc xem lại {read.invalidation.direction==='BELOW'?'đóng dưới':'đóng trên'} {price(read.invalidation.price)}</small>}
    </td>
    <td>
      <b className={state==='READY'||state==='PROBE'?'positive':state==='RISK'?'negative':undefined}>{WYCKOFF_PLAN_LABELS[state]}</b>
      <p>{row.reason}</p>
      {extraGate&&<small>Điều kiện T+ còn chặn · {extraGate.detail}</small>}
      {ticket&&<small>
        {row.execution?.source==='STRUCTURE'?'Ticket cấu trúc':'Ticket Scanner'}
        {entry && <> · vùng {price(entry.low)}–{price(entry.high)}</>}
        {' '}· SL {price(ticket.sl)} · TP1 {price(ticket.tp1)}
        {ticket.netRRNow!=null&&<> · R:R ròng {fmt(ticket.netRRNow,2)}×{ticket.requiredRR!=null&&<> / cần {fmt(ticket.requiredRR,2)}×</>}</>}
      </small>}
    </td>
  </tr>;
}

export function WyckoffWatch({rows,scanned,onOpen}: {
  rows:readonly WyckoffWatchRow[];
  scanned:number;
  onOpen?:OpenSetup;
}) {
  const [view,setView]=useState<WyckoffWatchView>('watch');
  const [phase,setPhase]=useState('all');
  const [query,setQuery]=useState('');
  const [expand,setExpand]=useState(false);
  const symbolQuery=query.trim().toUpperCase();
  const filtered=rows.filter(row=>matchesWyckoffView(row,view) &&
    (phase==='all'||row.read.phase===phase) && (!symbolQuery||row.symbol.includes(symbolQuery)));
  const displayed=view==='watch'&&!expand ? filtered.slice(0,WYCKOFF_FOCUS_LIMIT) : filtered;
  const {items,pager}=usePage(displayed,view+phase+symbolQuery+expand);
  return <section className="panel rc-wyckoff-watch" aria-labelledby="rc-wyckoff-title">
    <h2 id="rc-wyckoff-title">Theo dõi nền Wyckoff D1</h2>
    <p>Ưu tiên nền gom pha C đang test hoặc pha D đã có dấu hiệu vượt biên. Dùng nến đã chốt để đọc cấu trúc, rồi đối chiếu ticket T+ và R:R ròng trước khi xét vùng vào. Giá tính theo nghìn VNĐ.</p>
    <div className="rc-tabs" aria-label="Nhóm theo dõi Wyckoff">
      {VIEWS.map(({id,label})=><button type="button" key={id} aria-pressed={view===id} className={view===id?'active':''}
        onClick={()=>{setView(id);setPhase('all');setExpand(false);}}>{label}
        <span>{rows.filter(row=>matchesWyckoffView(row,id)).length}</span>
      </button>)}
    </div>
    <div className="rc-wyckoff-controls">
      <label>Pha
        <select value={phase} onChange={e=>{setPhase(e.target.value);setExpand(false);}}>
          <option value="all">Tất cả</option>
          {WYCKOFF_PHASES.map(p=><option value={p} key={p}>Pha {p}</option>)}
        </select>
      </label>
      <label>Mã cổ phiếu <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nhập mã"/></label>
      <small aria-live="polite">{displayed.length}/{filtered.length} mã theo bộ lọc · {rows.length}/{scanned} mã có pha</small>
    </div>
    {displayed.length ? <div className="table-scroll">
      <table>
        <thead><tr><th scope="col">Mã · giá phiên</th><th scope="col">Pha · bằng chứng</th><th scope="col">Điều kiện tiếp theo</th><th scope="col">Đối chiếu kế hoạch</th></tr></thead>
        <tbody>{items.map(row=><PhaseRows key={row.symbol} row={row} onOpen={onOpen}/>)}</tbody>
      </table>
    </div> : <p className="rc-empty">{view==='watch'&&!symbolQuery&&phase==='all'
      ? 'Chưa có mã nào đạt tiêu chí nền gom pha C hoặc D. Mở Mọi pha để xem các nền còn đang hình thành.'
      : 'Chưa có mã nào khớp bộ lọc.'}</p>}
    {pager}
    {view==='watch'&&filtered.length>WYCKOFF_FOCUS_LIMIT&&<button type="button" className="button ghost" aria-expanded={expand}
      onClick={()=>setExpand(!expand)}>{expand?'Thu gọn danh sách':'Xem toàn bộ mã pha C/D'}</button>}
  </section>;
}
