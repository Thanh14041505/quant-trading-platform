import {Spark} from '../Spark';
import {useCloseJob} from './use-close-job';
import {lazy,Suspense,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,ChartNoAxesCombined,ChevronRight,Layers3,Radio,Search,Settings2} from 'lucide-react';
import type {Feed} from '../model';
import {fmt,price} from '../model';
import {formatVnSession,isStaleSession} from '../quant/dates';
import type {TradingMembership} from '../workspace/sector-context';
import {IndexChart,signed,tint} from './IndexChart';
import {overviewMarket,linePoints,volumeFilters,volumeLeaders,type VolumeFilter,type Quote} from './market';
import {ScreenBoundary} from '../workspace/WorkspaceSlot';
import {DailyControl,DailyPlan,type DailyState} from './DailyDashboard';
import type {ScanRelativeReport} from '../workspace/scan-relative';
import {readUi,writeUi} from '../workspace/ui-state';
import {scanSummary,type ScanInput} from './signals';
import {LiquidityFilter,minimum,type FilterProps} from './LiquidityFilter';
const Ideas=lazy(()=>import('./Ideas').then(m=>({default:m.Ideas})));
import {marketLiquidity} from './impact';
import type {OpenSetup} from '../recommend/StructureSetups';
import type {RecommendReport} from '../recommend/engine';
import {ScanStrip} from './ScanStrip';
// Tải lười để không làm nặng gói khởi động.
const SessionDigest=lazy(()=>import('./SessionDigest'));
const ShortlistReplay=lazy(()=>import('./ShortlistReplay'));
const PositionAlerts=lazy(()=>import('./PositionAlerts'));
const HorizonBoard=lazy(()=>import('./HorizonBoard'));
const PersonalDesk=lazy(()=>import('../capital/PersonalDesk'));
const AutoResearch=lazy(()=>import('../capital/AutoResearch.jsx'));
const LongDesk=lazy(()=>import('../capital/LongDesk'));
const Opportunities=lazy(()=>import('../edge/Opportunities.jsx'));
const Radar=lazy(()=>import('../edge/Radar.jsx'));
const EdgeLab=lazy(()=>import('../edge/EdgeLab'));
const FamilyLab=lazy(()=>import('./FamilyLab'));
const PickRecorder=lazy(()=>import('./PickRecorder'));
const RegimeLab=lazy(()=>import('./RegimeLab'));
const DailyConclusion=lazy(()=>import('../decision/DailyConclusion'));

const MarketRead=lazy(()=>import('./MarketRead'));
const Insights=lazy(()=>import('./Insights'));
const regimes={STRONG_BULL:'Tăng mạnh',BULL:'Tăng',SIDEWAYS:'Đi ngang',BEAR:'Giảm',STRONG_BEAR:'Giảm mạnh',UNKNOWN:'Chưa rõ'};
const sorts={hot:'Tăng mạnh',cold:'Giảm mạnh',volume:'RVOL20',relative:'Vượt rổ · 20 phiên'};
type Sort=keyof typeof sorts;
interface Props extends ScanInput {
  focus:ReturnType<typeof import('../focus').buildFocusReport>;
  finals?:import('../model').Analysis[];
  settings:import('../model').Settings;
  apiKey:string;
  active:boolean;
  daily:DailyState;
  scanHistory?:readonly import('../desk/engine').LedgerRun[];
  relative:ScanRelativeReport;
  feeds:Record<string,Feed>;
  scope:string[];
  membership:TradingMembership;
  demo:boolean;
  ready:Set<string>;
  working:boolean;
  onFamilyBacktest?:import('./FamilyExplorer').LaunchRule;
  onOpen:OpenSetup;
  report:RecommendReport|null;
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

function Watch({filter,onFilter,quotes,ready,working,onOpen,sector,relative,reset}:{
  quotes:Quote[];sector:string;relative?:ScanRelativeReport;reset:()=>void;onOpen:(symbol:string,anchor:HTMLButtonElement)=>void;
}&FilterProps&Pick<Props,'ready'|'working'>) {
  const [sort,setSort]=useState(()=>readUi<Sort>('overviewSort','hot',(v):v is Sort=>typeof v==='string'&&Object.hasOwn(sorts,v)));
  const [search,setSearch]=useState('');
  const [limit,setLimit]=useState(8);
  const [volumeFilter,setVolumeFilter]=useState<VolumeFilter>('all');
  const volume=sort==='volume';
  const matches=useMemo(()=>quotes.filter(q=>(!sector||q.industry===sector)&&q.symbol.includes(search.trim().toUpperCase())),
    [quotes,search,sector]);
  const floor=minimum(filter);
  const excess=(symbol:string)=>relative?.rows[symbol]?.horizons[20]?.excessPp;
  const rows=useMemo(()=>volume?volumeLeaders(matches,volumeFilter,floor).slice(0,40):[...matches]
    .sort((a,b)=>(sort==='relative'?((excess(b.symbol)??-Infinity)-(excess(a.symbol)??-Infinity)):sort==='hot'?b.change-a.change:a.change-b.change)||a.symbol.localeCompare(b.symbol)),
    [sort,matches,volume,volumeFilter,floor,relative]);
  return <section className="ov-card ov-watch" aria-label="Bảng giá theo dõi">
    <div className="ov-head">
      <h2><ChartNoAxesCombined size={18}/> Bảng giá <small>{rows.length} mã</small></h2>
      <div className="ov-controls">
        <label><Search size={14}/><input aria-label="Tìm mã trong rổ" placeholder="Tìm mã" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <select aria-label="Xếp bảng giá" value={sort} onChange={e=>{const next=e.target.value as Sort;setSort(next);writeUi('overviewSort',next);}}>
          {Object.entries(sorts).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </div>
    </div>
    {sector&&<button className="ov-link" onClick={reset}>{sector} · Bỏ lọc ×</button>}
    {volume&&<div className="ov-volume">
      <div className="ov-switch" role="group" aria-label="Lọc RVOL20">
        {(Object.keys(volumeFilters) as VolumeFilter[]).map(key=><button key={key} aria-pressed={key===volumeFilter}
          onClick={()=>setVolumeFilter(key)}>{volumeFilters[key]}</button>)}
      </div>
      <LiquidityFilter {...{filter,onFilter}} label="Thanh khoản bảng giá" estimated={rows.filter(q=>q.valueBasis==='ESTIMATED').length}/>
      <small>Top 40 · KL phiên chốt / TB 20 phiên trước · {matches.filter(q=>q.rvol20!==null).length}/{matches.length} mã đủ dữ liệu</small>
    </div>}
    <div className="ov-row ov-label"><span>Mã</span><span>Giá (nghìn)</span><span>Δ phiên</span><span>{sort==='relative'?'Vượt rổ (đpt)':volume?'RVOL20':'KL (triệu)'}</span><span>Xu hướng</span><span/></div>
    {rows.slice(0,volume?40:limit).map(q=>{
      const enabled=ready.has(q.symbol);
      return <button key={q.symbol} className="ov-row" disabled={!enabled} onClick={event=>onOpen(q.symbol,event.currentTarget)}
        title={enabled?'Mở biểu đồ '+q.symbol:working?'Chờ phân tích':'Chưa có phân tích'}>
        <strong>{q.symbol}</strong><span>{price(q.price)}</span>
        <b className={tint(q.change)}>{signed(q.change)}%</b>
        {sort==='relative'?<span>{excess(q.symbol)==null?'—':signed(excess(q.symbol)!)}</span>:volume&&q.rvol20!==null?<span className="ov-ratio" title={fmt(q.volume,0)+' cổ phiếu'}>
          <i aria-hidden="true"><i style={{width:Math.min(100,q.rvol20*25)+'%'}}/></i>{fmt(q.rvol20,2)}×
        </span>:<span>{fmt(q.volume/1e6,2)}</span>}
        <Trace quote={q}/>{enabled?<ChevronRight size={15}/>:<span>—</span>}
      </button>;
    })}
    {!rows.length&&<p>Không có mã phù hợp.</p>}
    {!volume&&rows.length>limit&&<button className="ov-link" onClick={()=>setLimit(n=>n+12)}>Xem thêm {Math.min(12,rows.length-limit)} mã</button>}
    <div className="ov-note">Xu hướng tối đa 20 phiên. Dấu — khi chưa có phân tích để mở biểu đồ.</div>
  </section>;
}

export function Overview({onFamilyBacktest,settings,report,apiKey,active,analyses,execution,daily,scanHistory,relative,feeds,scope,membership,demo,ready,working,onOpen,onSettings,focus,finals}:Props) {
  const [section,switchTo]=useState('today');
  const [target,setTarget]=useState('');
  useLayoutEffect(()=>{
    const go=()=>{
      if(!/^#opportunities(?:\?|$)/.test(location.hash))return;
      const symbol=new URLSearchParams(location.hash.split('?')[1]).get('symbol')??'';
      setTarget(symbol);
      switchTo('opportunities');
      requestAnimationFrame(()=>document.querySelector('.daily-tabs')?.scrollIntoView({block:'center'}));
    };
    go();
    window.addEventListener('hashchange',go);
    return ()=>window.removeEventListener('hashchange',go);
  },[]);
  const today=section==='today'||section==='all',charts=section==='market'||section==='all',studies=section==='research'||section==='all';
  const [liquidity,onFilter]=useState({enabled:true,billions:'5'});
  const watchRef=useRef<HTMLDivElement>(null);
  const watchReturn=useRef<{anchor:HTMLButtonElement;offset:number}|null>(null);
  function openWatchRow(symbol:string,anchor:HTMLButtonElement){
    watchReturn.current={anchor,offset:anchor.getBoundingClientRect().top};
    onOpen(symbol);
  }
  useLayoutEffect(()=>{
    if(!active||!watchReturn.current)return;
    const {anchor,offset}=watchReturn.current;
    watchReturn.current=null;
    // Định vị theo dòng đã mở sau khi các panel phía trên đổi chiều cao.
    const frame=requestAnimationFrame(()=>{
      if(!anchor.isConnected)return;
      window.scrollBy({top:anchor.getBoundingClientRect().top-offset,behavior:'instant'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[active]);
  const [filter,setFilter]=useState(()=>readUi('overviewSector','',(v):v is string=>typeof v==='string'));
  const chooseSector=(next:string)=>{setFilter(next);writeUi('overviewSector',next);};
  const [industrySearch,setIndustrySearch]=useState('');
  const market=useMemo(()=>overviewMarket(feeds,scope,membership,demo),[feeds,scope,membership,demo]);
  const impact=useMemo(()=>working?null:marketLiquidity(market,feeds,demo),[market,feeds,demo,working]);
  const {benchmark,regime,up,down,flat,quotes,excluded,sectors,requested}=market;
  const data=useMemo(()=>scanSummary({analyses,execution},feeds,quotes,market.asOf),[analyses,execution,feeds,quotes,market.asOf]);
  const total=quotes.length;
  const industries=sectors.filter(s=>s.name.toLocaleLowerCase('vi').includes(industrySearch.trim().toLocaleLowerCase('vi')));
  const last=benchmark.at(-1);
  const sector=sectors.some(s=>s.name===filter)?filter:'';
  const {rows:participants}=daily.participants;
  const job=useCloseJob(daily,working,settings,scope,feeds,membership,apiKey,async signal=>{
    const [{regimeReport},{saveRegime}]=await Promise.all([import('./regime-lab'),import('./regime-store')]);
    signal.throwIfAborted();
    saveRegime({quotes,report:regimeReport(benchmark,quotes)});
  });
  const frame={job,daily,report,scope,feeds,membership,day:last?market.asOf:'',demo,working,ready,apiKey};
  const stale=!demo&&(!last||isStaleSession(last.time)||!!report?.provisional);
  if (!last||benchmark.length<2) return <><section className="ov-start">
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
  </section><DailyControl {...frame}/><DailyPlan {...frame} {...{settings,onOpen,stale}}/></>;
  const prior=benchmark.at(-2)!;
  const change=prior.close>0?100*(last.close/prior.close-1):null;
  const {covered,above}=market.breadth50;
  return <div className="overview" onClick={e=>{
    if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey&&
      e.target instanceof Element&&e.target.closest('a[href^="#"]'))window.scrollTo(0,0);
  }}>
    <div className="ov-meta">
      <span><CalendarDays size={15}/> Phiên chốt <b>{formatVnSession(last.time)}</b></span>
      <span>{demo?'DEMO':feeds.VNINDEX.source} · {total}/{requested} mã khớp phiên</span>
      {!demo&&isStaleSession(last.time)&&<strong className="amber-text">Dữ liệu cũ · Quét lại trước khi sử dụng</strong>}
      {working&&<span role="status">Đang cập nhật…</span>}
      <a href="#scanner-summary">Tới Scanner <ArrowUpRight size={15}/></a>
    </div>
    <section className="market-strip" aria-label="Tóm tắt phiên">
      <div>
        <small>VNINDEX</small>
        <strong>{fmt(last.close,2)}</strong>
        {change!==null&&<span className={tint(change)}>{signed(change)}%</span>}
        {benchmark.length>=20&&<Spark values={benchmark.slice(-20).map(b=>b.close)}/>}
      </div>
      <div>
        <small>Xu hướng chỉ số</small>
        <strong>{regime?regimes[regime.regime]:'Thiếu mẫu'}</strong>
        {regime&&<span>{regime.score}/100</span>}
      </div>
      <div>
        <small>Độ rộng · {total} mã</small>
        <strong className="rise">↑ {up}</strong><span className="flat">→ {flat}</span><strong className="fall">↓ {down}</strong>
        {!!total&&<Split up={up} down={down} count={total}/>}
      </div>
      <div>
        <small>Trên MA50 · cùng lịch</small>
        <strong>{covered?fmt(100*above/covered,1)+'%':'—'}</strong>
        <span>{above}/{covered} mã</span>
      </div>
    </section>
    <div className="tabs daily-tabs" role="group" aria-label="Góc nhìn cuối phiên">
      {Object.entries({today:'Hôm nay làm gì',market:'Thị trường',opportunities:'Cơ hội mọi pha',radar:'Tín hiệu theo thị trường',research:'Nghiên cứu',all:'Xem toàn bộ'}).map(([k,label])=><button key={k} aria-pressed={section===k} onClick={()=>{
        if(location.hash.startsWith('#opportunities'))window.history.replaceState(history.state,'','#overview');
        setTarget('');switchTo(k);
      }}>{label}</button>)}
    </div>
    {!demo&&!working&&<ScreenBoundary><Suspense fallback={null}><PickRecorder index={benchmark} quotes={quotes} breadth50={market.breadth50} floor={minimum(liquidity)} actionable={data.actionable} {...{report,feeds,settings,demo}}/></Suspense></ScreenBoundary>}
    {section==='today'&&!working&&<ScreenBoundary><Suspense fallback={null}><HorizonBoard brief stale={stale} index={benchmark} quotes={quotes} breadth50={market.breadth50} floor={minimum(liquidity)} actionable={data.actionable} onOpen={onOpen} report={report} participants={daily.participants} demo={demo} analyses={finals??analyses} final={!!finals}/></Suspense></ScreenBoundary>}
    {today&&!working&&!stale&&report?.investment?.day===market.asOf&&<ScreenBoundary><Suspense fallback={null}>
      <PersonalDesk history={daily.book.saved} key={String(demo)+market.asOf} {...{quotes,settings,demo,feeds,onOpen}} index={benchmark} book={report.investment}/>
    </Suspense></ScreenBoundary>}
    <DailyControl {...frame}/>
    {active&&!demo&&!stale&&!working&&!job.running&&!!quotes.length&&<ScreenBoundary><Suspense fallback={null}>
      <AutoResearch day={market.asOf} research={daily.research} {...{quotes,feeds,membership,apiKey}}/>
    </Suspense></ScreenBoundary>}
    {today&&!working&&<ScreenBoundary><Suspense fallback={null}>
      <PositionAlerts {...{demo,feeds,settings,participants,report,membership}} asOf={market.asOf}/>
    </Suspense></ScreenBoundary>}
    {today&&!demo&&!working&&<ScreenBoundary><Suspense fallback={null}>
      <SessionDigest run={daily.run} report={report} analyses={analyses} participants={daily.participants} onOpen={onOpen}/>
    </Suspense></ScreenBoundary>}
    {section==='opportunities'&&!working&&<ScreenBoundary><Suspense fallback={<p>Đang mở bảng cơ hội…</p>}>
      <Opportunities key={market.asOf+target} index={benchmark} {...{target,quotes,feeds,settings,membership,demo,report,ready,onOpen,stale}}/>
    </Suspense></ScreenBoundary>}
    {section==='radar'&&!working&&<ScreenBoundary><Suspense fallback={null}>
      <Radar research={daily.research} index={benchmark} {...{quotes,feeds,settings,demo,report,ready,onOpen,stale}}/>
    </Suspense></ScreenBoundary>}
    {section==='research'&&<section className="ov-card"><h2>Đối chiếu quyết định</h2><p>{daily.book.status} · {daily.book.saved.length} phiên bản</p><a href="#scanner-list">Phễu Scanner</a> · <a href="#strategy-lab">Strategy Lab</a> · <a href="#desk">Nhật ký quyết định</a></section>}
    {charts&&!working&&<ScreenBoundary><Suspense fallback={null}><HorizonBoard index={benchmark} quotes={quotes} breadth50={market.breadth50} floor={minimum(liquidity)} actionable={data.actionable} onOpen={onOpen} report={report} participants={daily.participants} demo={demo} analyses={finals??analyses} final={!!finals}/></Suspense></ScreenBoundary>}
    {studies&&!working&&<ScreenBoundary><Suspense fallback={null}>
      {!stale&&<LongDesk key={market.asOf+String(demo)} {...{quotes,feeds,demo,settings,apiKey,report,onOpen}} day={market.asOf} index={benchmark} research={daily.research}/>}
      <EdgeLab {...{quotes,feeds,demo,settings,onOpen}} index={benchmark} history={daily.book.saved} parent={report?.investment?.parent}/>
      <section className="ov-card"><button className="button ghost" onClick={()=>{switchTo('radar');window.scrollTo(0,0);}}>Xem tín hiệu theo mã và ngành ↗</button> · So sánh 88 quy tắc qua năm trạng thái, kể cả mã thiếu mẫu.</section>
      <FamilyLab onBacktest={onFamilyBacktest} feeds={feeds} history={daily.book.saved}
        demo={demo} onOpen={onOpen} index={benchmark} quotes={quotes} settings={settings}
        breadth50={market.breadth50}/>
      <details className="ov-card family-baseline">
        <summary>Đối chứng độc lập · 3 chiến thuật nghiên cứu trên rổ hiện tại</summary>
        <RegimeLab index={benchmark} quotes={quotes} breadth50={market.breadth50} onOpen={onOpen}/>
      </details>
    </Suspense></ScreenBoundary>}
    {(charts||studies)&&!working&&<ScreenBoundary><Suspense fallback={null}>
      <ShortlistReplay index={benchmark} quotes={quotes} options={{floor:minimum(liquidity),history:daily.book.saved,scanHistory,costs:settings,demo}}/>
    </Suspense></ScreenBoundary>}
    {today&&!working&&<ScreenBoundary><Suspense fallback={null}><DailyConclusion book={daily.book} run={daily.run} {...{report,analyses,participants:daily.participants.rows,display:daily.participants.display,scope,finals,focus,feeds,settings,demo,onOpen}} asOf={market.asOf}/></Suspense></ScreenBoundary>}
    <div className="ov-grid">
      {charts&&<>
      <IndexChart key={last.time} bars={benchmark}/>
      <section className="ov-card ov-pulse">
        <div className="ov-head"><h2><Radio size={18}/> Nhịp thị trường</h2><a href="#scanner-health">Chi tiết <ArrowUpRight size={14}/></a></div>
        <div className="ov-regime">
          <div><span>Trạng thái VNINDEX</span><strong>{regime?regimes[regime.regime]:'Thiếu lịch sử hoặc CMF20'}</strong></div>
          {regime&&<div className="ov-meter" style={{'--score':regime.score+'%'} as React.CSSProperties}><b>{regime.score}<small>/100</small></b></div>}
        </div>
        {regime&&<p className="muted">{regime.reason}</p>}
        {report?.asOf===market.asOf&&report.marketObservation&&<p className="muted">Exposure {report.marketObservation.level}% · {settings.alphaExposure?'đang áp dụng theo chính sách':'chỉ báo quan sát'} · {report.marketObservation.reasons.join(' ')}</p>}
        <p className="muted">Trên MA50 · {market.breadth50.covered?(100*market.breadth50.above/market.breadth50.covered).toFixed(1)+'%':'—'}
          {' · '}phủ {market.breadth50.covered}/{market.requested} mã cùng lịch</p>
        <p className="muted">Biến động VNINDEX 20 phiên · {market.volatility?'phân vị '+market.volatility.pct.toFixed(0)+' trong '+market.volatility.n+' cửa sổ':'chưa đủ dữ liệu'}</p>
        <div className="ov-head"><h3>Độ rộng danh sách</h3><small>{total} mã</small></div>
        {total>0?<><Split up={up} down={down} count={total}/>
          <div className="ov-counts">{['Tăng','Đứng giá','Giảm'].map((label,i)=><div key={label}><b className={['rise','flat','fall'][i]}>{[up,flat,down][i]}</b>{label}</div>)}</div>
        </>:<p>Chưa có mã khớp hai phiên gần nhất.</p>}
        <div className="ov-note">So với đóng cửa phiên trước trong rổ quét.</div>
      </section>
      {impact&&<ScreenBoundary><MarketRead report={report} participants={participants} apiKey={apiKey} filter={liquidity} onFilter={onFilter} {...{active,feeds,scope,market,membership,demo,ready,onOpen}} liquidity={impact}/></ScreenBoundary>}
      <ScanStrip data={data} working={working}/>
      <div ref={watchRef} className="ov-book"><Watch filter={liquidity} onFilter={onFilter} {...{quotes,ready,working,sector}} onOpen={openWatchRow} relative={relative.asOf===market.asOf?relative:undefined} reset={()=>chooseSector('')}/></div>
      <section className="ov-card ov-sectors">
        <div className="ov-head"><h2><Layers3 size={18}/> Nhóm ngành</h2><a href="#money-flow">Dòng tiền <ArrowUpRight size={14}/></a></div>
        <p>Biến động bình quân trong rổ. Chọn ngành để lọc bảng giá.</p>
        {(sectors.length>8||industrySearch)&&<div className="ov-controls"><label><Search size={14}/>
          <input type="search" aria-label="Tìm ngành" placeholder="Tìm ngành" value={industrySearch} onChange={e=>setIndustrySearch(e.target.value)}/>
          <small>{industries.length}/{sectors.length}</small>
        </label></div>}
        <div className="ov-sector-list">
        {!!sectors.length&&!industries.length&&<p>Không tìm thấy ngành.</p>}
        {!sectors.length&&<p>Chưa có phân ngành cho các mã khớp phiên.</p>}
        {industries.map(s=><button key={s.name} aria-pressed={sector===s.name} onClick={()=>{
          chooseSector(sector===s.name?'':s.name);
          if(window.matchMedia('(max-width: 1050px)').matches)watchRef.current?.scrollIntoView({block:'start'});
        }}>
          <span>{s.name} <small>· {s.count} mã</small></span><b className={tint(s.change)}>{signed(s.change)}%</b>
          <Split {...s}/>
        </button>)}
        </div>
      </section>
      </>}
      {today&&<DailyPlan {...frame} {...{settings,onOpen,stale}}/>}
      {today&&impact&&<ScreenBoundary><Ideas feeds={feeds} key={String(demo)} {...{settings,scope,report,market,ready,onOpen,demo,working}} liquidity={impact}/></ScreenBoundary>}
    </div>
    {studies&&total>0&&!working&&<ScreenBoundary><Insights scanSymbols={scope} display={daily.participants.display} filter={liquidity} onFilter={onFilter} {...{apiKey,active,market,feeds,demo,membership,participants,ready,onOpen}} flow={data.flow}/></ScreenBoundary>}
    {excluded.length>0&&<details className="ov-missing"><summary>{excluded.length} mã ngoài thống kê · Thiếu dữ liệu hoặc lệch phiên</summary><p>{excluded.join(' · ')}</p></details>}
  </div>;
}
