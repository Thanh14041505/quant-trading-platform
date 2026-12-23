import {useMemo} from 'react';
import {price,type Analysis,type Feed,type Settings} from '../model';
import type {buildFocusReport} from '../focus';
import {ledger} from '../research/portfolio.mjs';
import {HoldingsToday} from '../research/HoldingsToday';
import {dailyConclusion,type BuyRow} from './daily-conclusion';

type Props={analyses:Analysis[];focus:ReturnType<typeof buildFocusReport>;feeds:Record<string,Feed>;settings:Settings;demo:boolean;asOf:string;onOpen:(symbol:string)=>void};

function List({title,rows,empty,onOpen}:{title:string;rows:BuyRow[];empty:string;onOpen:(s:string)=>void}){
 return <><h4>{title}</h4>{!rows.length?<p>{empty}</p>:<div style={{overflowX:'auto'}}><table>
  <thead><tr><th>Mã</th><th>Trạng thái</th><th>Vùng mua</th><th>SL</th><th>TP1</th><th>Lý do</th></tr></thead>
  <tbody>{rows.map(r=><tr key={r.symbol}><td><button type="button" className="ov-link" onClick={()=>onOpen(r.symbol)}>{r.symbol}</button></td>
   <td><strong>{r.status}</strong></td><td>{r.zone?price(r.zone[0])+' – '+price(r.zone[1]):'—'}</td>
   <td>{r.stop?price(r.stop):'—'}</td><td>{r.target?price(r.target):'—'}</td><td>{r.why}</td></tr>)}</tbody></table></div>}</>;
}

/** Một chỗ đọc cuối ngày: thị trường → việc với mã đang giữ → mua / chờ mua. */
export default function DailyConclusion({analyses,focus,feeds,settings,demo,asOf,onOpen}:Props){
 const storage='tplus-ledger-v1-'+(demo?'demo':'live'); // cùng khoá với Sổ giao dịch
 const held=useMemo(()=>{
  let text='';try{text=localStorage.getItem(storage)??'';}catch{/* trình duyệt chặn lưu trữ: coi như chưa có sổ */}
  const book=ledger(text,asOf) as {error?:string;stocks?:{symbol:string;qty:number;opened:string;sold:number;basis:number}[]};
  return {error:book.error,rows:(book.stocks??[]).filter(p=>p.qty>0)
   .map(p=>({...p,verified:demo||feeds[p.symbol]?.priceBasis==='ADJUSTED_OHLC'}))};
 },[storage,asOf,demo,feeds]);
 const c=useMemo(()=>dailyConclusion(analyses,focus.reads,focus.minValue),[analyses,focus]);
 if(!analyses.length)return null;
 return <details className="panel" open><summary>Kết luận cuối ngày</summary>
  <p><strong>Thị trường:</strong> {focus.marketText}</p>
  {held.error?<p className="warning">Sổ giao dịch lỗi: {held.error}</p>:
   held.rows.length?<HoldingsToday held={held.rows} storage={storage} feeds={feeds} settings={settings}/>:
   <p>Chưa có vị thế trong Sổ giao dịch.</p>}
  <List title="Có thể mua" rows={c.buy} empty="Không mã nào đủ điều kiện hôm nay." onOpen={onOpen}/>
  <List title="Canh phiên sau" rows={c.pending} empty="Không có kế hoạch nào đang chờ." onOpen={onOpen}/>
  {c.held.length>0&&<List title="Engine cho mua nhưng Focus chưa duyệt" rows={c.held} empty="" onOpen={onOpen}/>}
 </details>;
}
