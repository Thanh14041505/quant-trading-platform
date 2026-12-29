import {useMemo} from 'react';
import type {Analysis} from '../model';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import type {DecisionRecord} from './record';
import type {HorizonRecord} from './horizons';
import {evidence,longPlans,tplusPlans} from './action-plan';
import {Compact,Tag} from './Compact';

const price=(v:number|null|undefined)=>v==null?'—':Math.round(v).toLocaleString('vi-VN');
const T={BUY:'Mua được',PRICE:'Chờ về giá',TRIGGER:'Chờ tín hiệu',BLOCKED:'Chỉ theo dõi'};
const L={GOM:'Trong vùng gom',CHO_GIA:'Chờ về vùng',YEU:'Dưới MA20 tuần, theo dõi'};

export default function ActionPlan({records,longRecords,analyses,participants,asOf,onOpen}:{
  records:DecisionRecord[];longRecords:readonly HorizonRecord[];analyses:Analysis[];
  participants:readonly ParticipantHistoryRow[];asOf:string;onOpen:(symbol:string)=>void;
}){
  const bySymbol=useMemo(()=>new Map(analyses.map(a=>[a.row.symbol,a])),[analyses]);
  const short=useMemo(()=>tplusPlans(records),[records]);
  const long=useMemo(()=>longPlans(longRecords,bySymbol,asOf),[longRecords,bySymbol,asOf]);
  const marks=(symbol:string)=>evidence(bySymbol.get(symbol),participants,symbol,asOf).map(e=><Tag key={e.label} tone={e.tone}>{e.label}: {e.text}</Tag>);
  const open=(symbol:string)=><button className="ov-link" onClick={()=>onOpen(symbol)}>{symbol}</button>;
  return <section aria-label="Kế hoạch hành động">
    <h3>Kế hoạch T+ <Tag>{asOf}</Tag></h3>
    <p>Chỉ nhóm “Mua được” là engine cho phép mua. Các nhóm còn lại để đặt cảnh báo, không mua đuổi. Mua rồi phải chờ T+2,5 mới bán được, nên tính trước mức chịu lỗ nếu giá thủng SL.</p>
    {!short.length?<p>Phiên này không mã nào có kế hoạch giá hợp lệ.</p>:<Compact name="kế hoạch T+" identify={p=>p.symbol+' '+T[p.tier]}
      groups={(Object.keys(T) as (keyof typeof T)[]).map(k=>({label:T[k],tone:k==='BUY'?'mint' as const:k==='BLOCKED'?'gold' as const:'sky' as const,items:short.filter(p=>p.tier===k)}))}>
      {page=><table><thead><tr><th>Mã</th><th>Vùng mua</th><th>Giá / cách vùng</th><th>SL</th><th>TP1</th><th>R:R ròng</th><th className="ql-text">Còn chờ gì</th><th className="ql-text">Bối cảnh</th></tr></thead>
        <tbody>{page.map(p=><tr key={p.symbol}><td>{open(p.symbol)}<br/><small>{T[p.tier]}</small></td><td>{price(p.zone.low)} – {price(p.zone.high)}</td>
          <td>{price(p.price)}<br/><small>{p.gap===0?'trong vùng':(p.gap>0?'trên ':'dưới ')+Math.abs(p.gap).toFixed(1)+'%'}</small></td>
          <td>{price(p.stop)}</td><td>{price(p.target)}</td><td>{p.rr.toFixed(2)}</td><td className="ql-text">{p.next}</td><td className="ql-text">{marks(p.symbol)}</td></tr>)}</tbody></table>}
    </Compact>}
    <h3>Tích sản / nắm giữ dài hạn</h3>
    <p>Chỉ gồm mã qua lọc chất lượng, có cổ tức đều hoặc định giá hợp lý. Để nghiên cứu và chia phần gom, không phải vé mua và không đổi nhóm Hold.</p>
    {!long.length?<p>Chưa có ứng viên: cần cơ bản và cổ tức đã đồng bộ đúng phiên.</p>:<Compact name="kế hoạch dài hạn" identify={p=>p.symbol+' '+L[p.tier]}
      groups={(Object.keys(L) as (keyof typeof L)[]).map(k=>({label:L[k],tone:k==='GOM'?'mint' as const:k==='YEU'?'gold' as const:'sky' as const,items:long.filter(p=>p.tier===k)}))}>
      {page=><table><thead><tr><th>Mã</th><th>Kiểu</th><th>Giá</th><th>Vùng gom</th><th>Yield quá khứ</th><th>Định giá / tham chiếu</th><th className="ql-text">Bối cảnh</th></tr></thead>
        <tbody>{page.map(p=><tr key={p.symbol}><td>{open(p.symbol)}<br/><small>{L[p.tier]}</small></td><td>{p.styles.join(' + ')}</td><td>{price(p.price)}</td>
          <td>{p.zone?p.zone.map(price).join(' – '):'—'}<br/><small>{p.zoneFrom}</small></td><td>{p.yieldPct==null?'—':p.yieldPct.toFixed(1)+'%'}</td>
          <td>{p.ratio==null?'—':p.ratio.toFixed(2)}</td><td className="ql-text">{marks(p.symbol)}</td></tr>)}</tbody></table>}
    </Compact>}
  </section>;
}
