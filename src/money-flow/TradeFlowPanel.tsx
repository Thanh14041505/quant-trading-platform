import {useMemo,useRef,useState} from 'react';
import {fmt,price,type Feed} from '../model';
import {MAX_TAPE_BYTES,parseTradeTape,sessionMatchedAverage,summarizeTape,TAPE_EXAMPLE,tradeTapeSessions,type TradeTape} from './trade-tape';

const clock=(minute:string)=>new Date(minute+':00Z').toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'});

export function TradeFlowPanel({feed,symbol}:{feed?:Feed;symbol?:string}){
  const [tape,setTape]=useState<TradeTape>();
  const [selected,setSelected]=useState('');
  const [error,setError]=useState('');
  const request=useRef(0);
  const sessions=useMemo(()=>tape?tradeTapeSessions(tape):[],[tape]);
  const session=sessions.includes(selected)?selected:sessions.at(-1)??'';
  const result=useMemo(()=>tape?summarizeTape(tape,session):null,[tape,session]);
  const average=sessionMatchedAverage(feed);
  const load=async(file:File|undefined)=>{
    if(!file)return;
    const token=++request.current; setError('');
    try{
      if(file.size>MAX_TAPE_BYTES)throw Error('Tệp vượt 12 MiB.');
      const next=parseTradeTape(JSON.parse(await file.text()));
      if(token===request.current){setTape(next);setSelected('');}
    }catch(cause){if(token===request.current)setError(cause instanceof Error?cause.message:'Không đọc được tệp.');}
  };
  return <details className="panel mf-detail trade-flow-panel">
    <summary>Order flow · CVD · VWAP</summary>
    {symbol&&<p>{symbol} · {average?`Giá bình quân khớp lệnh ${price(average.price)} nghìn VNĐ · ${average.session} · ${average.source}`:'Chưa có giá trị và khối lượng khớp lệnh cùng phiên từ VNDirect.'}</p>}
    <p>Nạp giao dịch khớp lệnh để đọc VWAP, khối lượng theo vùng giá và CVD từ phía chủ động do nguồn cung cấp.</p>
    <div className="mf-controls">
      <label>Nạp JSON giao dịch <input type="file" accept="application/json,.json" onChange={event=>{void load(event.target.files?.[0]);event.target.value='';}}/></label>
      <button type="button" className="button subtle" onClick={()=>{++request.current;setTape(TAPE_EXAMPLE);setSelected('');setError('');}}>Thử mẫu order flow</button>
      {tape&&<button type="button" className="button ghost" onClick={()=>{++request.current;setTape(undefined);setError('');}}>Đóng dữ liệu đã nạp</button>}
    </div>
    {error&&<p role="alert" className="negative">{error}</p>}
    {tape&&result&&<>
      <div className="mf-controls"><strong>{tape.symbol} · {tape.source}</strong><label>Phiên giao dịch <select value={session} onChange={e=>setSelected(e.target.value)}>{sessions.map(day=><option key={day}>{day}</option>)}</select></label></div>
      {symbol&&symbol!==tape.symbol&&<p className="amber-text">Bảng khớp lệnh bên dưới là dữ liệu của {tape.symbol}. Mã đang chọn ở Money Flow là {symbol}.</p>}
      <p>{result.tradeCount} lượt khớp trong tệp · {fmt(result.qty,0)} CP · xác định phía chủ động {fmt(result.coverage==null?null:100*result.coverage,1)}% khối lượng.</p>
      <dl className="trade-flow-metrics">
        <div><dt>VWAP bản nhập</dt><dd>{price(result.vwap)} nghìn VNĐ</dd></div>
        <div><dt>{result.unknown?'CVD · phần có side':'CVD · bản nhập'}</dt><dd>{result.cvd==null?'Chưa có side':`${fmt(result.cvd,0)} CP`}</dd></div>
        <div><dt>Mua / bán chủ động</dt><dd>{fmt(result.buy,0)} / {fmt(result.sell,0)} CP</dd></div>
        <div><dt>Chưa có side</dt><dd>{fmt(result.unknown,0)} CP</dd></div>
      </dl>
      <div className="table-scroll"><table><caption>Vùng giá có khối lượng khớp cao nhất · tối đa 12 mức</caption><thead><tr><th>Giá · nghìn VNĐ</th><th>Mua · CP</th><th>Bán · CP</th><th>Chưa có side · CP</th><th>Tổng · CP</th></tr></thead>
      <tbody>{result.levels.slice(0,12).map(row=><tr key={row.price}><td>{price(row.price)}</td><td>{fmt(row.buy,0)}</td><td>{fmt(row.sell,0)}</td><td>{fmt(row.unknown,0)}</td><td>{fmt(row.quantity,0)}</td></tr>)}</tbody></table></div>
      <details><summary>CVD và VWAP theo phút</summary><div className="table-scroll"><table><thead><tr><th>Giờ VN</th><th>VWAP · nghìn VNĐ</th><th>CVD phần có side · CP</th></tr></thead><tbody>{result.minutes.slice(-120).map(row=><tr key={row.minute}><td>{clock(row.minute)}</td><td>{price(row.vwap)}</td><td>{row.cvd==null?'N/A':fmt(row.cvd,0)}</td></tr>)}</tbody></table></div></details>
    </>}
    <details><summary>Định dạng tệp</summary><p>Một mã mỗi tệp. Thời điểm ISO kèm múi giờ, giá bằng VNĐ, khối lượng bằng cổ phiếu. Chỉ gồm giao dịch khớp lệnh thuộc phạm vi muốn đo.</p><pre>{JSON.stringify({...TAPE_EXAMPLE,trades:TAPE_EXAMPLE.trades.slice(0,1)},null,2)}</pre></details>
  </details>;
}
