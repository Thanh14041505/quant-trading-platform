import {sessionClose} from '../session-clock.mjs';
import {IntelligencePanel} from './IntelligencePanel';
import {useMemo,useState,type ReactNode} from 'react';
import {ArrowUpRight,ChartCandlestick} from 'lucide-react';
import type {Analysis,Feed,Settings} from '../model';
import {fmt,price} from '../model';
import {actorCoverage} from '../institutional/ParticipantSummary';
import type {ParticipantHistoryClient} from '../institutional/client';
import {participantHistory,type ParticipantActorWindow} from '../institutional/participant-history';
import type {ScanRelativeReport} from '../workspace/scan-relative';
import type {ScanPeerGroups} from '../workspace/scan-peer-groups';
import type {SectorContext} from '../workspace/sector-context';
import {SECTOR_WAVE_LABELS} from '../workspace/sector-wave';
import {FLOW_LABELS,type FlowTag} from './engine';
import {FRAME_NAMES,type FlowFrame} from './pack';
import {flowContinuity} from './continuity';
import {FLOW_PERSISTENCE_RULES,flowPersistence,type FlowPersistence} from './flow-persistence';
import {moneyFlowMatchedShares,type MatchedShare} from './matched-share';

const periods=[5,10,20] as const;
const stages={
  PERSISTENT:'Cầu duy trì',NEW:'Cầu mới xuất hiện',INCONSISTENT:'Dòng tiền chưa đồng thuận',
  DISTRIBUTION:'Áp lực bán kéo dài',FLAT:'Chưa thấy hướng rõ',MISSING:'Thiếu dữ liệu',
} as const;
type Stage=keyof typeof stages;
type Context=ReturnType<typeof flowContinuity>;
export type FlowParticipants=Pick<ParticipantHistoryClient,'issues'|'load'|'loading'|'ready'|'retryAt'|'rows'>;
const order:Stage[]=['PERSISTENT','NEW','INCONSISTENT','FLAT','DISTRIBUTION','MISSING'];
const labels: Record<Stage,string>={
  PERSISTENT:'Tín hiệu dương qua các cửa sổ và còn giữ khi bỏ phiên chi phối.',
  NEW:'Cầu lặp lại trong 5 phiên mới sau giai đoạn liền trước yếu hơn.',
  INCONSISTENT:'Kiểm tra độ tập trung, chiều giá và mức đồng thuận giữa các cửa sổ.',
  DISTRIBUTION:'Tín hiệu âm lặp lại qua hai nhóm 5 phiên liên tiếp.',
  FLAT:'Chênh lệch khối lượng theo hành vi giá chưa tạo hướng đủ rõ.',
  MISSING:'Cần thêm nến ngày khớp lịch và thanh khoản để đọc độ bền.',
};
const signed=(value:number|null|undefined,unit='%',digits=1)=>
  value==null?'—':`${value>0?'+':''}${fmt(value,digits)}${unit}`;
const score=(value:number|null|undefined)=>signed(value==null?null:value*100);
const date=(day:string|null|undefined)=>day?.split('-').reverse().join('/')??'—';
const billions=(v:number|null|undefined)=>v==null?'—':`${fmt(v/1e9,2)} tỷ`;
const color=(n:number|null|undefined)=>n==null||n===0?'muted':n>0?'positive':'negative';

export interface DeskRow {
  symbol:string;
  a:Analysis|undefined;
  flow:FlowPersistence;
  continuity:Context;
  matched:MatchedShare|undefined;
  typicalValue:number|null;
}

function StageLabel({stage}:{stage:Stage}) {
  return <span className="mfd-stage" data-stage={stage}>{stages[stage]}</span>;
}

function Attribution({name,read}:{name:string;read:ParticipantActorWindow|undefined}) {
  return <div>
    <strong>{name}</strong>
    {read?<><span>{actorCoverage(read)} · {read.covered}/{read.expected} phiên</span>
      <small>{read.covered>0?`${read.buy} mua · ${read.sell} bán · ${read.zero} cân bằng`:'Chưa có phiên được báo cáo'}
        {read.latestSource&&` · ${read.latestSource.source}`}{read.latest&&` · ${date(read.latest)}`}</small></>:
      <span>Chưa có số cùng phiên đối chiếu.</span>}
  </div>;
}

function SelectedRead({row,participants,coverage,minValue,onOpen,client,day}:{
  row:DeskRow;participants?:ReturnType<typeof participantHistory>['bySymbol'][string]['windows'][5];
  coverage:{covered:number;expected:number};minValue:number;onOpen:(s:string)=>void;
  client?:FlowParticipants;day:string|null;
}) {
  const {flow,continuity,matched,a}=row;
  const ten=flow.windows[10];
  const reversal=flow.upDown10?.upShare;
  const conflict=periods.filter(period=>{
    const proxy=flow.windows[period].score;
    const change=continuity.horizons[period].market?.read.stockReturnPct;
    return proxy!=null&&change!=null&&((proxy>=.05&&change<0)||(proxy<=-.05&&change>0));
  });
  const againstTurnover=ten.score!=null&&reversal!=null&&((ten.score>=.05&&reversal<.45)||(ten.score<=-.05&&reversal>.55));
  const onePrint=flow.reason==='DOMINANT_SESSION';
  const olderBreadth=flow.stage==='INCONSISTENT'&&flow.windows[5].score!=null&&flow.windows[5].score>=.1
    &&flow.prior5.score!=null&&flow.prior5.score>.05&&flow.prior10.positive<FLOW_PERSISTENCE_RULES.evidence10;
  const exactTicket=!!a && flow.asOf!=null && a.feed.sessionDate===flow.asOf;
  const ticket=exactTicket?a.ticket:null;
  return <section className="panel mfd-evidence" id="money-flow-evidence" aria-label={`Bằng chứng dòng tiền ${row.symbol}`}>
    <header><div><h2>{row.symbol} <span>{continuity.industry?.name??'Chưa phân ngành'}</span></h2>
      <StageLabel stage={flow.stage}/></div>
      {a&&<button className="button ghost" onClick={()=>onOpen(row.symbol)}><ChartCandlestick size={16}/> Mở chart và kế hoạch</button>}</header>
    <p>{labels[flow.stage]} {onePrint&&<b className="amber-text">Một phiên đóng góp quá 55% của một chiều.</b>}
      {olderBreadth&&` Trong 10 phiên cũ hơn chỉ có ${flow.prior10.positive}/10 phiên đóng cao trong biên, cần ít nhất ${FLOW_PERSISTENCE_RULES.evidence10}.`}</p>
    {(conflict.length>0||againstTurnover)&&<p className="amber-text">{conflict.length>0&&
      `Chỉ số và chiều giá đóng cửa trái hướng ở kỳ ${conflict.join('/')} phiên. `}
      {againstTurnover&&'GTGD theo chiều đóng cửa 10 phiên cũng lệch với chỉ số.'}</p>}
    <div className="mfd-evidence-grid">
      <div><h3>Độ bền của cầu</h3>
        <div className="table-scroll"><table><thead><tr><th>Cửa sổ</th><th>Chỉ số</th><th>Phiên +/−</th><th>Có giao dịch</th><th>Phiên chi phối</th><th>Bỏ phiên đó</th></tr></thead><tbody>
          {[...periods.map(p=>({name:`${p} phiên mới`,read:flow.windows[p]})),
            {name:'5 phiên liền trước',read:flow.prior5},{name:'10 phiên cũ hơn',read:flow.prior10}].map(({name,read})=>
            <tr key={name}><th scope="row">{name}</th><td className={color(read.score)}>{score(read.score)}</td>
            <td>{read.positive} / {read.negative}</td><td>{read.traded}/{read.expected}</td>
            <td>{read.dominantDay?date(read.dominantDay):'—'}<small>Tỷ lệ đóng góp +/− {read.positiveDominantShare==null?'—':fmt(100*read.positiveDominantShare,0)+'%'} / {read.negativeDominantShare==null?'—':fmt(100*read.negativeDominantShare,0)+'%'}</small></td>
            <td className={color(read.withoutDominantScore)}>{score(read.withoutDominantScore)}</td></tr>)}
        </tbody></table></div>
        <p>GTGD xấp xỉ các phiên giá tăng / giảm trong 10 phiên <b>{billions(flow.upDown10?.up)} / {billions(flow.upDown10?.down)}</b>.</p>
      </div>
      <div><h3>GTGD khớp lệnh</h3>
        {matched?<><p><b>{billions(matched.dailyAverage)}/phiên</b> · {signed(matched.dailyAverageChangePct)} so với 5 phiên liền trước.</p>
          <p>Tỷ trọng <b>{fmt(matched.sharePct,2)}%</b> · thay đổi <b className={color(matched.deltaPp)}>{signed(matched.deltaPp,' đpt',2)}</b>.
            {' '}{matched.aboveBaseline}/5 phiên vượt trung vị tỷ trọng cũ.</p>
          <p>Bỏ phiên tỷ trọng cao nhất {date(matched.peakDay)}, thay đổi còn <b>{signed(matched.exPeakDeltaPp,' đpt',2)}</b>.</p></>:
          <p>Chưa có đủ GTGD khớp lệnh cùng 10 phiên để so tỷ trọng.</p>}
        <small>VNDirect · cùng mẫu {coverage.covered}/{coverage.expected} mã, loại thỏa thuận.</small>
        <h3>Sức mạnh giá</h3>
        <p>{periods.map(period=>{
          const lens=continuity.horizons[period];
          return <span className="mfd-lens" key={period}>{period} phiên <b>{signed(lens.market?.read.stockReturnPct)}</b> giá · <b>{signed(lens.market?.read.excessPp,' đpt')}</b> so rổ · <b>{signed(lens.industry?.read.excessPp,' đpt')}</b> so ngành
            {lens.industry&&` (${lens.industry.peers} mã)`}</span>;
        })}</p>
        {continuity.industryWave&&<p>{SECTOR_WAVE_LABELS[continuity.industryWave.phase]} · {continuity.industryWave.reason}</p>}
        {continuity.capWave&&<p>{continuity.capWave.name} · {SECTOR_WAVE_LABELS[continuity.capWave.phase]}</p>}
      </div>
      <div><h3>Ngoại &amp; tự doanh · 5 phiên</h3>
        <div className="mfd-attribution"><Attribution name="Khối ngoại" read={participants?.foreign}/>
          <Attribution name="Tự doanh" read={participants?.proprietary}/></div>
        {client&&day&&<button type="button" className="button subtle" disabled={!client.ready||client.loading||Boolean(client.retryAt)}
          onClick={()=>void client.load([row.symbol],day)}>{client.loading?'Đang cập nhật…':`Cập nhật ${row.symbol} theo nguồn`}</button>}
        {client?.issues.some(issue=>issue.startsWith(row.symbol+' ·')||issue.startsWith('Nguồn giới hạn'))&&
          <p role="status">{client.issues.filter(issue=>issue.startsWith(row.symbol+' ·')||issue.startsWith('Nguồn giới hạn')).join(' · ')}</p>}
        <p><a href="#institutional">Mở Ngoại &amp; tự doanh <ArrowUpRight size={13}/></a></p>
      </div>
      <div><h3>Kế hoạch Scanner</h3>
        {exactTicket?<><p><b>{a.action}</b> · {a.reason}</p>
          {ticket&&ticket.state!=='INVALIDATED'&&ticket.state!=='TARGET_PASSED'&&
            <p>Vùng tham chiếu {price(ticket.low)}–{price(ticket.high)} · trần theo R:R {price(Math.min(ticket.high,ticket.maxBuyPrice))} · SL {price(ticket.sl)} · TP1 {price(ticket.tp1)} nghìn VNĐ.</p>}</>:
          <p>Chưa có phân tích Scanner cùng phiên.</p>}
        {minValue>0&&row.typicalValue!=null&&row.typicalValue<minValue&&<p className="amber-text">GTGD xấp xỉ 20 phiên dưới ngưỡng thanh khoản Scanner.</p>}
      </div>
    </div>
  </section>;
}

export function FlowDesk({analyses,feeds,scope,settings,demo,working,paused,pending,onPause,onResume,onOpen,sectorContext,scan,peers,participants,renderResearch}:{
  analyses:Analysis[];feeds:Record<string,Feed>;scope:readonly string[];settings:Settings;demo:boolean;working:boolean;paused:boolean;pending:number;
  onPause:()=>void;onResume:()=>void;onOpen:(s:string)=>void;sectorContext:Pick<SectorContext,'membership'|'industryError'|'wave'|'bySymbol'>;
  scan:ScanRelativeReport;peers:ScanPeerGroups;participants?:FlowParticipants;
  renderResearch:(a:Analysis,frame:FlowFrame)=>ReactNode;
}) {
  const [query,setQuery]=useState(''),[sector,setSector]=useState('all'),[stage,setStage]=useState<Stage|'all'>('all');
  const [focus,setFocus]=useState(''),[frame,setFrame]=useState<FlowFrame>('D60'),[tag,setTag]=useState<FlowTag|'all'>('all');
  const [personal,setPersonal]=useState(()=>typeof localStorage==='undefined'?'':localStorage.getItem('mf.personal')||'');
  const [onlyPersonal,setOnlyPersonal]=useState(false),[onlyLiquid,setOnlyLiquid]=useState(false),[limit,setLimit]=useState(20);
  const days=scan.horizonCoverage[20].sessions.length?scan.horizonCoverage[20].sessions:scan.sessions;
  const day=days.at(-1)??null;
  const clock=day?sessionClose(day):0;
  const minValue=settings.minValue*1e6;
  const matched=useMemo(()=>moneyFlowMatchedShares(demo?{}:feeds,scope,days),[demo,feeds,scope,days]);
  const all=useMemo(()=>{
    const analyzed=new Map(analyses.map(a=>[a.row.symbol,a]));
    const candidates=[...new Set(scope)].filter(symbol=>symbol!=='VNINDEX'&&symbol!=='VN30');
    return candidates.map(symbol=>{
      const candidate=feeds[symbol];
      const feed=candidate&&/DEMO/i.test(candidate.source)===demo?candidate:undefined;
      const a=feed?analyzed.get(symbol):undefined;
      const flow=flowPersistence(feed,days,clock);
      const at=day?Date.parse(day+'T12:00:00+07:00')/1000:0;
      const continuity=flowContinuity({symbol,asOf:at,scan,peerGroups:peers,sectorContext});
      const total=flow.windows[20].turnover;
      const typicalValue=total==null?null:total/20;
      return {symbol,a,flow,continuity,matched:matched.bySymbol[symbol],typicalValue};
    }).sort((a,b)=>order.indexOf(a.flow.stage)-order.indexOf(b.flow.stage)
      || Number((b.typicalValue??0)>=minValue)-Number((a.typicalValue??0)>=minValue)
      || (b.flow.windows[10].score??-Infinity)-(a.flow.windows[10].score??-Infinity)
      || a.symbol.localeCompare(b.symbol));
  },[analyses,feeds,scope,demo,days,day,clock,scan,peers,sectorContext,matched,minValue]);
  const sectors=[...new Map(all.flatMap(row=>row.continuity.industry?[[row.continuity.industry.id,row.continuity.industry] as const]:[])).values()]
    .sort((a,b)=>a.name.localeCompare(b.name,'vi'));
  const visibleSector=sectors.some(group=>group.id===sector)?sector:'all';
  const personalSet=new Set(personal.toUpperCase().split(/[\s,;]+/).filter(Boolean));
  const filtered=all.filter(row=>(visibleSector==='all'||row.continuity.industry?.id===visibleSector)
    &&(!onlyPersonal||personalSet.has(row.symbol))&&(!onlyLiquid||(row.typicalValue!=null&&row.typicalValue>=minValue))
    &&row.symbol.includes(query.trim().toUpperCase())&&(tag==='all'||row.a?.moneyFlow.reads[frame].tags.includes(tag)));
  const rows=stage==='all'?filtered:filtered.filter(row=>row.flow.stage===stage);
  const selected=rows.find(row=>row.symbol===focus)??rows[0];
  const leaders=rows.filter(row=>['PERSISTENT','NEW'].includes(row.flow.stage)&&row.typicalValue!=null&&row.typicalValue>=minValue).slice(0,5);
  const chosen=selected?.symbol;
  const participantRows=participants?.rows;
  const reported=useMemo(()=>!demo&&chosen&&day&&participantRows?.length
    ? participantHistory({symbols:[chosen],rows:participantRows,calendar:days,asOf:day}).bySymbol[chosen]?.windows[5]
    : undefined,[demo,chosen,day,participantRows,days]);

  return <div className="mfd">
    <section className="panel mfd-overview">
      <header><div><h2>Độ bền dòng tiền</h2>
        <p>Dấu hiệu cầu từ OHLCV · GTGD khớp lệnh · sức mạnh so rổ và ngành</p></div>
        <button className="button subtle" onClick={paused?onResume:onPause}>{paused?'Tiếp tục phân tích':'Tạm dừng phân tích'}</button></header>
      <p role="status">{demo?'DEMO · ':''}{day?`Nến chốt ${date(day)} · lịch ${scan.calendarSource==='VNINDEX'?'VNINDEX':'từ rổ quét'}`:'Chưa có lịch phiên chung · quét giá từ T+ Scanner.'}
        {' '}· {all.filter(row=>row.flow.stage!=='MISSING').length}/{all.length} mã đủ đọc độ bền{working?` · đang phân tích ${pending} mã`:''}.</p>
      {paused&&<p>Các nhóm đang chạy được hoàn tất. Dữ liệu giá đã tải vẫn dùng được.</p>}
      <div className="mfd-filters">
        <button type="button" className="button subtle" onClick={()=>document.getElementById('flow-ranking')?.scrollIntoView({block:'start'})}>
          Bảng xếp hạng · {rows.length} mã ↓
        </button>
        <label>Mã <input value={query} onChange={e=>{setQuery(e.target.value);setLimit(20);}} placeholder="Tìm mã…" aria-label="Tìm mã Money Flow"/></label>
        <label>Ngành <select value={visibleSector} onChange={e=>{setSector(e.target.value);setLimit(20);}} aria-label="Lọc ngành Money Flow"><option value="all">Tất cả ngành</option>
          {sectors.map(group=><option key={group.id} value={group.id}>{group.name}</option>)}</select></label>
        <label className="mfd-check"><input type="checkbox" checked={onlyLiquid} onChange={e=>{setOnlyLiquid(e.target.checked);setLimit(20);}}/> Đủ thanh khoản Scanner</label>
        {(query||sector!=='all'||stage!=='all'||tag!=='all'||onlyPersonal||onlyLiquid)&&
          <button type="button" className="button ghost" onClick={()=>{
            setQuery('');setSector('all');setStage('all');setTag('all');
            setOnlyPersonal(false);setOnlyLiquid(false);setLimit(20);
          }}>Xóa bộ lọc</button>}
      </div>
      <div className="mfd-stages" aria-label="Lọc độ bền dòng tiền">
        <button type="button" aria-pressed={stage==='all'} onClick={()=>{setStage('all');setLimit(20);}}>Tất cả <b>{filtered.length}</b></button>
        {order.map(key=><button type="button" key={key} aria-pressed={stage===key}
          onClick={()=>{setStage(key);setLimit(20);}}>{stages[key]} <b>{filtered.filter(row=>row.flow.stage===key).length}</b></button>)}
      </div>
      {sectorContext.industryError&&<p>{sectorContext.industryError}</p>}
      <details><summary>Bộ lọc bổ sung</summary><div className="mfd-filters">
        <label>Khung hành vi <select aria-label="Khung Money Flow" value={frame} onChange={e=>{setFrame(e.target.value as FlowFrame);setLimit(20);}}>
          {Object.entries(FRAME_NAMES).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
        <label>Hành vi <select aria-label="Lọc hành vi" value={tag} onChange={e=>{setTag(e.target.value as FlowTag|'all');setLimit(20);}}>
          <option value="all">Tất cả hành vi</option>{Object.entries(FLOW_LABELS).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
        <label>Danh sách cá nhân <input aria-label="Danh sách Money Flow cá nhân" value={personal} placeholder="FPT, HPG, MBB"
          onChange={e=>{setPersonal(e.target.value);setLimit(20);try{localStorage.setItem('mf.personal',e.target.value);}catch{}}}/></label>
        <label className="mfd-check"><input type="checkbox" checked={onlyPersonal} onChange={e=>{setOnlyPersonal(e.target.checked);setLimit(20);}}/> Chỉ danh sách cá nhân</label>
      </div></details>
      <details><summary>Cách đọc dòng tiền</summary>
        <p>Chỉ số 5/10/20 lấy vị trí đóng trong biên nến nhân với GTGD xấp xỉ đóng cửa × khối lượng, rồi chia tổng GTGD xấp xỉ. Một phiên gap giảm có thể vẫn đóng gần đỉnh nến. Xem thêm GTGD theo chiều đóng cửa và giá so rổ để nhận ra trường hợp trái chiều.</p>
        <p>Độ bền xét hai nhóm 5 phiên độc lập, 10 phiên cũ hơn, số ngày có giao dịch và mức chi phối của phiên lớn nhất. Trong mỗi nhóm 5 phiên, cần ít nhất 3 nến đóng ở 40% trên cùng mỗi nến. Một phiên đóng góp quá 55% vào chiều dương làm yếu bằng chứng. Ngưỡng thử nghiệm dùng để lọc cơ hội nghiên cứu.</p>
        <p>Sức mạnh giá lấy cùng lịch phiên và loại chính mã đang xem khỏi nhóm so sánh. Giá trị giao dịch đo mức hoạt động. Dấu hiệu cầu và độ bền dựa trên OHLCV.</p>
      </details>
    </section>
    <IntelligencePanel all={all} rows={rows} feeds={feeds} days={days} actors={participantRows} demo={demo}
      onSector={id=>{setSector(id);setLimit(20);setQuery('');setStage('all');}}
      onPick={s=>{setFocus(s);document.getElementById('money-flow-evidence')?.scrollIntoView({block:'start'});}}/>
    {leaders.length>0&&<section className="panel mfd-leaders"><h2>Ưu tiên theo dõi · {leaders.length} mã</h2>
      <div>{leaders.map(row=><button type="button" key={row.symbol} aria-pressed={row.symbol===chosen}
        onClick={()=>setFocus(row.symbol)}><b>{row.symbol}</b><StageLabel stage={row.flow.stage}/><small>
          {row.continuity.industry?.name??'Chưa phân ngành'} · 10 phiên {score(row.flow.windows[10].score)}
        </small></button>)}</div>
    </section>}
    {selected&&<SelectedRead row={selected} participants={reported} coverage={matched} minValue={minValue} onOpen={onOpen} client={demo?undefined:participants} day={day}/>}
    <section className="panel mfd-ranking" id="flow-ranking">
      <div className="ws-inline"><h2>Bảng xếp hạng dòng tiền</h2>
        <button className="button subtle" onClick={e=>e.currentTarget.closest('.mfd')?.scrollIntoView()}>Về bộ lọc ↑</button>
      </div>
      <div className="table-scroll"><table><thead><tr><th>Mã / ngành</th><th>Dấu hiệu cầu · 5/10/20</th>
        <th>GTGD khớp lệnh</th><th>Giá so rổ / ngành · 10 phiên</th><th>Scanner</th></tr></thead><tbody>
      {rows.slice(0,limit).map(row=>{
        const ten=row.continuity.horizons[10];
        return <tr key={row.symbol} className={row.symbol===chosen?'mf-selected':''}>
          <td><button type="button" className="ticker" aria-pressed={row.symbol===chosen} onClick={()=>{
            setFocus(row.symbol);
            document.getElementById('money-flow-evidence')?.scrollIntoView({block:'start'});
          }}>{row.symbol}</button>
            <small>{row.continuity.industry?.name??'Chưa phân ngành'}</small></td>
          <td><StageLabel stage={row.flow.stage}/><small>{periods.map(period=>
            <span key={period} className={color(row.flow.windows[period].score)}>{score(row.flow.windows[period].score)} </span>)}</small></td>
          <td>{row.matched?billions(row.matched.dailyAverage)+'/phiên':'—'}<small>{row.matched&&`Tỷ trọng ${signed(row.matched.deltaPp,' đpt',2)} · ${row.matched.aboveBaseline}/5 phiên`}</small></td>
          <td>{signed(ten.market?.read.excessPp,' đpt')} / {signed(ten.industry?.read.excessPp,' đpt')}<small>{ten.industry&&`${ten.industry.peers} mã cùng ngành`}</small></td>
          <td>{row.a&&row.a.feed.sessionDate===day?row.a.action:'—'}</td>
        </tr>;
      })}
      </tbody></table></div>
      {!rows.length&&<p>Chưa có mã trong phạm vi lọc.</p>}
      <footer>{Math.min(limit,rows.length)}/{rows.length} mã {rows.length>limit&&<button type="button" className="button subtle" onClick={()=>setLimit(limit+20)}>Xem thêm 20 mã</button>}</footer>
    </section>
    {selected?.a&&<details className="panel mfd-research"><summary>Nghiên cứu cấu trúc và hậu kiểm · {selected.symbol}</summary>
      {renderResearch(selected.a,frame)}
    </details>}
  </div>;
}
