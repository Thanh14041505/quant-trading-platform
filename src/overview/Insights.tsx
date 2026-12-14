import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,ChartColumn,Landmark,LayoutGrid,Layers3} from 'lucide-react';
import {marketCarpet,type CarpetPeriod} from '../market-map/market-carpet';
import {actorCoverage,actorNet} from '../institutional/ParticipantSummary';
import type {ParticipantHistoryRow,ParticipantPeriod} from '../institutional/participant-history';
import {median} from '../hold/engine.mjs';
import {readRecord} from '../hold/storage.mjs';
import {fmt,type Feed} from '../model';
import type {TradingMembership} from '../workspace/sector-context';
import {signed,tint} from './IndexChart';
import {volumeLeaders,type overviewMarket} from './market';
import {cachedParticipants,holdMetrics} from './evidence';
import type {ScanSummary} from './signals';

interface Props {
  active:boolean;
  demo:boolean;
  market:ReturnType<typeof overviewMarket>;
  feeds:Record<string,Feed>;
  membership:TradingMembership;
  participants:ParticipantHistoryRow[];
  ready:Set<string>;
  onOpen:(symbol:string)=>void;
  flow:ScanSummary['flow'];
}

function Periods({label,period,change}:{label:string;period:CarpetPeriod;change:(n:CarpetPeriod)=>void}){
  return <div className="ov-switch" role="group" aria-label={label}>
    {([1,5,20] as const).map(n=><button key={n} aria-label={label+' · '+n+' phiên'} aria-pressed={period===n} onClick={()=>change(n)}>{n} phiên</button>)}
  </div>;
}

function Heat({market,feeds,membership,demo,ready,onOpen}:Props){
  const [period,setPeriod]=useState<CarpetPeriod>(1);
  const leaders=useMemo(()=>volumeLeaders(market.quotes,'all').filter(q=>q.volume>0).slice(0,24),[market]);
  const returns=useMemo(()=>{
    const carpet=marketCarpet(feeds,leaders.map(q=>q.symbol),membership,period,demo?'demo':'live');
    if(carpet.asOf!==market.asOf||carpet.calendarSource!=='VNINDEX')return new Map<string,number|null>();
    return new Map(carpet.groups.flatMap(group=>group.stocks.map(s=>[s.symbol,s.returnPct] as const)));
  },[market,feeds,leaders,membership,period,demo]);
  return <section className="ov-card ov-wide">
    <div className="ov-head">
      <h2><LayoutGrid size={18}/> Bản đồ giá &amp; khối lượng</h2>
      <Periods label="Biến động trên bản đồ" period={period} change={setPeriod}/>
      <a href="#market-map">T+ Market Map <ArrowUpRight size={14}/></a>
    </div>
    <p>{leaders.length?<>Top {leaders.length} mã theo RVOL20 phiên chốt. Màu theo mức tăng giảm giá trong {period} phiên. Chọn mã để mở biểu đồ.</>:'Cần 21 phiên khớp lịch VNINDEX và có giao dịch ở phiên chốt.'}</p>
    <div className="ov-tiles">
      {leaders.map(q=>{
        const value=returns.get(q.symbol);
        return <button key={q.symbol} disabled={!ready.has(q.symbol)} onClick={()=>onOpen(q.symbol)}
          title={[q.symbol,q.industry,'RVOL20 '+fmt(q.rvol20,2)+'×'].filter(Boolean).join(' · ')}
          className={value==null?'':tint(value)} style={{'--heat':Math.min(36,9+Math.abs(value??0)*5/Math.sqrt(period))+'%'} as React.CSSProperties}>
          <strong>{q.symbol}</strong><b>{value==null?'—':signed(value)+'%'}</b><small>{fmt(q.rvol20,2)}×</small>
        </button>;
      })}
    </div>
  </section>;
}

function Ranks({rows,format}:{rows:{symbol:string;value:number}[];format:(n:number)=>string}){
  const scale=Math.max(...rows.map(r=>Math.abs(r.value)),0);
  return <div className="ov-ranks">{rows.map(({symbol,value})=><div key={symbol} className={tint(value)}>
    <strong>{symbol}</strong><i aria-hidden="true"><i style={{width:(scale?100*Math.abs(value)/scale:0)+'%'}}/></i><b>{format(value)}</b>
  </div>)}</div>;
}

function Participants({participants,market,demo}:Props){
  const [period,setPeriod]=useState<ParticipantPeriod>(1);
  const history=useMemo(()=>demo?null:cachedParticipants(participants,market.quotes.map(q=>q.symbol),market.benchmark,market.asOf),
    [demo,participants,market]);
  return <section className="ov-card ov-wide">
    <div className="ov-head">
      <h2><Landmark size={18}/> Giao dịch ròng</h2>
      {history&&<Periods label="Kỳ giao dịch ròng" period={period} change={setPeriod}/>}
      <a href="#institutional">Ngoại &amp; Tự doanh <ArrowUpRight size={14}/></a>
    </div>
    {!history?<p>{demo?'Demo không có số liệu giao dịch của tổ chức.':'Mở Ngoại & Tự doanh để đồng bộ giao dịch trong rổ.'}</p>:
      <div className="ov-actors">{(['foreign','proprietary'] as const).map(actor=>{
        const window=history.scope.windows[period][actor];
        const {buyers,sellers,currentEligible}=history.windows[period].rankings[actor];
        const rows=[...buyers.slice(0,3),...sellers.slice(0,3)].map(r=>({symbol:r.symbol,value:r.net}));
        return <div key={actor}>
          <div className="ov-head"><h3>{actor==='foreign'?'Khối ngoại':'Tự doanh'}</h3>
            <b className={window.observedNet==null?'':tint(window.observedNet)}>{actorCoverage(window)}</b>
          </div>
          <p>{window.covered}/{window.expected} lượt mã–phiên · {currentEligible} mã đủ {period} phiên để xếp hạng</p>
          <Ranks rows={rows} format={actorNet}/>
        </div>;
      })}</div>}
  </section>;
}

type Metrics=NonNullable<ReturnType<typeof holdMetrics>>;
function Hold({market,active,demo}:Props){
  const panel=useRef<HTMLElement>(null);
  const [cache,setCache]=useState<{market:Props['market'];rows:Metrics[]}>();
  useEffect(()=>{
    if(!active||demo||!panel.current)return;
    let alive=true;
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      observer.disconnect();
      void load();
    },{rootMargin:'300px'});
    observer.observe(panel.current);
    async function load(){
      const rows:Metrics[]=[],clock=Date.now();
      for(let i=0;alive&&i<market.quotes.length;i+=12){
        await Promise.all(market.quotes.slice(i,i+12).map(async ({symbol})=>{
          const metrics=holdMetrics(await readRecord('company:'+symbol),symbol,market.asOf,clock);
          if(metrics)rows.push(metrics);
        }));
      }
      if(alive)setCache({market,rows});
    }
    return ()=>{alive=false;observer.disconnect();};
  },[active,demo,market]);
  const rows=cache?.market===market?cache.rows:undefined;
  return <section className="ov-card" ref={panel}>
    <div className="ov-head"><h2><Layers3 size={18}/> Nền tảng doanh nghiệp</h2>
      <a href="#hold">Fundamental &amp; Hold <ArrowUpRight size={14}/></a></div>
    {demo?<p>Demo không dùng báo cáo doanh nghiệp thật.</p>:!rows?<p>Đang chờ bản lưu cơ bản…</p>:!rows.length?
      <p>Chưa có chỉ số hợp lệ cho phiên này. Mở Fundamental &amp; Hold để đồng bộ cơ bản.</p>:<>
      <p>Trung vị trong rổ · P/E và P/B dương cùng phiên, ROE đủ hạn công bố.</p>
      <div className="ov-metrics">{(['pe','pb','roe'] as const).map(key=>{
        const values=rows.map(r=>r[key]).filter((n):n is number=>n!=null&&(key==='roe'||n>0));
        const mid=median(values);
        return <div key={key}><small>{{pe:'P/E',pb:'P/B',roe:'ROE'}[key]}</small>
          <strong>{mid==null?'—':key==='roe'?fmt(mid*100,1)+'%':fmt(mid,2)+'×'}</strong>
          <small>{values.length}/{market.quotes.length} mã</small></div>;
      })}</div>
      <div className="ov-note">Bản lưu trên máy · Nếu thiếu ngày công bố, Hold dùng mốc 60 ngày sau kỳ báo cáo.</div>
    </>}
  </section>;
}

export default function Insights(props:Props){
  const {flow,market}=props;
  const positive=flow.filter(r=>r.value>0).slice(0,3);
  const negative=flow.filter(r=>r.value<0).reverse().slice(0,3);
  return <div className="ov-grid ov-insights">
    <Heat {...props}/>
    <section className="ov-card">
      <div className="ov-head"><h2><ChartColumn size={18}/> Áp lực dòng tiền</h2>
        <a href="#money-flow">Money Flow <ArrowUpRight size={14}/></a></div>
      <p>CMF20 · {flow.length}/{market.quotes.length} mã. Ước lượng từ giá và khối lượng.</p>
      <Ranks rows={[...positive,...negative]} format={signed}/>
      {!positive.length&&!negative.length&&<p>{flow.length?'CMF20 bằng 0 ở các mã có số liệu.':'Chưa có CMF20 cùng phiên.'}</p>}
    </section>
    <Hold {...props}/>
    <Participants {...props}/>
  </div>;
}
