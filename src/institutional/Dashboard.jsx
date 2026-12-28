import {displayHistory,billions} from './display';
import React,{useEffect,useMemo,useState} from 'react';
import {readRecord} from '../hold/storage.mjs';
import {tradingIndustryMembership as industryMembership} from '../workspace/industries';
import {closedDaily} from '../money-flow/pack';
import {hypotheses,hypothesisStudy} from './study.mjs';
import {PARTICIPANT_PERIODS,participantCalendar} from './participant-history';
import {PARTICIPANT_GROUP_LABELS,ParticipantMatrix} from './ParticipantMatrix';
import './dashboard.css';

const SIGNED = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3,signDisplay:'exceptZero'});
const LOCAL_TIME = new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const PER_PAGE=24;
const NO_ROWS=[];
const SOURCE_STATUS={complete:'Đã tra',partial:'Trả một phần'};
const ACTORS=[['foreign','f','Ngoại · VNDirect'],['proprietary','p','Tự doanh']];
const SOURCE_BY_SIDE={f:'VNDirect',p:'CafeF + CRQuant'};
const FOREIGN_REFERENCE='https://api-finfo.vndirect.com.vn/v4/foreigns?q=code%3AVIC%7EtradingDate%3A2026-11-25&sort=tradingDate%3Adesc&page=1&size=12';
const PROPRIETARY_REFERENCE='https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/GDTuDoanh.ashx?Symbol=FPT&StartDate=11%2F25%2F2026&EndDate=12%2F04%2F2026&PageIndex=1&PageSize=12';
const SUPPLEMENT_REFERENCE='https://crtrading.io.vn/#institutional-flow';
const RAW_HYPOTHESES=hypotheses.filter(name=>name!=='Early Accumulation');
function delta(value) {
 if(!Number.isFinite(value))return '—';
 if(value!==0&&Math.abs(value)<.001)return `${value>0?'+':'−'}<0,001`;
 return SIGNED.format(value);
}

const pct=v=>Number.isFinite(v)?delta(v*100)+'%':'—';
const tone=v=>v>0?'positive':v<0?'negative':undefined;
const prettyDate=day=>day?.split('-').reverse().join('/')??'—';
const finiteTime=value=>Number.isFinite(value)&&value>0&&value<8.64e15;
const eligibleCode=code=>/^[A-Z][A-Z0-9]{1,7}$/.test(code)&&code!=='VNINDEX'&&code!=='VN30';
const symbolsOf=values=>[...new Set(values.map(s=>s.trim().toUpperCase()).filter(eligibleCode))];

function Sessions({dates}) {
 if(!dates?.length)return '—';
 const from=dates[0],to=dates.at(-1);
 return from===to?<time dateTime={to}>{prettyDate(to)}</time>:<><time dateTime={from}>{prettyDate(from)}</time> → <time dateTime={to}>{prettyDate(to)}</time></>;
}

function NetValue({actor,aggregate=false}) {
 const {net,observedNet,covered,expected}=actor;
 return <>
  <strong className={tone(net)}>{billions(net)}</strong>
  <small>{covered}/{expected} {aggregate?'lượt mã theo phiên':'phiên'} có số liệu</small>
  {net==null&&observedNet!=null&&<small>Tạm cộng phần có số {billions(observedNet)} tỷ</small>}
 </>;
}

function GroupLabel({group, previous}) {
 return <>
  <span className="participant-group-label" data-group={group}>{PARTICIPANT_GROUP_LABELS[group]}</span>
  {previous&&previous!==group&&<small>Kỳ trước {PARTICIPANT_GROUP_LABELS[previous]}</small>}
 </>;
}

function lag(calendar,latest,asOf) {
 const start=calendar.indexOf(latest),end=calendar.indexOf(asOf);
 return start>=0&&end>=start?end-start:null;
}

function Publisher({stats,report,side,calendar,asOf,overall=false}) {
 const latest=stats.latest;
 const gap=lag(calendar,latest,asOf);
 const point=stats.latestSource;
 const collected=point?.fetchedAt;
 const expected=SOURCE_BY_SIDE[side];
 const source=point?.source??(latest?'Bản lưu cũ · chưa ghi nguồn theo phiên':report?.source??expected);
 return <>
  <small>Phiên gần nhất có số {prettyDate(latest)}{gap!=null&&` · cách mốc ${gap} phiên`}{overall&&' · trong rổ'}</small>
  {!overall&&<small>{source}{finiteTime(collected)&&` · lấy lúc ${LOCAL_TIME.format(collected)}`}
   {finiteTime(point?.publishedAt)?` · công bố ${LOCAL_TIME.format(point.publishedAt)}`:latest?' · chưa có giờ công bố':''}</small>}
  {!overall&&report&&<small>{report.source??expected} · {SOURCE_STATUS[report.status]??(report.fetchedAt!=null?'Nguồn chưa có dòng hợp lệ':'Chưa lấy được dữ liệu')} · {report.rows}/{report.requested} dòng nguồn
   {report.from&&report.to&&<> · <Sessions dates={[report.from,report.to]}/></>}
   {finiteTime(report.fetchedAt)&&report.fetchedAt!==collected&&` · kiểm tra lúc ${LOCAL_TIME.format(report.fetchedAt)}`}</small>}
  {!overall&&side==='p'&&report?.crtAdded>0&&<small>CRQuant bổ sung {report.crtAdded} phiên trong lượt tra này.</small>}
 </>;
}

function Detail({symbol,reading,raw,dates,calendar,asOf,coverage,analysis,onOpen}) {
 return <section className="participant-detail" aria-label={`Chi tiết ${symbol}`}>
  <div className="participant-panel-head"><div><h3>{symbol} · <Sessions dates={dates}/></h3><p>Số ròng và độ phủ trên cùng lịch VNINDEX.</p></div>
   {analysis&&onOpen&&<button type="button" className="button ghost" onClick={()=>onOpen(symbol)}>Mở chart &amp; ticket</button>}
  </div>
  <div className="participant-actors">
   {ACTORS.map(([key,side,label])=>{
    const stats=reading[key];
    return <article className="participant-actor" key={key}><h4>{label}</h4>
     <NetValue actor={stats}/>
     <small>{stats.buy} mua · {stats.sell} bán · {stats.zero} bằng 0</small>
     {stats.change!=null&&<small>So kỳ liền trước {billions(stats.change)} tỷ · kỳ trước {billions(stats.previousNet)} tỷ</small>}
     {stats.sourceCovered!=null&&stats.covered>stats.sourceCovered&&<small>{stats.covered-stats.sourceCovered} phiên từ bản lưu cũ, thiếu dấu giờ nguồn.</small>}
     <Publisher stats={stats} report={coverage?.[side]} side={side} calendar={calendar} asOf={asOf}/>
    </article>;
   })}
  </div>
  <details className="participant-daily"><summary>Giá trị từng phiên · tỷ đồng</summary>
   <div className="table-scroll"><table><thead><tr><th scope="col">Phiên</th><th scope="col">Ngoại · VNDirect</th><th scope="col">Tự doanh và nguồn</th></tr></thead>
    <tbody>{[...dates].reverse().map(date=>{
     const item=raw.get(date);
     return <tr key={date}><th scope="row"><time dateTime={date}>{prettyDate(date)}</time></th>
      <td className={tone(item?.f)}>{billions(item?.f)}</td><td className={tone(item?.p)}>{billions(item?.p)}{item?.pSource?.source&&<small>{item.pSource.source}</small>}</td></tr>;
    })}</tbody>
   </table></div>
   <p>Dấu — là thiếu số liệu. Giá trị 0 là số ròng nguồn ghi nhận.</p>
  </details>
 </section>;
}

function SectorFlows({sectors,period}) {
 return <details className="participant-daily"><summary>Phân nhóm theo ngành · {sectors.length} ngành</summary>
  {!sectors.length?<p>Chưa ghép được phân ngành cho rổ đang xem.</p>:<div className="table-scroll"><table>
   <thead><tr><th scope="col">Ngành</th><th scope="col">Ngoại · VNDirect (tỷ đồng)</th><th scope="col">Tự doanh (tỷ đồng)</th><th scope="col">Nhóm</th></tr></thead>
   <tbody>{sectors.map(sector=>{
    const {foreign,proprietary,group,previousGroup}=sector.windows[period];
    return <tr key={sector.id}><th scope="row">{sector.name}</th><td><NetValue actor={foreign} aggregate/></td><td><NetValue actor={proprietary} aggregate/></td><td><GroupLabel group={group} previous={previousGroup}/></td></tr>;
   })}</tbody>
  </table></div>}
 </details>;
}

function HypothesisPanel({symbol,raw,feed,benchmark,calendar,asOf,period}) {
 const [rule,setRule]=useState(RAW_HYPOTHESES[0]),[test,setTest]=useState(null),[cost,setCost]=useState(40);
 useEffect(()=>{setTest(null);},[symbol,asOf,period,rule,cost,raw,feed,benchmark]);
 const canRun=asOf&&calendar.length&&feed?.candles?.length&&benchmark?.candles?.length;
 const study=()=>{
  const scoped=[...raw.values()].map(row=>({...row,v:null}));
  setTest(hypothesisStudy(scoped,calendar,closedDaily(feed.candles,feed.fetchedAt),closedDaily(benchmark.candles,benchmark.fetchedAt),period,rule,asOf,cost));
 };
 return <details className="participant-daily"><summary>Hậu kiểm giả thuyết · {symbol}</summary>
  <p>Mô phỏng giả định biết số ròng trước giờ mở cửa phiên sau. Kết quả chia theo thời gian 70/30, đo lợi suất sau chi phí đến lúc đóng phiên thứ năm.</p>
  <div className="participant-controls">
   <label>Giả thuyết<select value={rule} onChange={event=>setRule(event.target.value)}>{RAW_HYPOTHESES.map(h=><option key={h}>{h}</option>)}</select></label>
   <label>Chi phí hai chiều (bp)<input type="number" min="0" value={cost} onChange={event=>setCost(Math.max(0,+event.target.value))}/></label>
   <button type="button" className="button ghost" disabled={!canRun} onClick={study}>Kiểm định 5 phiên</button>
  </div>
  {!canRun&&<p>Cần OHLCV thật của mã và VNINDEX.</p>}
  {test&&<><p>Mốc chia {prettyDate(test.cut)}</p>{[['70% đầu',test.first],['30% sau',test.test]].map(([label,out])=><p key={label}>{label} · {out.count} lệnh · ròng trung bình {pct(out.mean)} · đối chứng {out.baselineN} lần / {pct(out.baseline)}.</p>)}</>}
 </details>;
}

function RankList({label,rows,resolveName}) {
 return <section><h4>{label}</h4>
  {rows.length?<ol className="participant-rank-list">{rows.slice(0,10).map(({symbol,rank,net})=><li key={symbol}>
   <span>{rank}. {resolveName(symbol)}</span><b className={tone(net)}>{billions(net)} tỷ</b>
  </li>)}</ol>:<p className="participant-muted">Chưa có mẫu đủ số liệu ở chiều này.</p>}
 </section>;
}

function Rankings({history,window}) {
 const [actor,setActor]=useState('foreign'),[level,setLevel]=useState('symbol');
 const rankings=(level==='sector'?window.sectorRankings:window.rankings)[actor];
 const names=useMemo(()=>new Map(history.sectors.map(sector=>[sector.id,sector.name])),[history.sectors]);
 const resolveName=symbol=>level==='sector'?names.get(symbol)??symbol:symbol;
 const changeRows=[...rankings.changes.filter(row=>row.delta>0).slice(0,5),
  ...rankings.changes.filter(row=>row.delta<0).slice(-5).reverse()];
 return <details className="participant-daily"><summary>Xếp hạng mua, bán và đổi hạng</summary>
  <div className="participant-controls">
  <label>Khối<select value={actor} onChange={event=>setActor(event.target.value)}><option value="foreign">Khối ngoại · VNDirect</option><option value="proprietary">Tự doanh</option></select></label>
   <label>Đơn vị xếp hạng<select value={level} onChange={event=>setLevel(event.target.value)}><option value="symbol">Mã</option><option value="sector">Ngành</option></select></label>
  </div>
  <p>Đủ dữ liệu kỳ này {rankings.currentEligible}/{level==='sector'?history.sectors.length:history.scope.symbols.length} · có thể so hai kỳ {rankings.matched}.</p>
  <div className="participant-actors"><RankList label="Mua ròng cao nhất" rows={rankings.buyers} resolveName={resolveName}/>
   <RankList label="Bán ròng cao nhất" rows={rankings.sellers} resolveName={resolveName}/></div>
  <p>Đổi hạng theo giá trị ròng trên cùng mẫu đủ dữ liệu ở cả hai kỳ.</p>
  <div className="table-scroll"><table><thead><tr><th scope="col">Tên</th><th scope="col">Hạng trước → nay</th><th scope="col">Dịch hạng</th><th scope="col">Ròng trước → nay · tỷ</th></tr></thead>
   <tbody>{changeRows.map(row=><tr key={row.symbol}>
    <th scope="row">{resolveName(row.symbol)}</th><td>{row.previousRank} → {row.currentRank}</td><td className={tone(row.delta)}>{delta(row.delta)}</td><td>{billions(row.previousNet)} → {billions(row.currentNet)}</td>
   </tr>)}</tbody></table></div>
  {!changeRows.length&&<p className="participant-muted">{rankings.matched?'Chưa có thay đổi hạng trong mẫu so được.':'Chưa có mẫu chung giữa hai kỳ.'}</p>}
 </details>;
}

function LiveInstitutional({feeds,analyses,onOpen,scope,industries,participants}) {
 const {rows,coverage,benchmark,ready,loading,progress,issues,retryAt,load,stop}=participants;
 const canLoad=ready&&!loading&&retryAt==null;
 const [catalog,setCatalog]=useState({});
 useEffect(()=>{
  if(industries)return;
  let active=true;
  void readRecord('industry-catalog').then(value=>{if(active)setCatalog(industryMembership(value?.rows??[],'2').map);}).catch(()=>{});
  return()=>{active=false;};
 },[industries]);
 const [filterText,setFilterText]=useState('');
 const [query,setQuery]=useState(''),[typed,setTyped]=useState([]),[scopeChoice,setScopeChoice]=useState('scan');
 const [fallback,setFallback]=useState(5),[fallbackDay,setFallbackDay]=useState('');
 const {period,setPeriod,day,setDay}=participants.display??{period:fallback,setPeriod:setFallback,day:fallbackDay,setDay:setFallbackDay};
 const [group,setGroup]=useState(''),[picked,setPicked]=useState(''),[page,setPage]=useState(0),[inputError,setInputError]=useState('');
 const scan=useMemo(()=>symbolsOf(scope??analyses.map(a=>a.row.symbol)),[scope,analyses]);
 const saved=useMemo(()=>symbolsOf([...rows.map(row=>row.symbol),...Object.keys(coverage)]),[rows,coverage]);
 const cohort=scopeChoice==='scan'&&!scan.length?'saved':scopeChoice;
 const symbols=cohort==='scan'?scan:cohort==='typed'?typed:saved;
 const calendar=useMemo(()=>participantCalendar(benchmark??feeds?.VNINDEX),[benchmark,feeds]);
 const latestClosed=calendar.at(-1);
 const asOf=day&&calendar.includes(day)?day:latestClosed;
 const history=useMemo(()=>displayHistory({rows,symbols,calendar,asOf,industries:industries??catalog}),[rows,symbols,calendar,asOf,industries,catalog]);
 const window=history.windows[period],scopeRead=history.scope.windows[period];
 // Chỉ lọc bảng chi tiết để giữ nguyên mẫu tính tổng và độ phủ của từng nguồn.
 const inGroup=Object.values(history.bySymbol).filter(subject=>!group||subject.windows[period].group===group);
 const filtered=inGroup.filter(subject=>subject.symbol.includes(filterText.trim().toUpperCase()));
 const pageLimit=Math.max(0,Math.ceil(filtered.length/PER_PAGE)-1),currentPage=Math.min(page,pageLimit);
 const pageRows=filtered.slice(currentPage*PER_PAGE,(currentPage+1)*PER_PAGE);
 const current=filtered.find(subject=>subject.symbol===picked)??pageRows[0];
 const bySymbol=useMemo(()=>new Map(analyses.map(a=>[a.row.symbol,a])),[analyses]);
 const currentSymbol=current?.symbol;
 const targetRows=useMemo(()=>currentSymbol?new Map(rows.filter(row=>row.symbol===currentSymbol).map(row=>[row.date,row])):new Map(),[currentSymbol,rows]);
 const currentGroup=window.groups.find(entry=>entry.group===group);
 const selectedLabel=cohort==='scan'?'Rổ đang quét':cohort==='typed'?'Mã vừa nhập':'Mã đã lưu';
 const showWindow=history.status==='READY';
 const hasFullWindow=window.dates.length===period;
 const resetGroup=()=>{setGroup('');setFilterText('');setPage(0);};
 const chooseGroup=id=>{setGroup(id);setPage(0);};
 const loadTyped=()=>{
  const words=query.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
  if(!words.length||words.some(code=>!eligibleCode(code))){setInputError('Nhập ít nhất một mã cổ phiếu hợp lệ, ví dụ VCB hoặc HPG.');return;}
  const codes=symbolsOf(words);
  setTyped(codes);setScopeChoice('typed');setPicked(codes[0]);resetGroup();setInputError('');void load(codes,day||undefined);
 };
 const loadScan=()=>{setScopeChoice('scan');resetGroup();setInputError('');void load(scan,day||undefined);};

 return <section className="panel participant-dashboard" aria-label="Khối ngoại và tự doanh">
  <header className="participant-panel-head"><div><h2>Khối ngoại &amp; tự doanh</h2>
   <p>Giá trị mua trừ bán theo từng nguồn, trên lịch VNINDEX đã đóng.</p></div>
   <span className="participant-source">VNDirect · ngoại | CafeF + CRQuant · tự doanh</span>
  </header>
  <div className="participant-controls">
   <label>Mã cần tra<input value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&canLoad)loadTyped();}} placeholder="VCB, HPG, MBB"/></label>
   <button type="button" className="button primary" disabled={!canLoad} onClick={loadTyped}>Tra dữ liệu</button>
   <button type="button" className="button ghost" disabled={!canLoad||!scan.length} onClick={loadScan}>Đồng bộ {scan.length} mã trong rổ quét</button>
   {loading&&<button type="button" className="button ghost" onClick={stop}>Dừng</button>}
   {progress&&<span role="status">{progress.done}/{progress.total} mã đã tra{progress.cached>0&&` · ${progress.cached} mã dùng số đã lưu`}</span>}
  </div>
  {finiteTime(retryAt)&&<p role="status" className="amber-text">CRQuant đang giới hạn lượt tải. Có thể tiếp tục lúc {LOCAL_TIME.format(retryAt)}.</p>}
  {inputError&&<p role="alert" className="amber-text">{inputError}</p>}
  {!!issues.length&&<details className="participant-daily"><summary>Cảnh báo nguồn · {issues.length}</summary><ul>{issues.map((issue,index)=><li key={`${issue}-${index}`}>{issue}</li>)}</ul></details>}
  {!ready&&<p role="status" className="participant-muted">Đang mở dữ liệu giao dịch đã lưu…</p>}
  <div className="participant-controls participant-window">
   <div className="segmented" role="group" aria-label="Cửa sổ giao dịch">
    {PARTICIPANT_PERIODS.map(k=><button key={k} type="button" className={k===period?'active':undefined} aria-pressed={k===period} onClick={()=>{setPeriod(k);setPage(0);}}>{k} phiên</button>)}
   </div>
   <label>Rổ cổ phiếu<select value={cohort} onChange={event=>{setScopeChoice(event.target.value);resetGroup();}}>
    <option value="scan" disabled={!scan.length}>Rổ đang quét · {scan.length} mã</option>
    <option value="saved">Mã đã lưu · {saved.length} mã</option>
    {!!typed.length&&<option value="typed">Mã vừa nhập · {typed.length} mã</option>}
   </select></label>
   <label>Đến phiên<select value={day&&calendar.includes(day)?day:''} onChange={event=>{setDay(event.target.value);setPage(0);}} disabled={!latestClosed}>
    <option value="">{latestClosed?`Mới nhất · ${prettyDate(latestClosed)}`:'Chưa có lịch VNINDEX'}</option>
    {[...calendar].reverse().slice(0,250).map(date=><option key={date} value={date}>{prettyDate(date)}</option>)}
   </select></label>
  </div>
  {!showWindow&&<p className="participant-muted">{history.status==='NO_CALENDAR'?'Cần lịch VNINDEX đã đóng. Tra mã hoặc dùng lượt quét giá để nạp lịch.':'Chọn rổ có ít nhất một mã để bắt đầu so sánh.'}</p>}
  {showWindow&&<>
   <p className="participant-scope" role="status"><b>{selectedLabel} · {history.scope.symbols.length} mã</b> · kỳ <Sessions dates={window.dates}/> ({window.dates.length}/{period} phiên) · kỳ liền trước <Sessions dates={window.previousDates}/>.</p>
   {!hasFullWindow&&<p className="amber-text">Lịch VNINDEX hiện chưa đủ {period} phiên cho cửa sổ này.</p>}
   <div className="participant-actors">
    {ACTORS.map(([key,,label])=>{
     const actor=scopeRead[key],complete=Object.values(history.bySymbol).filter(subject=>subject.windows[period][key].net!=null).length;
     return <article key={key} className="participant-actor"><h3>{label}</h3><progress aria-label={label+" · độ phủ"} value={actor.covered} max={actor.expected||1}/>
      <div><NetValue actor={actor} aggregate/><small>Tỷ đồng · {complete}/{history.scope.symbols.length} mã đủ kỳ</small></div>
      <Publisher stats={actor} calendar={calendar} asOf={asOf} overall/>
      {actor.change!=null&&<small>So kỳ liền trước {billions(actor.change)} tỷ · {actor.matchedMembers} mã đủ cả hai kỳ</small>}
     </article>;
    })}
   </div>
   <ParticipantMatrix groups={window.groups} group={group} onChange={chooseGroup}/>
   {currentGroup&&currentGroup.group!=='UNKNOWN'&&<details className="participant-daily">
    <summary>Chuyển vào nhóm {currentGroup.entered.length} · chuyển ra {currentGroup.exited.length}</summary>
    <p>Vào nhóm {currentGroup.entered.join(', ')||'—'}</p><p>Ra nhóm {currentGroup.exited.join(', ')||'—'}</p>
    <p>So các mã đủ dữ liệu cả hai kỳ.</p>
   </details>}
   <div className="ws-inline">
    <h3>Chi tiết theo mã</h3>
    <span role="status">{filtered.length}/{inGroup.length} mã trong nhóm</span>
    <input type="search" aria-label="Lọc mã trong nhóm giao dịch" placeholder="Lọc mã đã tra…" value={filterText}
      onChange={event=>{setFilterText(event.target.value);setPage(0);setPicked('');}}/>
   </div>
   <div className="table-scroll participant-table"><table>
    <thead><tr><th scope="col">Mã</th><th scope="col">Ngoại · VNDirect (tỷ đồng)</th><th scope="col">Tự doanh (tỷ đồng)</th><th scope="col">Nhóm trong kỳ</th></tr></thead>
    <tbody>{pageRows.map(subject=>{
     const {symbol}=subject,read=subject.windows[period];
     return <tr key={symbol} className={current?.symbol===symbol?'selected':undefined}>
      <th scope="row"><button type="button" className="ticker" aria-pressed={current?.symbol===symbol} onClick={()=>setPicked(symbol)}>{symbol}</button>{subject.industry&&<small>{subject.industry.name}</small>}</th>
      <td><NetValue actor={read.foreign}/></td><td><NetValue actor={read.proprietary}/></td>
      <td><GroupLabel group={read.group} previous={read.groupChanged===true?read.previousGroup:null}/></td>
     </tr>;
    })}</tbody>
   </table></div>
   {!filtered.length&&<p className="participant-muted">{filterText?'Không có mã khớp trong nhóm. Thử xóa từ khóa.':'Chưa có mã trong nhóm đang chọn.'}</p>}
   {pageLimit>0&&<nav className="participant-controls" aria-label="Trang kết quả giao dịch">
    <button type="button" className="button ghost" disabled={currentPage===0} onClick={()=>{setPicked('');setPage(currentPage-1);}}>Trang trước</button><span>{currentPage+1}/{pageLimit+1}</span>
    <button type="button" className="button ghost" disabled={currentPage===pageLimit} onClick={()=>{setPicked('');setPage(currentPage+1);}}>Trang sau</button>
   </nav>}
   {current&&<>
    <Detail symbol={current.symbol} reading={current.windows[period]} raw={targetRows} dates={window.dates} calendar={calendar} asOf={asOf} coverage={coverage[current.symbol]} analysis={bySymbol.get(current.symbol)} onOpen={onOpen}/>
    <HypothesisPanel symbol={current.symbol} raw={targetRows} feed={feeds?.[current.symbol]} benchmark={benchmark??feeds?.VNINDEX} calendar={calendar} asOf={asOf} period={period}/>
   </>}
   <Rankings history={history} window={window}/>
   <SectorFlows sectors={history.sectors} period={period}/>
  </>}
  <details className="participant-daily"><summary>Phương pháp &amp; nguồn</summary>
   <p>Phân nhóm theo dấu mua − bán của hai khối trong cùng cửa sổ. Số 0 là giá trị ròng quan sát được. Cửa sổ thiếu phiên dùng dấu — và ghi phần tạm cộng riêng.</p>
   <p>Ngày gần nhất là ngày giao dịch có bản ghi; giờ lấy là thời điểm app nhận dữ liệu. Khả năng dùng số liệu trước giờ mở cửa cần biết giờ công bố.</p>
   <p>CRQuant bổ sung phiên CafeF thiếu hoặc có dòng lỗi khi giá trị và khối lượng tự khớp. Khi hai dòng hợp lệ lệch số ròng, phiên đó để trống. Kiểm tra nguồn ở từng dòng tự doanh. Số ròng có thể gồm giao dịch thỏa thuận.</p>
   <p><a href={FOREIGN_REFERENCE} target="_blank" rel="noreferrer">VNDirect Finfo · giao dịch khối ngoại</a> · <a href={PROPRIETARY_REFERENCE} target="_blank" rel="noreferrer">CafeF · giao dịch tự doanh</a> · <a href={SUPPLEMENT_REFERENCE} target="_blank" rel="noreferrer">CRQuant · giao dịch tự doanh</a></p>
  </details>
 </section>;
}

export function Institutional({mode,participants,feeds={},analyses=NO_ROWS,...props}) {
 if(mode==='demo')return <section className="panel participant-dashboard"><h2>Khối ngoại &amp; tự doanh</h2><p>Chuyển sang dữ liệu thật để tra giao dịch theo phiên.</p>
   <div className="participant-actors">
     <article className="participant-actor"><h3>Khối ngoại</h3>VNDirect · Mua và bán ròng theo phiên</article>
     <article className="participant-actor"><h3>Tự doanh</h3>CafeF và CRQuant · So sánh cùng kỳ giao dịch</article>
   </div><p className="ws-status">Demo không có số liệu giao dịch tổ chức.</p></section>;
 if(!participants)return <section className="panel participant-dashboard"><h2>Khối ngoại &amp; tự doanh</h2><p>Đang chuẩn bị nguồn giao dịch.</p></section>;
 return <LiveInstitutional participants={participants} feeds={feeds} analyses={analyses} {...props}/>;
}
