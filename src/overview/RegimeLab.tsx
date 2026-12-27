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
  const best=report?.qualified.slice().sort((a,b)=>b.avg!-a.avg!)[0];
  return <section className="ov-card hz" aria-label="Chiến thuật theo trạng thái thị trường">
    <h2>Chiến thuật nào hợp thị trường hiện tại</h2>
    <p><button onClick={()=>saveRegime({quotes,report:regimeReport(index,quotes)})}>Chạy backtest theo trạng thái thị trường</button></p>
    {report&&(!now?<p>Cần hơn 205 phiên VNINDEX để gắn nhãn trạng thái.</p>:<>
      <p>Hiện tại: <b>{REGIMES[now]}</b>. {regimeAdvice(marketStance(index,breadth50).label,best?{name:`${STRATEGIES[best.strategy]}, ngoài mẫu`,avgR:best.avg!}:null)} Đã xét {report.sessions} phiên.</p>
      <div className="hz-scroll"><table><thead><tr><th>Chiến thuật</th>{Object.entries(REGIMES).map(([k,v])=><th key={k}>{v}{k===now?' (nay)':''}</th>)}</tr></thead>
      <tbody>{report.matrix.map(row=><tr key={row.strategy}><td>{STRATEGIES[row.strategy]}</td>{row.cells.map(({regime,stat:s})=><td key={regime}>
        {!s?'—':<><b className={s.n<ENOUGH?'':s.avgR>0?'hz-up':'hz-down'}>{r(s.avgR)}</b><br/><small>{s.n} lệnh, thắng {s.win.toFixed(0)}%<br/>{s.n<ENOUGH?'Ít mẫu · ':''}Gần đây {s.recentR===null?'Thiếu':r(s.recentR)}<br/>Sụt vốn {s.drawdown.toFixed(1)}%<br/>KTC {s.interval?s.interval.map(r).join(' đến '):'thiếu mẫu'}</small></>}
      </td>)}</tr>)}</tbody></table></div>
      <h3>Kiểm định cuốn cửa sổ (walk-forward)</h3>
      <div className="hz-scroll"><table><thead><tr><th>Trạng thái</th><th>Đoạn có chọn</th>{Object.entries(STRATEGIES).map(([key,name])=><th key={key}>{name}</th>)}</tr></thead>
        <tbody>{report.validation.map(row=><tr key={row.regime}><th scope="row">{REGIMES[row.regime]}</th><td>{row.windows}</td>
          {row.byStrategy.map(s=><td key={s.strategy}>{s.avg===null?'Thiếu':<><b>{r(s.avg)}</b> · {s.n} lệnh<br/><small>KTC {s.interval?s.interval.map(r).join(' đến '):'thiếu mẫu'}</small></>}</td>)}</tr>)}</tbody>
      </table></div>
      <p><small>Mỗi đoạn 20 phiên chọn chiến thuật từ lệnh đã đóng trước đoạn đó. Chỉ gợi ý khi đủ mẫu, cận dưới khoảng tin cậy ngoài mẫu dương và 30% cuối có kỳ vọng dương. {report.pending} lệnh chưa có giá thoát, chưa tính vào thống kê.</small></p>
      <h3>Mã hợp chiến thuật trong trạng thái này</h3>
      {report.fits.length?<ul className="hz-picks">{report.fits.slice(0,10).map(f=><li key={f.symbol+f.strategy}><button onClick={()=>onOpen(f.symbol)}>{f.symbol}</button><span>{STRATEGIES[f.strategy]}, {f.n} lệnh</span><b>{r(f.score)}</b></li>)}</ul>:<p>Chưa có mã đủ mẫu thuộc chiến thuật đạt kiểm định.</p>}
    </>)}
    <p><small>Đã trừ {COST}% chi phí. Quy tắc nghiên cứu, khác setup của Scanner. Mẫu gồm các mã đang có trong rổ. Sụt vốn đo theo giá đóng cửa từng phiên, chia đều vốn theo mã và giữ tiền khi rảnh. Khoảng tin cậy xấp xỉ 95% theo nhóm phiên vào (cần ít nhất 10 phiên). Giả định biên HOSE khi thiếu lịch sàn, hoãn bán lúc sàn khóa hoặc không có giao dịch. Xếp hạng từng mã vẫn là thống kê mô tả.</small></p>
  </section>;
}
