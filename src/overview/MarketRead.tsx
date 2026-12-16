import {useMemo,useState} from 'react';
import {Waves} from 'lucide-react';
import {HealthRead} from '../desk/HealthRead';
import {marketInternals} from '../desk/market-health';
import {fmt} from '../model';
import {liquidityPlan,type Liquidity} from './impact';
import type {Props} from './Insights';
import {SentimentCard} from './SentimentCard';
import './market-read.css';

type ReadProps=Pick<Props,'active'|'market'|'feeds'|'membership'|'demo'|'ready'|'onOpen'>&{scope:string[];liquidity:Liquidity};
const modes={up:'Nhạy tăng',down:'Nhạy giảm',lowUp:'Ít nhạy tăng',lowDown:'Ít nhạy giảm',average:'Amihud'};
type Sort=keyof typeof modes;
function cell(value:number|null,n:number,rank:number|null){
  const label=rank==null?'':rank>=75?'Nhạy':rank<=25?'Ít nhạy':'Vừa';
  return <span>{value==null?'—':fmt(value,2)}
    <small>{n} phiên{rank!=null&&<><br/>{label} · P{fmt(rank,0)}</>}</small></span>;
}
function ImpactTable({liquidity,ready,onOpen}:ReadProps){
  const [sort,setSort]=useState<Sort>('up'),[query,setQuery]=useState(''),[limit,setLimit]=useState(8);
  const side=sort==='average'?'average':sort==='up'||sort==='lowUp'?'up':'down';
  const order=sort==='lowUp'||sort==='lowDown'?1:-1;
  const tokens=query.toUpperCase().trim().split(/[ ,]+/).filter(Boolean);
  const rows=liquidity.rows.filter(r=>tokens.length?tokens.some(t=>r.symbol.includes(t)):r[side]!=null)
    .sort((a,b)=>Number(a[side]==null)-Number(b[side]==null)||order*(Number(a[side])-Number(b[side]))||a.symbol.localeCompare(b.symbol));
  return <section className="ov-card ov-wide ov-impact">
    <div className="ov-head"><h2><Waves size={18}/> Độ nhạy giá · Amihud 20 phiên</h2>
      <div className="ov-controls"><label><input value={query} placeholder="CTS, BSI, SSI…" aria-label="So sánh mã Amihud"
        onChange={e=>{setQuery(e.target.value);setLimit(8);}}/></label></div>
    </div>
    <p>{liquidity.state} · GTGD 5/20 phiên {liquidity.ratio==null?'—':fmt(liquidity.ratio,2)+'×'}.
      {' '}{liquidity.ratio!=null&&liquidity.ratio<.8?'Ưu tiên theo dõi mã nhạy khi tăng có RVOL xác nhận, tránh mã nhạy cả hai chiều.':
      'So hai chiều để đánh giá rủi ro thoát vị thế.'} Giá trị lớn biểu thị giá từng biến động mạnh trên mỗi tỷ giao dịch.</p>
    <div className="ov-switch" role="group" aria-label="Xếp độ nhạy">{(Object.keys(modes) as Sort[]).map(id=>
      <button key={id} aria-pressed={sort===id} onClick={()=>{setSort(id);setLimit(8);}}>{modes[id]}</button>)}</div>
    <div className="impact-row impact-label"><span>Mã · TB20</span><span>Amihud</span><span>Tăng</span><span>Giảm</span><span>Diễn giải</span></div>
    {rows.slice(0,limit).map(r=><button className="impact-row" key={r.symbol} disabled={!ready.has(r.symbol)} onClick={()=>onOpen(r.symbol)}>
      <span><strong>{r.symbol}</strong><small>{r.basis==='ESTIMATED'?'≈ ':''}{r.adtv==null?'—':fmt(r.adtv/1e9,1)+' tỷ'}</small></span>
      {cell(r.average,r.n,null)}{cell(r.up,r.upN,r.upRank)}{cell(r.down,r.downN,r.downRank)}
      <small>{r.raw?'Giá chưa điều chỉnh, cần kiểm tra quyền.':r.concentrated?'Một phiên chi phối trên 50%.':
        liquidityPlan(r,liquidity.ratio).text}</small>
    </button>)}
    {!rows.length&&<p>Không có mã phù hợp hoặc thiếu phiên hợp lệ.</p>}
    {rows.length>limit&&<button className="ov-link" onClick={()=>setLimit(n=>n+20)}>Xem thêm {Math.min(rows.length-limit,20)} mã</button>}
    <details><summary>Cách đọc điểm cơ bản / tỷ đồng · {liquidity.rows.length} mã đủ mẫu</summary>
      <p>Trung bình |lợi suất ngày| × 10.000 chia GTGD khớp (tỷ đồng). Dấu ≈ chỉ cửa sổ dùng giá × KL.
        Cần 15/20 phiên có giao dịch. Hai cột riêng cần 4 phiên cùng chiều. P là phân vị so với ít nhất 5 mã cùng loại dữ liệu.
        P75 trở lên là nhạy, P25 trở xuống là ít nhạy. Không xếp phân vị giá gốc hoặc khi một phiên chi phối trên 50%.</p>
      <p>GTGD 5 phiên dưới 0,8 lần 20 phiên liền trước cho thấy dòng tiền yếu, trên 1,2 lần là mạnh.
        Đây là thống kê lịch sử. Chỉ số không xác định hướng giá tiếp theo, ý đồ giao dịch hay giá khớp thực tế.
        Cần xem lại sự kiện quyền, biên độ và sổ lệnh. Nhập nhiều mã cách nhau bằng dấu phẩy để so sánh.</p>
    </details>
  </section>;
}
export default function MarketRead(props:ReadProps){
  const {market,feeds,scope,membership,demo,liquidity,active}=props;
  const m=useMemo(()=>marketInternals(feeds,scope,membership,demo),[feeds,scope,membership,demo]);
  return <>
    <section className="ov-card ov-wide">
      <HealthRead key={m.session} m={m} bars={market.benchmark} liquidity={liquidity} demo={demo} active={active}/>
    </section>
    <SentimentCard key={market.asOf} bars={market.benchmark} {...{feeds,scope,demo}}/>
    <ImpactTable {...props}/>
  </>;
}
