import {Tag,Meter} from './Compact';
import {useMemo,useState} from 'react';
import type {Analysis,Feed} from '../model';
import {marketUnlock,strongerThanMarket} from './market-unlock';

export function UnlockSection({analyses,feeds,minValue,onOpen}:{analyses:readonly Analysis[];feeds:Record<string,Feed>;minValue:number;onOpen:(s:string)=>void}){
 const [expanded,setExpanded]=useState(false);
 const u=useMemo(()=>marketUnlock(feeds.VNINDEX),[feeds]);
 const strong=useMemo(()=>u?strongerThanMarket(analyses,feeds,minValue,Infinity):[],[u,analyses,feeds,minValue]);
 if(!u)return null;
 const max=Math.max(1,...strong.flatMap(x=>[x.rs20,x.rs60,Math.abs(x.rs120??0)]));
 return <details className="ql-unlock" open><summary>Khi nào được mua lại · VNINDEX
   <progress value={u.score} max={100}/><Tag tone="gold">{u.score}/100 · cần {u.need} điểm</Tag></summary>
  <div className="ql-factors">{u.conditions.map(c=><div key={c.label}><Tag tone={c.met?'mint':'gold'}>{c.met?'✓ Đạt':'Thiếu · +'+c.points}</Tag> {c.label}<small>{c.detail}</small></div>)}</div>
  <p>{u.regime==='STRONG_BEAR'&&'40 điểm chỉ đưa thị trường về BEAR. '}Mốc MA thay đổi theo phiên. Đạt ngưỡng chưa tự cấp quyền mua.</p>
  <h4>Khoẻ hơn thị trường · RS so với VNINDEX <small>· {strong.length} mã</small></h4>
  {!strong.length?<p>Chưa mã nào vượt VNINDEX ở cả 20 và 60 phiên mà còn trên MA20, MA50.</p>:
   <div className="ql-table"><table><thead><tr><th>Mã</th><th>RS 20 (%)</th><th>RS 60 (%)</th><th>RS 120 (%)</th><th>Chênh 20 (điểm %)</th><th>Cách MA20</th><th>Độ giãn</th></tr></thead>
    <tbody>{strong.slice(0,expanded?undefined:15).map(x=><tr key={x.symbol}><td><button className="ov-link" onClick={()=>onOpen(x.symbol)}>{x.symbol}</button></td>
    {[x.rs20,x.rs60,x.rs120].map((v,i)=><td key={i}><Meter value={v} max={max}/></td>)}
    <td>{x.diff20.toFixed(1)}</td><td>{x.stretch.toFixed(1)}%</td><td>{x.atrs==null?'Thiếu ATR':<Tag tone={x.hot?'red':'sky'}>{x.hot?'Quá nóng · ':''}{x.atrs.toFixed(1)} ATR</Tag>}</td></tr>)}</tbody></table></div>}
  {strong.length>15&&<button className="leader-toggle" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Thu gọn còn 15 mã':'Xem cả '+strong.length+' mã'}</button>}
 </details>;
}
