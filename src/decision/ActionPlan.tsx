import {participantCalendar} from '../institutional/participant-history';
import {useMemo} from 'react';
import type {Analysis,Feed} from '../model';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import type {DecisionRecord} from './record';
import {evidence,longLabels as L,tplusPlans,type InvestmentBook,type TplusPlan} from './action-plan';
import {Compact,Tag} from './Compact';
import {LongEvidence,vnd as price,band} from './InvestmentRead';
import {dailyAtr} from '../risk-levels';

const T={BUY:'Mua được',PRICE:'Chờ về giá',TRIGGER:'Chờ tín hiệu',BLOCKED:'Chỉ theo dõi'};

function Risk({p,analysis}:{p:TplusPlan;analysis?:Analysis}){
  const atr=analysis?dailyAtr(analysis.feed.candles):null;
  const gap=p.price-p.stop;
  const note=gap<=0?'Đã chạm SL':atr&&gap<atr?'SL dưới 1 ATR':p.distanceSL<2?'SL dưới 2%':null;
  return <>{price(p.stop)}<small>{gap>0?p.distanceSL.toFixed(1)+'% từ giá phiên':'Kiểm tra lại kế hoạch'}</small>
    {note&&<Tag tone="red">{note}</Tag>}</>;
}

export default function ActionPlan({records,book,analyses,participants,asOf,onOpen,benchmark}:{
  benchmark?:Feed;records:DecisionRecord[];book?:InvestmentBook;analyses:Analysis[];
  participants:readonly ParticipantHistoryRow[];asOf:string;onOpen:(symbol:string)=>void;
}){
  const bySymbol=useMemo(()=>new Map(analyses.filter(a=>a.feed.sessionDate===asOf).map(a=>[a.row.symbol,a])),[analyses,asOf]);
  const short=useMemo(()=>book?.short??tplusPlans(records),[records,book]);
  const long=book?.long??[];
  const frozen=short.filter(p=>p.frozen).length;
  const days=useMemo(()=>participantCalendar(benchmark).filter(d=>d<=asOf).slice(-5),[benchmark,asOf]);
  const marks=(symbol:string)=><details><summary>Xu hướng và dòng tiền</summary>{evidence(bySymbol.get(symbol),participants,symbol,asOf,days).map(e=><Tag key={e.label} tone={e.tone}>{e.label} · {e.text}</Tag>)}</details>;
  const open=(symbol:string)=><button className="ov-link" onClick={()=>onOpen(symbol)}>{symbol}</button>;
  return <section aria-label="Kế hoạch hành động">
    <h3 id="plan-short">Kế hoạch T+ <Tag>{asOf}</Tag></h3>
    {!!frozen&&<p className="warning">VNINDEX giảm mạnh · tạm dừng mua mới với {frozen}/{short.length} kế hoạch có nhãn “Chặn thị trường”.</p>}
    <p>Chỉ “Mua được” đã qua bộ lọc cuối. SL cách giá dưới 2% hoặc dưới biên dao động bình quân 14 phiên (ATR) được đánh dấu. Trong T+2,5 có thể chưa bán được khi thủng SL.</p>
    {!short.length?<p>Phiên này không mã nào có kế hoạch giá hợp lệ.</p>:<Compact name="kế hoạch T+" identify={p=>p.symbol+' '+T[p.tier]}
      groups={(Object.keys(T) as (keyof typeof T)[]).map(k=>({label:T[k],tone:k==='BUY'?'mint':k==='BLOCKED'?'gold':'sky',items:short.filter(p=>p.tier===k)}))}>
      {page=><table><thead><tr><th>Mã</th><th>Vùng mua</th><th>Giá / cách vùng</th><th>SL</th><th>TP1</th><th>R:R ròng</th><th className="ql-text">Còn chờ gì</th></tr></thead>
        <tbody>{page.map(p=><tr key={p.symbol}><td>{open(p.symbol)}<small>{T[p.tier]}</small>{p.frozen&&<Tag tone="gold">Chặn thị trường</Tag>}</td><td>{price(p.zone.low)} – {price(p.zone.high)}</td>
          <td>{price(p.price)}<small>{p.gap===0?'trong vùng':(p.gap>0?'trên ':'dưới ')+Math.abs(p.gap).toFixed(1)+'%'}</small></td>
          <td><Risk p={p} analysis={bySymbol.get(p.symbol)}/></td><td>{price(p.target)}</td><td>{p.rr.toFixed(2)}</td>
          <td className="ql-text"><details><summary>{p.obstacles[0]??(p.frozen?'Chờ thị trường phục hồi':p.next)}
            {p.obstacles.length>1?' · +'+(p.obstacles.length-1):''}</summary>{p.next}</details>{marks(p.symbol)}</td></tr>)}</tbody></table>}
    </Compact>}
    <h3 id="plan-long">Tích sản / nắm giữ dài hạn</h3>
    <p>Xét chất lượng ngành, định giá, cổ tức và hỗ trợ tuần/tháng đã đóng. Chỉ cân nhắc khi đáy 20 phiên ổn định và giá ở 60% dưới của biên 252 phiên. Vùng quan sát chỉ trở thành vùng đủ biên khi qua kiểm tra cản, phí và R:R của Hold. Đây là danh sách nghiên cứu.</p>
    {!long.length?<p>Chưa có ứng viên. Kiểm tra độ phủ cơ bản và lý do từng mã trong hồ sơ.</p>:<Compact name="kế hoạch dài hạn" identify={p=>[p.symbol,L[p.tier],p.study.sector,...p.styles].join(' ')}
      groups={(Object.keys(L) as (keyof typeof L)[]).map(k=>({label:L[k],tone:k==='GOM'?'mint':k==='CHO_GIA'?'sky':'gold',items:long.filter(p=>p.tier===k)}))}>
      {page=><table><thead><tr><th>Mã / giá</th><th className="ql-text">Căn cứ theo ngành</th><th>Quan sát</th><th>Đủ biên sau phí</th><th>Cổ tức 12T</th><th className="ql-text">Điều kiện tiếp theo</th></tr></thead>
        <tbody>{page.map(p=><tr key={p.symbol}><td>{open(p.symbol)}<small>{price(p.price)} đ</small></td>
          <td className="ql-text">{p.styles.join(' + ')||'Rà soát'} · {p.study.sector}<LongEvidence plan={p}/></td>
          <td>{band(p.reference)}<small>{p.zoneFrom.split(' · ')[0]}</small></td>
          <td>{band(p.zone)}<small>{p.stop?'Xem lại '+price(p.stop):''}</small></td>
          <td>{p.yieldPct==null?'—':p.yieldPct.toFixed(1)+'%'}</td>
          <td className="ql-text"><Tag tone={p.tier==='GOM'?'mint':'gold'}>{L[p.tier]}</Tag> {p.reason}{marks(p.symbol)}</td></tr>)}</tbody></table>}
    </Compact>}
  </section>;
}
