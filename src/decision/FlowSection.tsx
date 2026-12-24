import {useMemo} from 'react';
import type {RecommendReport} from '../recommend/engine';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import {hotSectors,topBuyers,FLOW_SESSIONS} from './flow-conclusion';

const bil=(v:number|null)=>v==null?'—':(v/1e9).toFixed(1);

export function FlowSection({report,participants,asOf,marks,onOpen}:{report?:RecommendReport|null;participants:readonly ParticipantHistoryRow[];asOf:string;marks:ReadonlyMap<string,string[]>;onOpen:(s:string)=>void}){
 const sectors=hotSectors(report?.sectorFlow);
 const {buyers}=useMemo(()=>topBuyers(participants,asOf,marks),[participants,asOf,marks]);
 return <>
  <h3>Dòng tiền</h3>
  <p><strong>Ngành đang hút tiền:</strong> {sectors.length?sectors.map(s=>s.name+(s.leaders.length?' ('+s.leaders.slice(0,3).join(', ')+')':'')).join(' · '):'Chưa ghi nhận ngành nào, hoặc chưa đủ dữ liệu.'}</p>
  <h4>Khối ngoại và tự doanh mua ròng {FLOW_SESSIONS} phiên</h4>
  {!buyers.length?<p>Chưa đủ dữ liệu {FLOW_SESSIONS} phiên tới phiên đang xem. Mở "Bổ sung cơ bản, cổ tức và giao dịch" để tải.</p>:
   <div style={{overflowX:'auto'}}><table><thead><tr><th>Mã</th><th>Ngoại (tỷ)</th><th>Tự doanh (tỷ)</th><th>Đang nằm trong</th></tr></thead>
    <tbody>{buyers.map(b=><tr key={b.symbol}><td><button type="button" className="ov-link" onClick={()=>onOpen(b.symbol)}>{b.symbol}</button></td>
     <td>{bil(b.foreign)}</td><td>{bil(b.prop)}</td><td>{b.marks.join(', ')||'—'}</td></tr>)}</tbody></table></div>}
 </>;
}
