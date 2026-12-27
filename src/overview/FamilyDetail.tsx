import {useState} from 'react';
import {FAMILIES} from './families';
import {REGIMES,ENOUGH,type Regime} from './regime-lab';
import type {DetailReport} from './rule-detail';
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

export function SymbolFits({detail,onOpen}:{detail:DetailReport;onOpen:(s:string)=>void}){
  const [key,setKey]=useState(''),[query,setQuery]=useState(''),[all,setAll]=useState(false);
  const q=query.trim().toUpperCase();
  const rows=detail.fits.filter(f=>(!key||f.key===key)&&(!q||f.symbol.includes(q))&&(all||f.solid));
  return <>
    <p><label>Chiến thuật <select value={key} onChange={e=>setKey(e.target.value)}><option value="">Tất cả họ và rule</option>
      {FAMILIES.map(f=><optgroup key={f.key} label={f.name}><option value={f.key}>Cả họ</option>{f.ids.map(id=><option key={id} value={id}>{ruleName(id)}</option>)}</optgroup>)}</select></label>{' '}
      <input aria-label="Tìm mã" placeholder="Tìm mã" value={query} onChange={e=>setQuery(e.target.value)}/>{' '}
      <label><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Hiện cả chiến thuật chưa ổn định</label></p>
    {rows.length?<ul className="hz-picks hz-fits">{rows.slice(0,40).map(f=><li key={f.symbol+f.key}>
      <button onClick={()=>onOpen(f.symbol)}>{f.symbol}</button><span>{ruleName(f.key)}<br/><small>{f.n} lệnh, thắng {f.win.toFixed(0)}%, của riêng mã {r(f.avgR)}{f.solid?'':' · chưa ổn định'}</small></span><b>{r(f.score)}</b></li>)}</ul>
      :<p>Không có mã đủ 5 lệnh khớp bộ lọc. Đó cũng là một kết luận: chưa nên mua theo cách này.</p>}
    <p><small>{rows.length} kết quả, hiện tối đa 40. Số bên phải đã kéo về trung bình ngành. Vài lệnh mỗi mã là mẫu rất nhỏ, chỉ dùng để chọn mã xem tiếp.</small></p>
  </>;
}
