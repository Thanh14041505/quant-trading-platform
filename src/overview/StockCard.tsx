import {CandidateConditions} from './CandidateConditions';
import {countSignals,type Signal,type Verdict} from './profile';

// Ký hiệu đi kèm màu để không phụ thuộc vào màu.
const MARK:Record<Verdict,string>={support:'✓',against:'✗',neutral:'•',missing:'?'};

export default function StockCard({symbol,industry,signals,blocker,onOpen,flowLoad}:{blocker?:string;flowLoad?:{disabled:boolean;label:string;status?:string;run:()=>void};symbol:string;industry:string|null;signals:Signal[];onOpen:(s:string)=>void}){
  const n=countSignals(signals),scanner=signals.find(s=>s.source==='Scanner');
  return <li className="hz-card">
    <header><button onClick={()=>onOpen(symbol)}>{symbol}</button><span>{industry??'Chưa rõ ngành'}</span>{!scanner&&<small>{signals[0]?.source}</small>}</header>
    <strong>{(scanner??signals[0])?.headline}</strong>
    {n.support+n.against+n.missing>0&&<p>{signals.filter(s=>s.verdict==='support'||s.verdict==='against').map(s=>
      <span key={s.source} className={`hz-chip hz-${s.verdict}`}>{MARK[s.verdict]} {s.source}{s.note?` ${s.note}`:''}</span>)}
      {n.missing>0&&<span className="hz-chip hz-missing">Thiếu {n.missing}</span>}</p>}
    {flowLoad&&<p><button type="button" aria-label={flowLoad.label+' · '+symbol} disabled={flowLoad.disabled} onClick={flowLoad.run}>{flowLoad.label}</button>
      {flowLoad.status&&<small role="status"> {flowLoad.status}</small>}</p>}
    {blocker&&<p className="hz-block">{blocker}</p>}
    {signals.map(signal=>signal.plan&&<CandidateConditions key={signal.source} plan={signal.plan}/>)}
    {(signals.length>1||signals.some(s=>s.href||s.detail?.length||s.asOf))&&<details><summary>Ủng hộ {n.support}, ngược {n.against}, thiếu {n.missing}. Xem lý do</summary>
      <ul>{signals.map(s=><li key={s.source}><b>{s.source}:</b> {s.headline}
        {s.asOf&&<small> · Phiên {s.asOf}</small>}
        {!!s.detail?.length&&<ul>{s.detail.map(item=><li key={item}>{item}</li>)}</ul>}
        {s.href&&<a href={s.href}>Mở {s.source}</a>}</li>)}</ul></details>}
  </li>;
}
