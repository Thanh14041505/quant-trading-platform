import {useEffect,useState} from 'react';
import {price,type Settings,type Feed} from '../model';
import {holdingWarnings,holdingContext} from './holding-warnings';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix} from '../quant/dates';
import {displayHistory} from '../institutional/display';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import {holdingVerdict,sortVerdicts,type Holding} from './holding-verdict';

/** Bảng "việc cần làm" cho toàn bộ vị thế, đặt trên các mục chi tiết. */
export function HoldingsToday({held,storage,feeds,settings,participants,context}:{context?:(symbol:string)=>Parameters<typeof holdingContext>;participants?:readonly ParticipantHistoryRow[];held:Holding[];storage:string;feeds:Record<string,Feed>;settings:Settings}){
 // PositionGuide phát sự kiện khi lưu mốc; vẽ lại để đọc SL/TP mới.
 const [,redraw]=useState(0);
 useEffect(()=>{const f=()=>redraw(n=>n+1);window.addEventListener('holding-saved',f);return()=>window.removeEventListener('holding-saved',f);},[]);
 if(!held.length)return null;
 const read=(p:Holding):Record<string,string>=>{try{return JSON.parse(localStorage.getItem([storage,p.symbol,p.opened,'manage1'].join('/'))??'{}')??{};}catch{return {};}};
 const rows=sortVerdicts(held.map(p=>holdingVerdict(p,read(p),feeds[p.symbol],settings)));
 const closed=(s:string)=>{const f=feeds[s];return f?closedDaily(f.candles,f.fetchedAt):[];};
 const index=closed('VNINDEX'),calendar=index.map(c=>vnDateFromUnix(c.time));
 const flows=participants&&calendar.length?displayHistory({calendar,rows:participants,symbols:rows.map(r=>r.symbol),asOf:calendar.at(-1)!}).bySymbol:undefined;
 const warn=(s:string)=>{const w=flows?.[s]?.windows[5];return [...holdingWarnings(closed(s),index,w&&{foreign:w.foreign.net,prop:w.proprietary.net}),...holdingContext(...(context?.(s)??[undefined,undefined]))].join(' · ');};
 return <div style={{overflowX:'auto'}}><h4>Vị thế đang giữ: việc cần làm</h4>
  <table><thead><tr><th>Mã</th><th>Hành động</th><th>Giá đóng</th><th>Lãi/lỗ gộp</th><th>Lý do</th><th>Cần rà thêm</th></tr></thead>
   <tbody>{rows.map(r=><tr key={r.symbol}><td>{r.symbol}</td><td><strong>{r.action}</strong></td><td>{r.close==null?'—':price(r.close)}</td>
    <td>{r.pnlPct==null?'—':r.pnlPct.toFixed(1)+'%'}</td><td>{r.detail}</td><td>{warn(r.symbol)||'—'}</td></tr>)}</tbody></table></div>;
}
