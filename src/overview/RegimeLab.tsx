import type {Candle} from '../quant/types';
import type {Quote} from './market';
import {REGIMES,STRATEGIES,ENOUGH,COST,regimeReport,regimeAdvice} from './regime-lab';
import {marketStance} from './horizons';
import {saveRegime,useRegime} from './regime-store';
import './horizons.css';

const r=(v:number)=>`${v>0?'+':''}${v.toFixed(2)}R`;

export default function RegimeLab({index,quotes,breadth50,onOpen}:{breadth50:{above:number;covered:number};index:Candle[];quotes:Quote[];onOpen:(s:string)=>void}){
  const saved=useRegime();
  const report=saved?.quotes===quotes?saved.report:null;
  const now=report?.current;
  // Chỉ gợi ý chiến thuật đủ mẫu, dương cả toàn kỳ lẫn giai đoạn gần đây.
  const best=report?.matrix.map(row=>({row,s:row.cells.find(c=>c.regime===now)?.stat}))
    .filter(x=>x.s&&x.s.n>=ENOUGH&&x.s.avgR>0&&(x.s.recentR??-1)>0).sort((a,b)=>b.s!.avgR-a.s!.avgR)[0];
  return <section className="ov-card hz" aria-label="Chiến thuật theo trạng thái thị trường">
    <h2>Chiến thuật nào hợp thị trường hiện tại</h2>
    <p><button onClick={()=>saveRegime({quotes,report:regimeReport(index,quotes)})}>Chạy backtest theo trạng thái thị trường</button></p>
    {report&&(!now?<p>Cần hơn 205 phiên VNINDEX để gắn nhãn trạng thái.</p>:<>
      <p>Hiện tại: <b>{REGIMES[now]}</b>. {regimeAdvice(marketStance(index,breadth50).label,best?{name:STRATEGIES[best.row.strategy],avgR:best.s!.avgR}:null)} Đã xét {report.sessions} phiên.</p>
      <div className="hz-scroll"><table><thead><tr><th>Chiến thuật</th>{Object.entries(REGIMES).map(([k,v])=><th key={k}>{v}{k===now?' (nay)':''}</th>)}</tr></thead>
      <tbody>{report.matrix.map(row=><tr key={row.strategy}><td>{STRATEGIES[row.strategy]}</td>{row.cells.map(({regime,stat:s})=><td key={regime}>
        {!s?'—':<><b className={s.n<ENOUGH?'':s.avgR>0?'hz-up':'hz-down'}>{r(s.avgR)}</b><br/><small>{s.n} lệnh, thắng {s.win.toFixed(0)}%<br/>{s.n<ENOUGH?'ít mẫu':`gần đây ${s.recentR===null?'—':r(s.recentR)}`}</small></>}
      </td>)}</tr>)}</tbody></table></div>
      <h3>Mã hợp chiến thuật trong trạng thái này</h3>
      {report.fits.length?<ul className="hz-picks">{report.fits.slice(0,10).map(f=><li key={f.symbol+f.strategy}><button onClick={()=>onOpen(f.symbol)}>{f.symbol}</button><span>{STRATEGIES[f.strategy]}, {f.n} lệnh</span><b>{r(f.score)}</b></li>)}</ul>:<p>Chưa mã nào có từ 5 lệnh và kỳ vọng dương.</p>}
    </>)}
    <p><small>Đã trừ {COST}% chi phí. Quy tắc nghiên cứu, khác setup của Scanner. Chỉ gồm mã đang có trong rổ nên kết quả đẹp hơn thực tế. Danh sách mã xếp trên chính dữ liệu quá khứ, chưa kiểm định ngoài mẫu.</small></p>
  </section>;
}
