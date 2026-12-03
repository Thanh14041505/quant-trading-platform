import {useEffect,useMemo,useRef,useState} from 'react';
import {vnDateFromUnix} from '../quant/dates';
import {readRecord} from '../hold/storage.mjs';
import {closedFeed,labels,realized,sectorsFor,turnBoard} from './flow-turns.mjs';
import {listTurns,onTurns} from './turn-journal.mjs';

const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('vi-VN',{maximumFractionDigits:d}):'—';
const signed=(v,d=2)=>Number.isFinite(v)?(v>0?'+':'')+fmt(v,d):'—';
const net=v=>Number.isFinite(v)?signed(v/1e9,3)+' tỷ':'Thiếu';
const desc={strong:'Mạnh',weak:'Yếu',neutral:'Trung tính',earlyUp:'Cải thiện',earlyDown:'Suy yếu'};
const series=(a,b)=>fmt(a)+' → '+fmt(b);
const makeFeed=(feed,day)=>({...feed,sessionDate:day,candles:closedFeed(feed).filter(b=>vnDateFromUnix(b.time)<=day)});
function Journal({feeds,items}){
 const [limit,setLimit]=useState(30),[group,choose]=useState('');
 const filtered=items.filter(r=>!group||r.event===group);
 return <details className="panel mm-panel"><summary>Nhật ký tín hiệu đã quét · {items.length} mã–phiên</summary>
 <p>Giữ nguyên bằng chứng ở lần ghi đầu của từng mã và phiên. Hậu kiểm dùng giá mở cửa phiên sau đến đóng cửa phiên thứ 5 hoặc 10, trước phí. Mức tăng và giảm trong 5 phiên tính từ cùng giá mở cửa. Chỉ tính khi tín hiệu được lưu trước giờ mở cửa và đủ giá các phiên kế tiếp.</p>
 <label>Loại tín hiệu đã lưu <select value={group} onChange={e=>{choose(e.target.value);setLimit(30);}}><option value="">Tất cả</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <div className="table-scroll"><table><thead><tr>{['Phiên / mã','Tín hiệu lúc ghi','Ghi nhận (giờ VN)','CMF20 · trước → sau','Ngoại / tự doanh lúc ghi','5 phiên','Cao / thấp 5 phiên','10 phiên'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{filtered.slice(0,limit).map(r=>{
 const five=realized(r,feeds[r.symbol],feeds.VNINDEX,5),ten=realized(r,feeds[r.symbol],feeds.VNINDEX,10);
 return <tr key={r.id}><td>{r.day} · {r.symbol}</td><td>{labels[r.event]}<small>{(r.industry||'Chưa phân ngành')+(r.breadth?' · '+r.breadth.up+' thuận / '+r.breadth.n+' mã':'')}</small></td><td>{new Date(r.observedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</td><td>{series(r.prior.flow,r.current.flow)}</td><td>{net(r.net?.f)} / {net(r.net?.p)}</td><td>{five?signed(five.ret)+'%':'—'}</td><td>{five?signed(five.high)+'% / '+signed(five.low)+'%':'—'}</td><td>{ten?signed(ten.ret)+'%':'—'}</td></tr>;
 })}</tbody></table></div>{!filtered.length&&<p>Chưa có tín hiệu đã ghi cho lựa chọn này.</p>}{filtered.length>limit&&<button className="button ghost" onClick={()=>setLimit(limit+30)}>Xem thêm</button>}</details>;
}
function Study({feeds,symbols,mode}){
 const [out,setOut]=useState(null),[running,setRunning]=useState(false),worker=useRef(null);
 useEffect(()=>{setOut(null);setRunning(false);return ()=>{worker.current?.terminate();worker.current=null;};},[feeds,symbols,mode]);
 function run(){
  setRunning(true);setOut(null);
  try{
   const w=new Worker(new URL('./turn-study.worker.js',import.meta.url),{type:'module'});worker.current=w;
   const finish=data=>{if(worker.current!==w)return;w.terminate();worker.current=null;setOut(data);setRunning(false);};
   w.onmessage=e=>finish(e.data);w.onerror=()=>finish({error:'Không chạy được worker kiểm định.'});
   w.postMessage({feeds,symbols,demo:mode==='demo'});
  }catch(e){worker.current?.terminate();setRunning(false);setOut({error:e.message});}
 }
 return <details className="panel mm-panel"><summary>Kiểm định lịch sử bốn tín hiệu · 5 và 10 phiên</summary>
 <p>Dùng dữ liệu đã tải từ 2020, tái dựng tín hiệu sau từng phiên. So lợi suất từ open phiên sau đến close kỳ hạn với VNINDEX cùng ngày. Cột tỷ lệ tăng tính cả với tín hiệu yếu để kiểm tra cảnh báo. Các quan sát có thể chồng lấn; lợi suất gộp trước phí, chưa mô phỏng danh mục.</p>
 <button className="button ghost" disabled={running} onClick={run}>{running?'Đang kiểm định…':'Kiểm định danh sách đang quét'}</button>
 {out?.error&&<p role="alert">{out.error}</p>}{out?.result&&<><p>{mode==='demo'?'DEMO · ':''}{out.result.first||'—'} → {out.result.last||'—'} · {out.result.coverage} mã–phiên đủ điều kiện. Lịch chung có {out.result.missingBench} ngày thiếu VNINDEX; cửa sổ đi qua các ngày đó bị loại.</p><div className="table-scroll"><table><thead><tr>{['Tín hiệu','Kỳ hạn','Đủ mẫu / chưa đủ','Lợi suất TB','So VNINDEX (điểm %)','Tỷ lệ tăng'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{Object.entries(labels).flatMap(([k,v])=>[5,10].map(h=>{const r=out.result.stats[k+h];return <tr key={k+h}><td>{v}</td><td>{h}</td><td>{r?.n||0} / {r?.unavailable||0}</td><td>{r?.n?signed(r.sum/r.n)+'%':'—'}</td><td>{r?.n?signed(r.relative/r.n):'—'}</td><td>{r?.n?fmt(100*r.rising/r.n,1)+'%':'—'}</td></tr>;}))}</tbody></table></div></>}</details>;
}
export function FlowTurns({feeds,symbols,membership,mode,busy,active,onOpen,syncIndustries,loading}){
 const [sector,setSector]=useState(''),[kind,setKind]=useState(''),[items,setItems]=useState([]),[error,setError]=useState(''),[institution,setInstitution]=useState(null),[limit,setLimit]=useState(50);
 const board=useMemo(()=>busy?null:turnBoard(feeds,symbols,{demo:mode==='demo'}),[feeds,symbols,mode,busy]);
 useEffect(()=>{if(mode==='demo'||!active)return;let live=true;
  const load=()=>Promise.all([listTurns(),readRecord('institutional-cafef-v1')]).then(([a,b])=>{if(live){setItems(a);setInstitution(b);setError('');}}).catch(e=>{if(live)setError('Không đọc được nhật ký: '+e.message);});
  load();const unsub=onTurns(load);return ()=>{live=false;unsub();};
 },[active,mode]);
 const sectors=useMemo(()=>board?sectorsFor(board,membership):[],[board,membership]);
 const money=useMemo(()=>new Map((mode==='live'?institution?.rows||[]:[]).filter(r=>r.date===board?.day).map(r=>[r.symbol,r])),[institution,mode,board?.day]);
 const all=(board?.rows||[]).filter(r=>r.event&&(!sector||(membership[r.symbol]?.id||'__unknown')===sector));
 const shown=all.filter(r=>!kind||kind===r.event).sort((a,b)=>Math.abs(b.current.flow-b.prior.flow)-Math.abs(a.current.flow-a.prior.flow)||a.symbol.localeCompare(b.symbol));
 function open(r){
  const g=membership[r.symbol],origin={sectorId:g?.id||'__unknown',sectorName:g?.name||'Chưa phân ngành',group:r.event,groupName:labels[r.event],view:'Dòng tiền đổi chiều',asOf:r.day,previousAsOf:r.prevDay,horizon:20,mode,
   reason:'CMF20 '+series(r.prior.flow,r.current.flow)+' · MFI14 '+series(r.prior.mfi,r.current.mfi)+' · RS20 '+series(r.prior.rs,r.current.rs)+'%.',
   change:desc[r.previous]+' → '+desc[r.state],feed:makeFeed(feeds[r.symbol],r.day),benchmark:makeFeed(feeds.VNINDEX,r.day)};
  onOpen(r.symbol,origin);
 }
 return <><section className="panel mm-panel"><h3>Dòng tiền đổi chiều sau phiên</h3><p>{mode==='demo'?'DEMO · ':''}{board?.day?board.prevDay+' → '+board.day+' · '+board.rows.length+'/'+board.universe.length+' mã đủ hai phiên để so.':busy?'Đang quét giá…':board?.reason}</p>
 <div className="mm-control-row"><label>Ngành <select value={sector} onChange={e=>{setSector(e.target.value);setLimit(50);}}><option value="">Tất cả ngành</option>{sectors.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label><button className="button ghost" disabled={loading} onClick={syncIndustries}>Đồng bộ phân ngành</button></div>
 <div className="table-scroll"><table><thead><tr>{['Ngành','Đủ cả hai phiên / quét','Cải thiện hoặc mạnh','Suy yếu hoặc yếu','Δ độ rộng ròng','Mã đổi trạng thái'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{sectors.map(g=><tr key={g.id}><td><button className="ticker" onClick={()=>{setSector(g.id);setLimit(50);}}>{g.name}</button></td><td>{g.n}/{g.total}</td><td>{g.priorUp} → {g.up}</td><td>{g.priorDown} → {g.down}</td><td>{g.change==null?'Thiếu độ phủ':signed(g.change,1)+' điểm %'}</td><td>{g.events}</td></tr>)}</tbody></table></div>
 <div className="mm-control-row">{[['','Tất cả'],...Object.entries(labels)].map(([k,v])=><button className={'button '+(k===kind?'primary':'ghost')} aria-pressed={k===kind} key={k} onClick={()=>{setKind(k);setLimit(50);}}>{v} · {all.filter(r=>!k||r.event===k).length}</button>)}</div>
 <div className="table-scroll"><table><thead><tr>{['Mã / ngày bắt đầu','Trạng thái hôm qua → hôm nay','CMF20','MFI14','RS20 (%)','So đáy / đỉnh','Ngoại ròng','Tự doanh ròng'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{shown.slice(0,limit).map(r=><tr key={r.symbol}><td><button className="ticker" onClick={()=>open(r)}>{r.symbol}</button><small>{r.day}</small></td><td>{desc[r.previous]} → {desc[r.state]}</td><td>{series(r.prior.flow,r.current.flow)}</td><td>{series(r.prior.mfi,r.current.mfi)}</td><td>{series(r.prior.rs,r.current.rs)}</td><td>{signed(r.fromLow,1)}% / {signed(r.fromHigh,1)}%<small>{r.structure} · {fmt(r.low)}–{fmt(r.high)}</small></td><td>{net(money.get(r.symbol)?.f)}</td><td>{net(money.get(r.symbol)?.p)}</td></tr>)}</tbody></table></div>
 {!shown.length&&board?.day&&<p>{board.rows.length?'Không có mã mới chuyển sang trạng thái đã chọn.':'Thiếu lịch sử chung để kết luận.'}</p>}{shown.length>limit&&<button onClick={()=>setLimit(limit+50)}>Xem thêm mã</button>}
 <details><summary>Cách đọc tín hiệu và độ phủ</summary><p>So hai trạng thái liên tiếp trên cùng 23 phiên VNINDEX. Cải thiện sớm khi CMF tăng ít nhất 0,01 và MFI tăng ít nhất 1 điểm hoặc RS tăng ít nhất 0,1 điểm %. Suy yếu sớm dùng điều kiện đối xứng. Xác nhận mạnh khi CMF và RS dương, MFI ≥50; xác nhận yếu khi CMF và RS âm, MFI ≤50. Chuyển động sớm ngược hướng được ưu tiên. Chỉ hiện mã mới vào trạng thái ở phiên cuối.</p><p>Độ rộng ròng = (số mã thuận − số mã yếu) / số mã đủ dữ liệu. So cùng mẫu hai phiên, mỗi mã một phiếu. Cần ít nhất 3 mã và độ phủ ≥70% ngành trong danh sách quét. Biên Darvas hoặc cực trị 20 phiên được xác định trước nến tín hiệu. Số âm so đáy là đã thủng đáy. Ngoại/tự doanh lấy riêng từ CafeF đã đồng bộ đúng mã, đúng ngày{institution?.source&&mode==='live'?' · '+institution.source:''}. CMF/MFI là chỉ báo từ giá và khối lượng.</p></details></section>
 <Study feeds={feeds} symbols={symbols} mode={mode}/>{mode==='live'&&<><Journal items={items} feeds={feeds}/>{error&&<p role="alert">{error}</p>}</>}</>;
}
