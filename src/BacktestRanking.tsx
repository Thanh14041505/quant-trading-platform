import {useState} from 'react';
import {rankedComparisons,type RankKey} from './backtest-ranking';
import type {BacktestRun} from './backtest';
import {FAMILY_NAMES} from './research';
import {fmt} from './model';

const columns:[RankKey,string][]=[['trades','Lệnh'],['winRate','Win %'],['wilsonLow','Wilson thấp %'],
  ['netReturnPct','Return %'],['maxDrawdownPct','DD %'],['expectancy','Expectancy'],['sharpe','Sharpe']];
export function BacktestRanking({report,onPick}:{report:BacktestRun;onPick?:(family:BacktestRun["selected"]["config"]["family"])=>void}){
 const [key,setKey]=useState<RankKey>('netReturnPct'),[desc,setDesc]=useState(true);
 const rows=rankedComparisons(report.comparisons,key,desc);
 return <section className="panel bt-ranking"><h2>So sánh chiến thuật · xếp hạng theo train</h2>
  <p>Test từ {report.splitDate}, vốn riêng, chỉ báo cáo. Ưu tiên train đủ {report.selected.config.minTrades} lệnh và kỳ vọng dương.
    Bấm cột train để sắp xếp trong mỗi nhóm. DD âm càng gần 0 càng tốt.</p>
  <div className="table-scroll"><table><thead><tr><th>Rank</th><th>Chiến thuật</th><th>Cấu hình đã thử</th>
   {columns.map(([k,label])=><th key={k}><button className="button subtle" onClick={()=>{
     setDesc(k===key?!desc:true);setKey(k);
   }}>{label} train{key===k?(desc?' ↓':' ↑'):''}</button></th>)}
   {columns.map(([k,label])=><th key={k}>{label} test</th>)}</tr></thead>
   <tbody>{rows.map(r=><tr key={r.family}><td>{r.rank}</td><td>{onPick?<button className="ticker" onClick={()=>onPick(r.family)}>{FAMILY_NAMES[r.family]}</button>:FAMILY_NAMES[r.family]}
    <small>{r.qualified?'Đạt trên train':'Chưa đạt trên train'}{r.test.metrics.trades<report.selected.config.minTrades?' · test ít lệnh':''}</small>
   </td><td>{rows.length}</td>{[r.train,r.test].map((part,i)=>columns.map(([k])=>
    <td key={i+k}>{fmt(part.metrics[k],k==='trades'||k==='expectancy'?0:2)}</td>))}</tr>)}</tbody>
  </table></div></section>;
}
