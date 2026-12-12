import {useMemo,useState} from 'react';
import {actorCoverage,PARTICIPANT_GROUPS} from '../institutional/ParticipantSummary';
import {participantHistory,type ParticipantHistoryRow} from '../institutional/participant-history';
import type {Feed} from '../model';
import {classifyFlow,flowStates,sectorRotation} from './intelligence';
import type {DeskRow} from './FlowDesk';
const fmt=(x:number|null|undefined)=>x==null?'—':x.toFixed(2);
export function IntelligencePanel({all,rows,feeds,days,actors,onPick,onSector,demo}:{
 all:DeskRow[];rows:DeskRow[];feeds:Record<string,Feed>;days:readonly string[];actors?:ParticipantHistoryRow[]|readonly ParticipantHistoryRow[];
 onPick:(s:string)=>void;onSector:(s:string)=>void;demo:boolean;
}){
 const [period,setPeriod]=useState<5|10>(5),[filter,setFilter]=useState('all'),[limit,more]=useState(15);
 const day=days.at(-1);
 const rotation=useMemo(()=>sectorRotation(demo?{}:feeds,all.map(x=>({...x,industry:x.continuity.industry})),days,period),
  [all,feeds,days,period,demo]);
 const reported=useMemo(()=>!demo&&actors?.length&&day?
   participantHistory({rows:[...actors],symbols:all.map(x=>x.symbol),calendar:[...days],asOf:day}).bySymbol:undefined,
   [all,actors,days,day,demo]);
 const reads=rows.map(x=>{
  const h=x.continuity.horizons[5],info=reported?.[x.symbol]?.windows[5];
  const read={symbol:x.symbol,price5:h.market?.read.stockReturnPct??null,rs5:h.market?.read.excessPp??null,
   sector5:h.industry?.read.excessPp??null,actors:info,flow:x.flow,matched:x.matched};
  return {...read,...classifyFlow(read)};
 }).filter(x=>filter==='all'||x.state===filter||filter==='conflict'&&x.actorConflict);
 return <section className="panel mfd-overview flow-intelligence">
  <header><div><h2>Luân chuyển dòng tiền và độ lan tỏa</h2>
  <p>So hai kỳ {period} phiên liền nhau · {rotation.covered}/{rotation.total} mã đủ GTGD khớp lệnh · rổ gốc trước bộ lọc</p></div>
  <div className="mfd-filters"><label>Độ dài mỗi kỳ<select value={period} onChange={e=>setPeriod(+e.target.value as 5|10)}>
   <option value={5}>5 phiên</option><option value={10}>10 phiên</option></select></label></div></header>
  {rotation.groups.length?<div className="table-scroll"><table><thead><tr>
   {['Ngành','Mã đủ','Biến động','Thị phần %','Δ đpt','Bỏ đỉnh Δ','Mã tăng','Cầu mới / bền','Dẫn đầu (% ngành)','HHI','GTGD tỷ'].map(t=><th key={t}>{t}</th>)}
  </tr></thead><tbody>{rotation.groups.map(r=><tr key={r.id}>
   <td><button onClick={()=>onSector(r.id)}>{r.name}</button></td><td>{r.n}/{r.expected}</td><td>{r.label}</td>
   <td>{fmt(r.share)}</td><td>{fmt(r.delta)}</td><td title={r.peakDay}>{fmt(r.exPeak)}</td><td>{r.growing}/{r.n}</td>
   <td>{r.known?r.demand+'/'+r.known:'—'}</td><td>{r.leader?r.leader+' ('+fmt(r.leaderPct)+')':'—'}</td>
   <td>{fmt(r.hhi)}</td><td>{fmt(r.current/1e9)}</td>
  </tr>)}</tbody></table></div>:<p>{demo?'DEMO · Không giả lập dữ liệu giao dịch báo cáo.':'Cần phân ngành và ít nhất 3 mã có GTGD khớp lệnh đủ hai kỳ. Không thay GTGD thiếu bằng giá × khối lượng.'}</p>}
  <details><summary>Đối chiếu cầu, giá và giao dịch báo cáo · {rows.length} mã sau bộ lọc</summary>
   <div className="mfd-filters"><label>Đọc tín hiệu 5 phiên<select value={filter} onChange={e=>{setFilter(e.target.value);more(15);}}>
    <option value="all">Tất cả</option>{Object.entries(flowStates).map(([id,v])=><option key={id} value={id}>{v}</option>)}
    <option value="conflict">Trái chiều với cả hai khối</option></select></label></div>
   <p>Δ cầu so với 5 phiên trước. Cầu đồng thuận cần cầu mới hoặc bền, giá tăng, vượt rổ và ngành, thị phần tăng ít nhất 3 ngày so trung vị cũ và vẫn tăng khi bỏ đỉnh.</p>
   {reads.length?<div className="table-scroll"><table><thead><tr>{['Mã','Cách đọc','Δ cầu (đpt)','Giá %','So rổ / ngành (đpt)','Δ thị phần / bỏ đỉnh','Ngoại','Tự doanh','Đối chiếu'].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{reads.slice(0,limit).map(x=><tr key={x.symbol}><td><button onClick={()=>onPick(x.symbol)}>{x.symbol}</button></td><td>{flowStates[x.state]}</td>
     <td>{fmt(x.change)}</td><td>{fmt(x.price5)}</td><td>{fmt(x.rs5)} / {fmt(x.sector5)}</td>
     <td>{fmt(x.matched?.deltaPp)} / {fmt(x.matched?.exPeakDeltaPp)}</td>
     <td>{x.actors?actorCoverage(x.actors.foreign):'—'}</td><td>{x.actors?actorCoverage(x.actors.proprietary):'—'}</td>
     <td>{x.actorConflict?'Trái chiều · ':''}{PARTICIPANT_GROUPS[x.actors?.group??'UNKNOWN']}</td>
    </tr>)}</tbody></table></div>:<p>Không có mã trong nhóm đã chọn.</p>}
   {reads.length>limit&&<button className="button subtle" onClick={()=>more(limit+30)}>Xem thêm</button>}
  </details>
  <details><summary>Cách đọc thị phần</summary>
   <p>GTGD trực tiếp chia tổng cùng rổ cố định, gồm cả mã chưa phân ngành. Bỏ đỉnh loại ngày có thị phần ngành cao nhất ở cả tử và mẫu kỳ mới. HHI là tổng bình phương tỷ trọng từng mã trong ngành, càng gần 1 càng tập trung.</p>
   <p>Ngành tăng diện rộng khi thị phần tăng cả sau khi bỏ đỉnh và hơn nửa số mã tăng thị phần. Mẫu mỏng khi dưới 3 mã hoặc độ phủ dưới 70%. Cầu mới / bền dùng cửa sổ OHLCV 5/10/20 cố định. Giao dịch báo cáo thiếu phiên không được xem là ròng bằng 0. GTGD không xác định bên chủ động.</p>
  </details>
 </section>;
}
