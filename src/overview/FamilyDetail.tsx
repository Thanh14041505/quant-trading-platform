import {useState} from 'react';
import {FAMILIES} from './families';
import {REGIMES,ENOUGH,type Regime} from './regime-lab';
import {provenFit,type SymbolFit,type DetailReport} from './rule-detail';
import {SMART_PRESETS} from '../smart-filters';

const r=(v:number)=>`${v>0?'+':''}${v.toFixed(2)}R`;
export const ruleName=(key:string)=>FAMILIES.find(f=>f.key===key)?.name??SMART_PRESETS.find(p=>p.id===key)?.name??key;

export function RuleTable({detail,now}:{detail:DetailReport;now:Regime|null}){
  const [family,setFamily]=useState('');
  const keys=FAMILIES.filter(f=>!family||f.key===family).flatMap(f=>f.ids);
  const at=(key:string,regime:Regime|null)=>regime?detail.stats[key]?.[regime]:undefined;
  const rank=(key:string)=>{const s=at(key,now);return !s||s.n<ENOUGH?-99:s.avgR+(s.solid?10:0);};
  return <>
    <h3>Rule ổn định nhất theo từng thị trường</h3>
    <div className="hz-grid">{detail.regimes.map(regime=>{
      const top=FAMILIES.flatMap(f=>f.ids).filter(k=>at(k,regime)?.solid).sort((a,b)=>at(b,regime)!.avgR-at(a,regime)!.avgR).slice(0,3);
      return <div key={regime}><b>{REGIMES[regime]}{regime===now?' (nay)':''}</b>
        {top.length?<ol>{top.map(k=><li key={k}>{ruleName(k)}: {r(at(k,regime)!.avgR)} <small>({at(k,regime)!.n} lệnh)</small></li>)}</ol>:<p className="hz-empty">Không rule nào ổn định, nên đứng ngoài.</p>}</div>;
    })}</div>
    <h3>Toàn bộ rule</h3>
    <label>Họ chiến thuật <select value={family} onChange={e=>setFamily(e.target.value)}><option value="">Tất cả</option>{FAMILIES.map(f=><option key={f.key} value={f.key}>{f.name}</option>)}</select></label>
    <div className="hz-scroll hz-tall"><table><thead><tr><th>Rule</th>{detail.regimes.map(k=><th key={k}>{REGIMES[k]}{k===now?' (nay)':''}</th>)}</tr></thead>
      <tbody>{[...keys].sort((a,b)=>rank(b)-rank(a)).map(key=><tr key={key}><td>{ruleName(key)}<br/><small>{key}</small></td>
        {detail.regimes.map(regime=>{const s=at(key,regime);return <td key={regime}>{!s?'—':<><b className={s.n<ENOUGH?'':s.avgR>0?'hz-up':'hz-down'}>{r(s.avgR)}{s.solid?' ✓':''}</b><br/><small>{s.n} lệnh · {s.win.toFixed(0)}%<br/>gần đây {s.recentR===null?'—':r(s.recentR)}</small></>}</td>;})}</tr>)}</tbody></table></div>
  </>;
}

export function FitEvidence({fit:f}:{fit:SymbolFit}){
  return <small>
    <strong className={f.avgR>0?'hz-up':'hz-down'}>Riêng mã {r(f.avgR)}</strong>
    {' · '}{f.n} lệnh · thắng {f.win.toFixed(0)}%<br/>
    {f.solid?'Chiến thuật ổn định trên rổ':'Chiến thuật chưa ổn định trên rổ'}
    {f.avgR<=0&&' · Riêng mã chưa có lãi bình quân'}
  </small>;
}

export const fitNote='Mặc định cần ít nhất 5 lệnh trên mã, R bình quân riêng và điểm sau điều chỉnh đều dương. Chiến thuật cần 30 lệnh trên rổ, R dương toàn kỳ và 30% thời gian cuối. Điểm bên phải co về ngành nếu có. Đây là thống kê trong mẫu.';

export function SymbolFits({detail,onOpen}:{detail:DetailReport;onOpen:(s:string)=>void}){
  const [key,setKey]=useState(''),[query,setQuery]=useState(''),[all,setAll]=useState(false);
  const q=query.trim().toUpperCase();
  const rows=detail.fits.filter(f=>(!key||f.key===key)&&(!q||f.symbol.includes(q))&&(all||provenFit(f)));
  return <>
    <p><label>Chiến thuật <select value={key} onChange={e=>setKey(e.target.value)}><option value="">Tất cả họ và rule</option>
      {FAMILIES.map(f=><optgroup key={f.key} label={f.name}><option value={f.key}>Cả họ</option>{f.ids.map(id=><option key={id} value={id}>{ruleName(id)}</option>)}</optgroup>)}</select></label>{' '}
      <input aria-label="Tìm mã" placeholder="Tìm mã" value={query} onChange={e=>setQuery(e.target.value)}/>{' '}
      <label><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Mở rộng cả mã chưa có lãi hoặc chiến thuật chưa ổn định</label></p>
    {rows.length?<ul className="hz-picks hz-fits">{rows.slice(0,40).map(f=><li key={f.symbol+f.key}>
      <button onClick={()=>onOpen(f.symbol)}>{f.symbol}</button><span>{ruleName(f.key)}<br/><FitEvidence fit={f}/></span><b>{r(f.score)}</b></li>)}</ul>
      :<p>Chưa có mã khớp bộ lọc.</p>}
    <p><small>{rows.length} kết quả, hiện tối đa 40. {fitNote}</small></p>
  </>;
}
