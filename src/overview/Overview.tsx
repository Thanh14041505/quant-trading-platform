import {useMemo,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,ChartNoAxesCombined,ChevronRight,Layers3,Radio,Search,Settings2} from 'lucide-react';
import type {Feed} from '../model';
import {fmt,price} from '../model';
import {formatVnSession,isStaleSession} from '../quant/dates';
import type {TradingMembership} from '../workspace/sector-context';
import {IndexChart,signed,tint} from './IndexChart';
import {overviewMarket,linePoints,type Quote} from './market';

const regimes={STRONG_BULL:'Tăng mạnh',BULL:'Tăng',SIDEWAYS:'Đi ngang',BEAR:'Giảm',STRONG_BEAR:'Giảm mạnh',UNKNOWN:'Chưa rõ'};
const sorts={hot:'Tăng mạnh',cold:'Giảm mạnh',volume:'Khối lượng'};
type Sort=keyof typeof sorts;
interface Props {
  feeds:Record<string,Feed>;
  scope:string[];
  membership:TradingMembership;
  demo:boolean;
  ready:Set<string>;
  working:boolean;
  onOpen:(symbol:string)=>void;
  onSettings:()=>void;
}

function Split({up,down,count}:{up:number;down:number;count:number}){
  return <div className="ov-split" aria-hidden="true">
    {[up,count-up-down,down].map((n,i)=>n>0&&<i key={i} style={{flex:n}} className={['rise','flat','fall'][i]}/>)}
  </div>;
}

function Trace({quote}:{quote:Quote}){
  const points=linePoints(quote.closes,92,24);
  return <svg className={tint(quote.change)} aria-hidden="true" viewBox="-1 -2 94 28">
    <polyline points={points.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
  </svg>;
}

function Watch({quotes,ready,working,onOpen,sector,reset}:{quotes:Quote[];sector:string;reset:()=>void}&Pick<Props,'ready'|'working'|'onOpen'>) {
  const [sort,setSort]=useState<Sort>('hot');
  const [search,setSearch]=useState('');
  const [limit,setLimit]=useState(8);
  const rows=useMemo(()=>quotes.filter(q=>(!sector||q.industry===sector)&&q.symbol.includes(search.trim().toUpperCase()))
    .sort((a,b)=>(sort==='volume'?b.volume-a.volume:sort==='hot'?b.change-a.change:a.change-b.change)||a.symbol.localeCompare(b.symbol)),[sort,quotes,search,sector]);
  return <section className="ov-card ov-watch" aria-label="Bảng giá theo dõi">
    <div className="ov-head">
      <h2><ChartNoAxesCombined size={18}/> Bảng giá <small>{rows.length} mã</small></h2>
      <div className="ov-controls">
        <label><Search size={14}/><input aria-label="Tìm mã trong rổ" placeholder="Tìm mã" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <select aria-label="Xếp bảng giá" value={sort} onChange={e=>setSort(e.target.value as Sort)}>
          {Object.entries(sorts).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </div>
    </div>
    {sector&&<button className="ov-link" onClick={reset}>{sector} · Bỏ lọc ×</button>}
    <div className="ov-row ov-label"><span>Mã</span><span>Giá (nghìn)</span><span>Δ phiên</span><span>KL (triệu)</span><span>Xu hướng</span><span/></div>
    {rows.slice(0,limit).map(q=>{
      const enabled=ready.has(q.symbol);
      return <button key={q.symbol} className="ov-row" disabled={!enabled} onClick={()=>onOpen(q.symbol)}
        title={enabled?'Mở biểu đồ '+q.symbol:working?'Chờ phân tích':'Chưa có phân tích'}>
        <strong>{q.symbol}</strong><span>{price(q.price)}</span>
        <b className={tint(q.change)}>{signed(q.change)}%</b><span>{fmt(q.volume/1e6,2)}</span>
        <Trace quote={q}/>{enabled?<ChevronRight size={15}/>:<span>—</span>}
      </button>;
    })}
    {!rows.length&&<p>Không có mã phù hợp.</p>}
    {rows.length>limit&&<button className="ov-link" onClick={()=>setLimit(n=>n+12)}>Xem thêm {Math.min(12,rows.length-limit)} mã</button>}
    <div className="ov-note">Xu hướng tối đa 20 phiên. Dấu — khi chưa có phân tích để mở biểu đồ.</div>
  </section>;
}

export function Overview({feeds,scope,membership,demo,ready,working,onOpen,onSettings}:Props) {
  const watchRef=useRef<HTMLDivElement>(null);
  const [filter,setFilter]=useState('');
  const market=useMemo(()=>overviewMarket(feeds,scope,membership,demo),[feeds,scope,membership,demo]);
  const {benchmark,regime,up,down,flat,quotes,excluded,sectors,requested}=market;
  const total=quotes.length;
  const last=benchmark.at(-1);
  const sector=sectors.some(s=>s.name===filter)?filter:'';
  if (!last||benchmark.length<2) return <section className="ov-start">
    <div className="ov-illustration" aria-hidden="true">
      <svg viewBox="0 0 480 260" fill="none">
        {[56,85,68,106,123,94,76,117,135,164,146,167,187,159,138,165,204,219].map((v,i,all)=>{
          const prev=all[i-1]??38;
          return <g key={i} stroke={v>prev?'#53e4c5':'#ff839d'} transform={'translate('+(30+i*25)+' 0)'}>
            <path d={'M0 '+(240-v)+' V'+(240-prev)} strokeWidth="12"/>
            <path d={'M0 '+(226-Math.max(v,prev))+' V'+(255-Math.min(v,prev))} strokeWidth="2"/>
          </g>;
        })}
        <path d="M0 220 C 90 230, 100 130, 170 168 S 340 46, 480 104" stroke="#a797ff" strokeWidth="3"/>
      </svg>
      <small>MINH HỌA</small>
    </div>
    <div>
      <span className="ov-kicker">{requested} MÃ THEO DÕI</span>
      <h2>{working?'Đang chuẩn bị dữ liệu…':Object.keys(feeds).length?'Chưa đủ hai phiên VNINDEX':'Bắt đầu phiên phân tích'}</h2>
      <p>Quét danh sách để xem VNINDEX, độ rộng và biến động từng ngành. Chọn <b>Thử Demo</b> để khám phá bằng dữ liệu tổng hợp.</p>
      <button className="button ghost" onClick={onSettings}><Settings2 size={16}/> Chỉnh danh sách</button>
    </div>
  </section>;
  return <div className="overview">
    <div className="ov-meta">
      <span><CalendarDays size={15}/> Phiên chốt <b>{formatVnSession(last.time)}</b></span>
      <span>{demo?'DEMO':feeds.VNINDEX.source} · {total}/{requested} mã khớp phiên</span>
      {!demo&&isStaleSession(last.time)&&<strong className="amber-text">Dữ liệu cũ · Quét lại trước khi sử dụng</strong>}
      {working&&<span role="status">Đang cập nhật…</span>}
      <a href="#scanner-summary">Tới Scanner <ArrowUpRight size={15}/></a>
    </div>
    <div className="ov-grid">
      <IndexChart key={last.time} bars={benchmark}/>
      <section className="ov-card ov-pulse">
        <div className="ov-head"><h2><Radio size={18}/> Nhịp thị trường</h2><a href="#scanner-health">Chi tiết <ArrowUpRight size={14}/></a></div>
        <div className="ov-regime">
          <div><span>Trạng thái VNINDEX</span><strong>{regime?regimes[regime.regime]:'Thiếu lịch sử hoặc CMF20'}</strong></div>
          {regime&&<div className="ov-meter" style={{'--score':regime.score+'%'} as React.CSSProperties}><b>{regime.score}<small>/100</small></b></div>}
        </div>
        <p className="muted">Trên MA50 · {market.breadth50.covered?(100*market.breadth50.above/market.breadth50.covered).toFixed(1)+'%':'—'}
          {' · '}phủ {market.breadth50.covered}/{market.requested} mã cùng lịch</p>
        <p className="muted">Biến động VNINDEX 20 phiên · {market.volatility?'phân vị '+market.volatility.pct.toFixed(0)+' trong '+market.volatility.n+' cửa sổ':'chưa đủ dữ liệu'}</p>
        <div className="ov-head"><h3>Độ rộng danh sách</h3><small>{total} mã</small></div>
        {total>0?<><Split up={up} down={down} count={total}/>
          <div className="ov-counts">{['Tăng','Đứng giá','Giảm'].map((label,i)=><div key={label}><b className={['rise','flat','fall'][i]}>{[up,flat,down][i]}</b>{label}</div>)}</div>
        </>:<p>Chưa có mã khớp hai phiên gần nhất.</p>}
        <div className="ov-note">So với đóng cửa phiên trước trong rổ quét.</div>
      </section>
      <div ref={watchRef} style={{minWidth:0}}><Watch {...{quotes,ready,working,onOpen,sector}} reset={()=>setFilter('')}/></div>
      <section className="ov-card ov-sectors">
        <div className="ov-head"><h2><Layers3 size={18}/> Nhóm ngành</h2><a href="#money-flow">Dòng tiền <ArrowUpRight size={14}/></a></div>
        <p>Biến động bình quân mỗi mã trong rổ. Chọn ngành để lọc bảng giá.</p>
        {!sectors.length&&<p>Chưa có phân ngành cho các mã khớp phiên.</p>}
        {sectors.map(s=><button key={s.name} aria-pressed={sector===s.name} onClick={()=>{
          setFilter(sector===s.name?'':s.name);
          if(window.matchMedia('(max-width: 1050px)').matches)watchRef.current?.scrollIntoView({block:'start'});
        }}>
          <span>{s.name} <small>· {s.count} mã</small></span><b className={tint(s.change)}>{signed(s.change)}%</b>
          <Split {...s}/>
        </button>)}
      </section>
    </div>
    {excluded.length>0&&<details className="ov-missing"><summary>{excluded.length} mã ngoài thống kê · Thiếu dữ liệu hoặc lệch phiên</summary><p>{excluded.join(' · ')}</p></details>}
  </div>;
}
