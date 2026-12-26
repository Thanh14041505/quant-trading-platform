import {CandidateConditions} from './CandidateConditions';
import {countSignals,type Signal,type Verdict} from './profile';

// Ký hiệu đi kèm màu để không phụ thuộc vào màu.
const MARK:Record<Verdict,string>={support:'✓',against:'✗',neutral:'•',missing:'?'};

export default function StockCard({symbol,industry,signals,blocker,onOpen}:{blocker?:string;symbol:string;industry:string|null;signals:Signal[];onOpen:(s:string)=>void}){
  const n=countSignals(signals),scanner=signals.find(s=>s.source==='Scanner')??signals[0];
  return <li className="hz-card">
    <div><button onClick={()=>onOpen(symbol)}>{symbol}</button><span>{industry??'Chưa rõ ngành'}</span><b>{scanner?.headline}</b></div>
    <p>{signals.map(s=><span key={s.source} className={`hz-chip hz-${s.verdict}`}>{MARK[s.verdict]} {s.source}{s.note?` ${s.note}`:''}</span>)}</p>
    {blocker&&<p className="hz-block">{blocker}</p>}
    {scanner?.plan&&<CandidateConditions plan={scanner.plan}/>}
    <details><summary>Ủng hộ {n.support}, ngược {n.against}, thiếu {n.missing}. Xem lý do</summary>
      <ul>{signals.map(s=><li key={s.source}><b>{s.source}:</b> {s.headline}</li>)}</ul></details>
  </li>;
}
