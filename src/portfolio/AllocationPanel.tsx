import {modelLimits} from './desktop-risk';
import {auditSlots} from './slot-audit';
import {sizingConfirmed,sizingKey} from './sizing-confirmation';
import {reviewLot} from './lot-review';
import {useState,useEffect} from 'react';
import {allocateDecisionRun,type AccountSnapshot} from './allocation';
import type {DecisionRun} from '../decision/record';
import {fmt,type Feed,type Settings} from '../model';
export function AllocationPanel({run,feeds,settings}:{run?:DecisionRun;feeds:Record<string,Feed>;settings:Settings}){
 const [researchSlots83,toggle]=useState(false);
 const [scenario,compare]=useState<ReturnType<typeof allocateDecisionRun>|null>(null);
 const [audit,setAudit]=useState<ReturnType<typeof auditSlots>|null>(null);
 const [input,setInput]=useState(''),[error,setError]=useState(''),[result,setResult]=useState<ReturnType<typeof allocateDecisionRun>|null>(null);
 const [confirmed,setConfirmed]=useState(()=>sizingConfirmed(settings));
 useEffect(()=>{
  const refresh=()=>{setConfirmed(sizingConfirmed(settings));setResult(null);};
  const storage=(e:StorageEvent)=>{if(!e.key||e.key===sizingKey)refresh();};
  refresh();window.addEventListener(sizingKey,refresh);window.addEventListener('storage',storage);
  return ()=>{window.removeEventListener(sizingKey,refresh);window.removeEventListener('storage',storage);};
 },[settings.capital,settings.risk]);
 const revision=confirmed&&result?.parentRevision===run?.id?result:null;
 const calculate=()=>{try{if(!sizingConfirmed(settings))throw Error('Cần xác nhận vốn và rủi ro trong Cài đặt.');if(!run)throw Error('Chưa có quyết định cuối.');const account=JSON.parse(input) as AccountSnapshot;
  const output=allocateDecisionRun(run,account,feeds,settings);
  compare(researchSlots83?allocateDecisionRun(run,account,feeds,settings,true):null);
  setAudit(researchSlots83?auditSlots([
   ...output.holds.map(l=>({symbol:l.symbol,sector:l.sector,risk:l.loss})),...account.reservations],
   output.rows.filter(r=>r.allocatedShares>0).map(r=>({symbol:r.symbol,sector:account.sectors[r.symbol],risk:r.riskReserved})),
   output.nav*account.symbolRiskPct/100):null);
  setResult(output);setError('');}catch(e){setResult(null);setError(String(e));}};
 const setTemplate=()=>{setInput(JSON.stringify({asOf:run?.snapshot.asOf??'',settledCash:null,pendingCash:[],reservations:[],lots:[],...modelLimits,peakNav:null,symbolRiskPct:null,boards:{},sectors:{}},null,2));setResult(null);};
 return <section className="panel desk-panel"><h3>Cấp vốn theo tài khoản xác nhận · mô phỏng</h3>
 <p>Không lấy vốn mặc định của Scanner làm tiền thật. Nhập số dư đã thanh toán (bao gồm tiền giữ chỗ), tiền chờ về, lô đang giữ, lệnh chờ, hạn mức %, sàn và ngành xác nhận. Không cấp tiền cho Hold/Income cùng mã. Vị trí lô và room chỉ được đọc từ tài khoản nhập.</p>
 <p>Mẫu mô phỏng · tối đa 200 triệu đồng, 15% NAV mỗi mã, 25% mỗi ngành, tổng rủi ro 3% NAV. Nhập đỉnh NAV đã điều chỉnh nạp/rút vào peakNav để cảnh báo từ 7%. Khoảng trống giá và khóa sàn có thể làm lỗ vượt dự tính.</p>
 <button className="button subtle" onClick={setTemplate}>Tạo mẫu nhập trống</button>
 <label>Ảnh tài khoản JSON <textarea rows={9} style={{width:'100%'}} value={input} onChange={e=>{setInput(e.target.value);setResult(null);}}/></label>
 <details><summary>Trường của lô và khoản chờ</summary><p>lots: id, symbol, sector, shares, entry, mark, originalStop, stop, boughtOn (YYYY-MM-DD), confirmedSellable. reservations: id, symbol, sector, notional (chưa phí), cash (gồm phí), risk. pendingCash: id, amount, availableOn (ngày phiên hoặc null). boards và sectors: map mã → sàn HOSE/HNX/UPCOM & ngành. Giá và tiền đều VNĐ.</p></details>
 <p>{confirmed?'Đã xác nhận thông số. Quy mô vẫn là mô phỏng.':'Chưa có quy mô cá nhân. Xác nhận vốn và rủi ro trong Cài đặt.'}</p>
 <label><input type="checkbox" checked={researchSlots83} onChange={e=>{toggle(e.target.checked);setAudit(null);}}/> So sánh hạn mức 8 mã, 3 mã mỗi ngành ở lần tính tới</label>
 {revision&&<p>Trần vốn {fmt(revision.ceiling,0)} đ · Rủi ro dự kiến {fmt(revision.risk,0)} đ · {revision.drawdown?(revision.drawdown.alert?'CẢNH BÁO · ':'')+'Giảm '+revision.drawdown.pct.toFixed(2)+'% từ đỉnh NAV':'Chưa có đỉnh NAV để đo sụt giảm'}</p>}
 {revision&&audit&&scenario&&<details open><summary>Kịch bản 8/3 · tính lại theo thứ tự cấp vốn</summary>{scenario.rows.filter(r=>r.finalStatus==='READY'||r.finalStatus==='PROBE').map(r=><p key={r.symbol}>{r.symbol} · {r.allocatedShares} CP · {r.reason}</p>)}</details>}
 {revision&&audit&&<details open><summary>Đối chứng độc lập · {audit.count}/8 mã · không thay bảng gốc</summary>
 {audit.over&&<p>Đang vượt giới hạn. Không tự bán.</p>}
 {audit.decisions.map(x=><p key={x.symbol}>{x.symbol} · {x.issue??'Trong hạn mức'}</p>)}
 {[...audit.risk].map(([symbol,risk])=><p key={symbol}>Rủi ro {symbol} · {fmt(risk,0)}đ</p>)}</details>}
 <button className="button primary" disabled={!confirmed||!run||run.snapshot.mode!=='live'||!input.trim()} onClick={calculate}>Tính room vốn</button><p role="status">{error}</p>
 {revision&&<><p>Revision {revision.parentRevision} · NAV {fmt(revision.nav,0)}đ · Tiền chờ {fmt(revision.pendingCash,0)}đ · Còn khả dụng {fmt(revision.availableCash,0)}đ · Gross {fmt(revision.gross,0)}đ.</p>
 <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Vị thế / bán được</th><th>Giá vốn / SL</th><th>Ngày bán theo D1</th><th>Đọc vị thế</th></tr></thead><tbody>{revision.holds.map(l=>{
  const f=feeds[l.symbol];
  const view=reviewLot(l,revision.asOf,!f||f.sessionDate!==revision.asOf||!((f.candles.at(-1)?.volume??0)>0));
  return <tr key={l.id}><td>{l.symbol}<small>{l.id}</small></td><td>{l.shares} / {view.qty??'Chưa xác minh'}</td><td>{l.entry} / {l.originalStop} → {l.stop}</td><td>{l.earliestSellOn??'Chưa có lịch'}</td><td>{view.intent==='STOP'&&<strong>Giá đánh dấu chạm SL. </strong>}{view.qty?'Đủ điều kiện theo lịch D1, cần kiểm tra sàn và khả năng khớp.':'Chưa xác nhận quyền bán.'}
  {l.review&&<details><summary>Tham khảo T+</summary>{l.review.reason}</details>}</td></tr>})}</tbody></table></div>
 <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Ticket / cấp vốn (cp)</th><th>Giữ chỗ</th><th>Lý do</th></tr></thead><tbody>{revision.rows.filter(r=>r.finalStatus==='READY'||r.finalStatus==='PROBE').map(r=><tr key={r.decisionId}><td>{r.symbol}</td><td>{r.requestedShares} / {r.allocatedShares}</td><td>{fmt(r.cashReserved,0)}đ</td><td>{r.reason}</td></tr>)}</tbody></table></div>
 <p>{revision.warning}</p></>}
 </section>;
}
