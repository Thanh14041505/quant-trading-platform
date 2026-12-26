import {usePage} from '../recommend/Browse';
import {useMemo,useState} from 'react';
import {holdEvidence} from '../recommend/fundamentals.mjs';
import {positionPlan} from './position-plan.mjs';
import './position-board.css';

const money=value=>value>0?Math.round(value).toLocaleString('vi-VN')+' đ':'—';
const ratio=value=>Number.isFinite(value)?(100*value).toFixed(1)+'%':'N/A';

function Position({frame,reason}){
  return <td>
    {frame?.zone?<><b className="position-price">{frame.zone.map(money).join(' – ')}</b>
      <small>Vô hiệu dưới {money(frame.stop)}</small></>:frame?.support?<b>MA20 {money(frame.support)}</b>:null}
    <small>{frame?.reason??reason}</small>
  </td>;
}

function PositionRow({symbol,feed,evidence,missing}){
  const plan=useMemo(()=>evidence?positionPlan(feed,evidence):null,[feed,evidence]);
  if(!plan)return <tr><th scope="row">{symbol}</th><td colSpan={3}>{missing||'Chưa đồng bộ cơ bản'}</td></tr>;
  return <tr>
    <th scope="row">{symbol}<small>{evidence.sectorName}</small><small>{evidence.day}</small></th>
    <td>
      <b>{evidence.metric==='pb'?'P/B':'P/E'} {evidence.multiple.toFixed(2)}× · {evidence.basis} {evidence.reference.toFixed(2)}×</b>
      <small>Trần tham chiếu {money(evidence.valueCeiling)} · ROE {ratio(evidence.roe)} · ROA {ratio(evidence.roa)}</small>
      <small className={evidence.quality?'position-price':'position-warning'}>{evidence.quality?
        evidence.cycle||'Đạt bộ lọc ngành':evidence.qualityFailures.join(' · ')}</small>
      <details><summary>Tiêu chí ngành</summary><small>{evidence.qualityText}</small></details>
    </td>
    <Position frame={plan.W} reason={plan.reason}/><Position frame={plan.M} reason={plan.reason}/>
  </tr>;
}

export function PositionBoard({symbols,feeds,financials,missing}){
  const [query,setQuery]=useState(''),[mode,setMode]=useState('all');
  const covered=symbols.filter(s=>financials[s]).length;
  const rows=symbols.filter(s=>(mode==='all'||Boolean(financials[s])===(mode==='ready'))&&s.includes(query.trim().toUpperCase()));
  const {items,pager}=usePage(rows,mode+query);
  if(!symbols.length)return null;

  return <section className="panel position-board">
    <h3>Vùng theo dõi trung và dài hạn</h3>
    <p>Hai khung xét riêng trên nến đã đóng. Vùng kiểm định từ MA20 đến +2%, giới hạn bởi định giá. Mốc vô hiệu có đệm theo ATR ngày. Đây là vùng quan sát, cần xác nhận dòng tiền trước khi vào vị thế.</p>
    {symbols.length>1&&<div className="qr-tools"><select aria-label="Lọc dữ liệu định giá" value={mode} onChange={e=>setMode(e.target.value)}>
      <option value="all">Tất cả · {symbols.length}</option><option value="ready">Có định giá · {covered}</option>
      <option value="missing">Thiếu hoặc lệch ngày · {symbols.length-covered}</option>
    </select><input aria-label="Tìm mã trong vùng theo dõi" placeholder="Tìm mã…" value={query}
      onChange={event=>{setQuery(event.target.value);}}/></div>}
    <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Định giá và chất lượng</th><th>Trung hạn · tuần</th><th>Dài hạn · tháng</th></tr></thead>
      <tbody>{items.map(s=><PositionRow key={s} symbol={s} feed={feeds[s]} evidence={financials[s]} missing={missing[s]}/>)}</tbody>
    </table></div>
    {!rows.length&&<p>Không tìm thấy mã trong danh sách.</p>}
    {pager}
  </section>;
}

export function SelectedPosition({symbol,companies,membership,feeds}){
  const {financials,missing}=useMemo(()=>{
    const missing={},day=feeds.VNINDEX?.sessionDate??feeds[symbol]?.sessionDate;
    if(!day)return {financials:{},missing:{[symbol]:'Tải giá OHLCV để đối chiếu với dữ liệu cơ bản.'}};
    const group=Object.fromEntries(Object.entries(companies).filter(([s])=>s===symbol||
      membership[s]?.id&&membership[s].id===membership[symbol]?.id));
    return {financials:holdEvidence(group,membership,feeds,day,missing),missing};
  },[symbol,companies,membership,feeds]);
  return <PositionBoard symbols={[symbol]} feeds={feeds} financials={financials} missing={missing}/>;
}
