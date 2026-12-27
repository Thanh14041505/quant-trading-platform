import {useState} from 'react';
import type {SmartId} from '../smart-filters';
import {type Family} from './families';
import {ruleName} from './FamilyDetail';
import {REGIMES, type Regime} from './regime-lab';
import type {DetailReport} from './rule-detail';

export type LaunchRule=(id:SmartId,symbol:string)=>void;
const format=(r:number|null)=>r==null?'Thiếu':r.toFixed(2)+'R';

export function FamilyExplorer({family,regime,detail,onOpen,onBacktest,close}:{
  family:Family;regime:Regime;detail:DetailReport;onOpen:(symbol:string)=>void;
  onBacktest?:LaunchRule;close:()=>void;
}){
  const stats=(key:string)=>detail.stats[key]?.[regime];
  const ids=[...family.ids].sort((a,b)=>(stats(b)?.n??0)-(stats(a)?.n??0));
  const [id,select]=useState(ids[0]);
  const samples=stats(id)?.samples??[];
  return <section className="family-explorer" aria-label="Bằng chứng theo họ">
    <button className="family-close" onClick={close}>Đóng chi tiết</button>
    <h3>{family.name} · {REGIMES[regime]}</h3>
    <p>Chọn rule để xem mẫu trong trạng thái này. Các rule có thể trùng lệnh.</p>
    <div className="hz-scroll"><table>
      <thead><tr><th>Rule ngày</th><th>Lệnh</th><th>Thắng</th><th>Toàn kỳ</th><th>30% cuối</th></tr></thead>
      <tbody>{ids.map(key=>{
        const s=stats(key);
        return <tr key={key}>
          <td><button aria-pressed={key===id} onClick={()=>select(key)}>{ruleName(key)}</button></td>
          {s?<><td>{s.n}</td><td>{s.win.toFixed(1)}%</td><td>{format(s.avgR)}</td>
            <td>{format(s.recentR)}</td></>:<td colSpan={4}>Chưa có lệnh đóng</td>}
        </tr>;
      })}</tbody>
    </table></div>
    <h3>{ruleName(id)}</h3>
    <p>Tối đa 5 mã nhiều lệnh nhất. R riêng mã trong mẫu. Backtest Lab dùng cấu hình thoát riêng.</p>
    {samples.length?<ul className="hz-picks hz-fits">{samples.map(s=><li key={s.symbol}>
      <button onClick={()=>onOpen(s.symbol)}>{s.symbol}</button>
      <span>{s.n} lệnh · {format(s.avgR)}</span>
      {onBacktest&&<button onClick={()=>onBacktest(id,s.symbol)}>Backtest {s.symbol} ↗</button>}
    </li>)}</ul>:<p>Chưa có mẫu cho rule này.</p>}
  </section>;
}
