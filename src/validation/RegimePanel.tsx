import {useMemo,useState} from 'react';
import {marketNames,regimeStats,regimeTable,ruleNames} from './regime';
import type {StudyReport} from './study';
import {partition,segments,segmentNames,type Segment,type Horizon} from './statistics';

const fmt=(v:number|null)=>v==null?'—':v.toFixed(2);
const markets=Object.keys(marketNames);
function Numbers({r}:{r:ReturnType<typeof regimeStats>}){
 return <><td>{r.n} / {r.total}{r.n>0&&r.thin?' *':''}</td><td>{r.symbols} / {r.dates}</td><td>{fmt(r.net)}</td>
  <td>{fmt(r.excess)}</td><td>{fmt(r.win)}</td><td>{fmt(r.median)}</td><td>{fmt(r.mae)} / {fmt(r.mfe)}</td>
  <td>{fmt(r.stress)}</td><td>{fmt(r.basketNet)} ({r.periods})</td><td>{r.purged} / {r.pending} / {r.missing}</td></>;
}
function Head({label}:{label:string}){
 return <thead><tr>{[label,'Đủ / tổng','Mã / ngày','Ròng %','So VNINDEX (đpt)','Thắng %','Trung vị %','MAE / MFE %','Phí ×2 %','Rổ rời % (kỳ)','Qua tập / chờ / thiếu'].map(t=><th key={t}>{t}</th>)}</tr></thead>;
}
export function RegimePanel({report,segment,horizon}:{report:StudyReport;segment:Segment;horizon:Horizon}){
 const [market,setMarket]=useState('ALL'),[id,setId]=useState('');
 const data=report.regimeSignals;
 const rows=useMemo(()=>regimeTable(data,segment,horizon,market),[data,segment,horizon,market]);
 const selected=rows.find(x=>x.id===id)??rows[0];
 const sample=useMemo(()=>data.filter(x=>selected&&x.ids.includes(selected.id)),[data,selected]);
 const days=report.scans.filter((_,i)=>partition(i*report.options.stride,report.dates.sessions)===segment);
 const count=(m:string)=>days.filter(d=>m==='ALL'||d.regime===m).length;
 return <details className="lab-extra">
  <summary>Chiến thuật theo Market Regime · {segmentNames[segment]} · {horizon} phiên</summary>
  <p>VNINDEX tại ngày phát tín hiệu. Dùng nến chốt, MA20/50/200, độ dốc và CMF theo bộ phân loại của Scanner. Một ngày có thể kích hoạt nhiều quy tắc D.</p>
  <div className="validation-fields"><label>Trạng thái khi phát tín hiệu<select value={market} onChange={e=>setMarket(e.target.value)}>
   {['ALL',...markets].map(m=><option key={m} value={m}>{marketNames[m]??'Tất cả'} · {count(m)} ngày</option>)}
  </select></label></div>
  <p>Chọn tên chiến thuật để so cùng quy tắc qua các tập và thị trường. Xếp theo số mẫu. Dấu * khi dưới 30 lượt, 3 mã hoặc 5 kỳ rời nhau. Rổ rời lấy trung bình các rổ đồng vốn không chồng kỳ, bỏ ngày thiếu kết quả.</p>
  {!selected?<p>Chưa có tín hiệu.</p>:<>
   <div className="table-scroll"><table><Head label="Nhóm / quy tắc"/><tbody>
    {rows.map(r=><tr key={r.id} className={selected.id===r.id?'picked':''}>
     <td><button aria-pressed={selected.id===r.id} onClick={()=>setId(r.id)}>{ruleNames[r.id]??r.id}</button></td>
     <Numbers r={r}/></tr>)}
   </tbody></table></div>
   <h3>{ruleNames[selected.id]} · {marketNames[market]??'Tất cả trạng thái'}</h3>
   <div className="table-scroll"><table><Head label="Cùng trạng thái"/><tbody>
    {segments.map(s=><tr key={s}><td>{segmentNames[s]}</td>
     <Numbers r={regimeStats(sample.filter(x=>x.segment===s&&(market==='ALL'||x.market===market)),horizon)}/></tr>)}
   </tbody></table></div>
   <div className="table-scroll"><table><Head label={segmentNames[segment]}/><tbody>
    {markets.map(m=><tr key={m}><td>{marketNames[m]}</td>
     <Numbers r={regimeStats(sample.filter(x=>x.segment===segment&&x.market===m),horizon)}/></tr>)}
   </tbody></table></div>
   <p>Kết quả sau kích hoạt, chưa xét khớp lệnh. Nhiều phép so sánh trên cùng mẫu có thể tạo chênh lệch ngẫu nhiên. Không tự đổi chiến thuật hoặc ngưỡng vào lệnh.</p>
  </>}
 </details>;
}
