import {useId, useMemo, useState} from 'react';
import {fmt, price} from './model';
import type {Analysis} from './model';
import type {Frame} from './technical';
import {isDivergenceWatch} from './quant/early-divergence';
import type {EarlyDivergenceRead} from './quant/early-divergence';
import {DIVERGENCE_MAX_AGE,type DivergenceKind,type Oscillator} from './quant/divergence-policy';
import {vnDateFromUnix} from './quant/dates';
import {defaultConfirmedDivergence,readConfirmedDivergences,type ConfirmedDivergenceFilter,type DivergenceAge,type DivergenceIndicator} from './divergence-filter';

const FRAMES = ['D','W','M'] as const;
const OSCILLATORS = ['RSI','MACD','MFI','CMF'] as const;
const FRAME_NAMES: Record<Frame,string> = {D:'Ngày',W:'Tuần',M:'Tháng'};
export const EARLY_DIVERGENCE_KIND_LABELS: Record<DivergenceKind,string> = {
  bull_reg:'Dương thường · đảo chiều',
  bull_hid:'Dương ẩn · tiếp diễn',
  bear_reg:'Âm thường · đảo chiều',
  bear_hid:'Âm ẩn · tiếp diễn',
};
const SHORT_KIND_NAMES: Record<DivergenceKind,string> = {
  bull_reg:'Dương thường',bull_hid:'Dương ẩn',bear_reg:'Âm thường',bear_hid:'Âm ẩn',
};
const PATTERNS: Record<DivergenceKind,string> = {
  bull_reg:'Giá tạo đáy thấp hơn, chỉ báo tạo đáy cao hơn.',
  bull_hid:'Giá tạo đáy cao hơn, chỉ báo tạo đáy thấp hơn.',
  bear_reg:'Giá tạo đỉnh cao hơn, chỉ báo tạo đỉnh thấp hơn.',
  bear_hid:'Giá tạo đỉnh thấp hơn, chỉ báo tạo đỉnh cao hơn.',
};
export const EARLY_DIVERGENCE_STATUS_LABELS: Record<EarlyDivergenceRead['status'],string> = {
  FORMING:'Đang hình thành',
  EARLY:'Sớm · đã phản ứng',
  CONFIRMED:'Pivot đã xác nhận',
  INVALIDATED:'Đã vô hiệu',
  EXPIRED:'Đã hết hạn',
};
const dateLabel = (time: number) => vnDateFromUnix(time).split('-').reverse().join('/');
const osc = (value: number, indicator: Oscillator) => fmt(value,indicator === 'CMF' ? 3 : 2);
const active = (row: EarlyDivergenceRead) => isDivergenceWatch(row.status) || row.status === 'CONFIRMED';
const recentFirst = (a: EarlyDivergenceRead, b: EarlyDivergenceRead) => b.statusTime - a.statusTime || b.earlyTime - a.earlyTime;

function SessionDate({time}: {time: number}) {
  return <time dateTime={vnDateFromUnix(time)}>{dateLabel(time)}</time>;
}

function State({episode}: {episode: EarlyDivergenceRead}) {
  return <span className="early-div-state" data-status={episode.status} data-polarity={episode.kind.startsWith('bull') ? 'bull' : 'bear'}>
    {EARLY_DIVERGENCE_STATUS_LABELS[episode.status]}
  </span>;
}

export interface DivergenceCellProps {
  a: Analysis;
  frame?: Frame;
  kind?: DivergenceKind | 'all';
  indicator?: Oscillator | 'all';
  status?: EarlyDivergenceRead['status'] | 'all' | 'active' | 'watch';
  showLegacy?: boolean;
}

/** Compact Scanner evidence. The chart provides the price levels and lifecycle. */
export function DivergenceCell({a,frame='D',kind='all',indicator='all',status='active',showLegacy=true}: DivergenceCellProps) {
  const frameData = a.research.frames[frame];
  const rows = (frameData.earlyDivergences ?? []).filter(row => matchingEpisode(row,{kind,indicator,status})).sort(recentFirst);
  const pending = frameData.earlyDivergenceBars == null
    ? 'Chờ tính phân kỳ' : frameData.earlyDivergenceBars === 0 ? 'Chưa có nến đã đóng' : 'Chưa thấy ứng viên';
  const legacy = showLegacy && frame === 'D' && a.divergence && a.divergence !== 'None' ? a.divergence : null;
  return <div className="early-div-cell">
    {rows.length ? rows.slice(0,2).map(row => <div className="early-div-cell-row" key={row.id}>
      <b>{row.indicator} · {SHORT_KIND_NAMES[row.kind]}</b>
      <small>{frame} · {EARLY_DIVERGENCE_STATUS_LABELS[row.status]} · <SessionDate time={row.statusTime}/></small>
    </div>) : <small>{frame} · {pending}</small>}
    {rows.length > 2 && <small>+{rows.length - 2} ứng viên trong chart</small>}
    {legacy && <small title="Composite theo bộ đọc đang dùng">RSI Composite (S6) · {legacy}</small>}
    {frame === 'D' && <small>RSI {fmt(a.rsi)}</small>}
  </div>;
}

export function ConfirmedDivergenceCell({a,filter}: {a:Analysis;filter:ConfirmedDivergenceFilter}) {
  const {events,bars,asOf}=readConfirmedDivergences(a,filter);
  return <div className="early-div-cell">
    {events.map(event=><div className="early-div-cell-row" key={event.indicator}>
      <b>{event.indicator} · {SHORT_KIND_NAMES[event.kind]}</b>
      <small>Xác nhận <SessionDate time={event.confirmationTime}/> · {bars-1-event.confirmedAt} nến {filter.frame} trước</small>
      <small>Mất hiệu lực nếu đóng dưới {price(event.bPrice)}</small>
    </div>)}
    {asOf!=null&&<small>Nến đối chiếu <SessionDate time={asOf}/></small>}
  </div>;
}

function EpisodeCard({episode, closedBars}: {episode: EarlyDivergenceRead; closedBars?: number}) {
  const {indicator,frame,kind,status,aTime,bTime,aPrice,bPrice,oscA,oscB,earlyTime,reactionPrice,reactionOsc,
    reclaimPrice,invalidationPrice,expectedConfirmAt,confirmationTime,statusTime,statusReason,qualityReason} = episode;
  const reacted = episode.transitions[0]?.status === 'EARLY';
  const remaining = closedBars == null ? null : Math.max(0, expectedConfirmAt - (closedBars - 1));
  return <article className="early-div-card">
    <header className="early-div-card-head">
      <h4>{indicator} · {EARLY_DIVERGENCE_KIND_LABELS[kind]}</h4>
      <State episode={episode}/>
    </header>
    <p>{PATTERNS[kind]}</p>
    <dl className="early-div-levels">
      <div><dt>{reacted?'Phát hiện khi có phản ứng':'Phát hiện khi hình thành'}</dt><dd><SessionDate time={earlyTime}/></dd></div>
      <div><dt>Xác nhận pivot</dt><dd>{confirmationTime != null ? <SessionDate time={confirmationTime}/> : 'Chưa xác nhận'}</dd></div>
      <div><dt>Ngưỡng phản ứng giá đóng</dt><dd>{kind.startsWith('bull') ? '≥' : '≤'} {price(reclaimPrice)}</dd></div>
      <div><dt>Mốc vô hiệu</dt><dd>{price(invalidationPrice)}</dd></div>
    </dl>
    {isDivergenceWatch(status) && <p className="early-div-next">{remaining != null && remaining > 0
      ? `Chờ thêm ${remaining} nến ${frame} đã đóng để kiểm tra pivot B.` : `Chờ đủ nến phải ${frame} để kiểm tra pivot B.`}</p>}
    {(status === 'INVALIDATED' || status === 'EXPIRED') && <p className="early-div-next">{EARLY_DIVERGENCE_STATUS_LABELS[status]} ngày <SessionDate time={statusTime}/>.</p>}
    <p className="early-div-muted">{statusReason}</p>
    <details className="early-div-evidence">
      <summary>Bằng chứng A/B và nến phát hiện</summary>
      <dl className="early-div-levels">
        <div><dt>Pivot A · <SessionDate time={aTime}/></dt><dd>Giá {price(aPrice)} · {indicator} {osc(oscA,indicator)}</dd></div>
        <div><dt>Pivot B · <SessionDate time={bTime}/></dt><dd>Giá {price(bPrice)} · {indicator} {osc(oscB,indicator)}</dd></div>
        <div><dt>Nến phát hiện</dt><dd>Giá {price(reactionPrice)} · {indicator} {osc(reactionOsc,indicator)}</dd></div>
      </dl>
      {qualityReason && <p>{qualityReason}</p>}
    </details>
  </article>;
}

export function DivergenceMonitor({a,frame: suppliedFrame,onFrameChange}: {a: Analysis;frame?: Frame;onFrameChange?: (frame: Frame) => void}) {
  const label = useId();
  const [localFrame,setLocalFrame] = useState<Frame>('D');
  const [indicator,setIndicator] = useState<Oscillator|'all'>('all');
  const frame = suppliedFrame ?? localFrame;
  const frameData = a.research.frames[frame];
  const closedBars = frameData.earlyDivergenceBars;
  const asOf = frameData.earlyDivergenceAsOf;
  const episodes = (frameData.earlyDivergences ?? []).filter(row => indicator === 'all' || row.indicator === indicator).sort(recentFirst);
  const current = episodes.filter(active), history = episodes.filter(row => !active(row));

  return <section className="early-div-monitor" aria-labelledby={`${label}-title`}>
    <header className="early-div-head">
      <div>
        <h3 id={`${label}-title`}>Theo dõi phân kỳ sớm</h3>
        <p>RSI / MACD / MFI / CMF · nến đã đóng · giá nghìn đồng/cp</p>
      </div>
      <div className="early-div-controls">
        {(suppliedFrame == null || onFrameChange) && <div className="segmented" role="group" aria-label="Khung phân kỳ">
          {FRAMES.map(tf => <button key={tf} type="button" aria-pressed={tf === frame} className={tf === frame ? 'active' : undefined}
            onClick={() => {setLocalFrame(tf);onFrameChange?.(tf);}}>{tf} · {FRAME_NAMES[tf]}</button>)}
        </div>}
        <label>Chỉ báo<select value={indicator} onChange={event => setIndicator(event.target.value as Oscillator|'all')}>
          <option value="all">Tất cả</option>{OSCILLATORS.map(name => <option key={name}>{name}</option>)}
        </select></label>
      </div>
    </header>
    <p className="early-div-coverage" aria-live="polite">
      {closedBars == null ? `Chưa có số liệu phân kỳ khung ${frame} của lượt quét.` : `${closedBars} nến ${frame} đã đóng`}
      {asOf != null && <> · nến gần nhất <SessionDate time={asOf}/></>}
      {frameData.earlyDivergenceKnownAt != null && asOf != null && vnDateFromUnix(frameData.earlyDivergenceKnownAt) !== vnDateFromUnix(asOf) && <> · có thể biết ngày <SessionDate time={frameData.earlyDivergenceKnownAt}/></>}
    </p>
    {current.length ? <div className="early-div-grid">{current.map(episode => <EpisodeCard key={episode.id} episode={episode} closedBars={closedBars}/>)}</div>
      : <p className="early-div-empty">{closedBars == null ? 'Cần dữ liệu từ lượt quét đã phân tích.'
        : closedBars === 0 ? 'Chưa có nến hoàn tất để đọc khung này.' : 'Chưa thấy ứng viên sớm hoặc ứng viên đã xác nhận còn hiệu lực trong khung này.'}</p>}
    {history.length > 0 && <details className="early-div-history">
      <summary>Ứng viên đã vô hiệu hoặc hết hạn · {history.length}</summary>
      <div className="early-div-grid">{history.map(episode => <EpisodeCard key={episode.id} episode={episode} closedBars={closedBars}/>)}</div>
    </details>}
    <details className="early-div-method">
      <summary>Cách đọc phân kỳ sớm</summary>
      <p>Có phản ứng nếu giá và chỉ báo cùng đổi hướng đủ mức sau một hoặc hai nến phải. Sau hai nến, cặp đủ chuẩn mà còn thiếu phản ứng hiện là Đang hình thành. Pivot xác nhận sau nến thứ ba.</p>
      <p>Trước xác nhận, biên nến chạm hoặc vượt pivot B làm ứng viên vô hiệu. Sau xác nhận, dùng giá đóng cửa xuyên mốc B. Khung tuần và tháng dùng kỳ đã xác định đóng. Điều kiện vào lệnh nằm ở ticket Scanner.</p>
    </details>
  </section>;
}

type RadarFilter = Required<Pick<DivergenceCellProps,'frame'|'kind'|'indicator'|'status'>>;
const initialFilter: RadarFilter = {frame:'D',kind:'all',indicator:'all',status:'active'};
const RADAR_PAGE_SIZE = 6;

function matchingEpisode(row: EarlyDivergenceRead, {kind,indicator,status}: Omit<RadarFilter,'frame'>) {
  return (kind === 'all' || row.kind === kind) && (indicator === 'all' || row.indicator === indicator)
    && (status === 'all' || (status === 'active' && active(row)) || (status === 'watch' && isDivergenceWatch(row.status)) || row.status === status);
}

type RadarProps={analyses:readonly Analysis[];onOpen?:(symbol:string)=>void};

export function DivergenceRadar(props:RadarProps) {
  const [mode,setMode]=useState<'confirmed'|'early'>('confirmed');
  return <>
    <div className="early-div-controls segmented" role="group" aria-label="Danh sách phân kỳ">
      <button type="button" className={mode==='confirmed'?'active':undefined} aria-pressed={mode==='confirmed'} onClick={()=>setMode('confirmed')}>PK dương đã xác nhận</button>
      <button type="button" className={mode==='early'?'active':undefined} aria-pressed={mode==='early'} onClick={()=>setMode('early')}>Radar sớm &amp; lịch sử</button>
    </div>
    {mode==='confirmed'?<ConfirmedDivergenceRadar {...props}/>:<EarlyDivergenceRadar {...props}/>}
  </>;
}

function ConfirmedDivergenceRadar({analyses,onOpen}:RadarProps) {
  const title=useId();
  const [filter,setFilter]=useState(defaultConfirmedDivergence);
  const [query,search]=useState("");
  const [page,setPage]=useState(0);
  const {frame,indicator,age}=filter;
  const {entries,available}=useMemo(()=>{
    let available=0;
    const entries=analyses.map(a=>({a,...readConfirmedDivergences(a,filter)})).filter(row=>{
      if(row.asOf!=null)available++;
      return row.events.length>0&&row.a.row.symbol.includes(query.trim().toUpperCase());
    });
    entries.sort((a,b)=>b.events.at(-1)!.confirmationTime-a.events.at(-1)!.confirmationTime||a.a.row.symbol.localeCompare(b.a.row.symbol));
    return {entries,available};
  },[analyses,filter,query]);
  const lastPage=Math.max(0,Math.ceil(entries.length/RADAR_PAGE_SIZE)-1);
  const currentPage=Math.min(page,lastPage);
  const displayed=entries.slice(currentPage*RADAR_PAGE_SIZE,(currentPage+1)*RADAR_PAGE_SIZE);
  const update=(change:Partial<ConfirmedDivergenceFilter>)=>{setFilter({...filter,...change});setPage(0);};
  return <section className="panel early-div-monitor early-div-radar" aria-labelledby={title}>
    <header className="early-div-head"><div><h2 id={title}>Phân kỳ dương đã xác nhận</h2>
      <p>Cùng chuẩn DIV-STRICT-1 với lọc nhanh Scanner. Đọc tín hiệu kỹ thuật của từng mã, gồm cả mã bị chặn giao dịch.</p></div>
      <div className="segmented" role="group" aria-label="Khung phân kỳ xác nhận">
        {FRAMES.map(tf=><button key={tf} type="button" aria-pressed={tf===frame} className={tf===frame?'active':undefined}
          onClick={()=>update({frame:tf})}>{tf} · {FRAME_NAMES[tf]}</button>)}
      </div>
    </header>
    <div className="early-div-controls">
      <input type="search" placeholder="Tìm mã…" aria-label="Tìm mã phân kỳ" value={query} onChange={e=>{search(e.target.value);setPage(0)}}/>
      <label>Chỉ báo<select value={indicator} onChange={event=>update({indicator:event.target.value as DivergenceIndicator})}>
        <option value="all">Tất cả</option>{OSCILLATORS.map(name=><option key={name}>{name}</option>)}
      </select></label>
      <label>Độ mới<select value={age} onChange={event=>update({age:event.target.value as DivergenceAge})}>
        <option value="active">Còn hiệu lực</option><option value="fresh">Mới xác nhận</option>
      </select></label>
    </div>
    <p className="early-div-coverage" role="status">{entries.length} mã có tín hiệu · {available}/{analyses.length} mã có nến {frame} đã đóng.</p>
    {displayed.length>0?<div className="table-scroll early-div-table"><table>
      <thead><tr><th scope="col">Mã</th><th scope="col">Phân kỳ &amp; mốc xác nhận</th><th scope="col">Kế hoạch Scanner</th></tr></thead>
      <tbody>{displayed.map(({a,events})=><tr key={a.row.symbol}>
        <th scope="row">{onOpen?<button type="button" className="ticker" onClick={()=>onOpen(a.row.symbol)}>{a.row.symbol}</button>:a.row.symbol}<small className="qr-count">{events.length} chỉ báo</small></th>
        <td><ConfirmedDivergenceCell a={a} filter={filter}/></td><td><b className="qr-bias" data-bias={a.row.status}>{a.action}</b><small>{a.row.status}</small></td>
      </tr>)}</tbody>
    </table></div>:<p className="early-div-empty">{!analyses.length?'Chưa có mã đã phân tích.':!available?`Chưa có nến ${frame} hoàn tất.`:'Chưa thấy phân kỳ dương phù hợp với khung, chỉ báo và độ mới đã chọn.'}</p>}
    {lastPage>0&&<nav className="early-div-controls" aria-label="Trang kết quả phân kỳ xác nhận">
      <button type="button" className="button ghost" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Trang trước</button>
      <span>{currentPage+1}/{lastPage+1}</span>
      <button type="button" className="button ghost" disabled={currentPage===lastPage} onClick={()=>setPage(currentPage+1)}>Trang sau</button>
    </nav>}
    <p className="early-div-muted">{age==='fresh'?'Chỉ tính xác nhận tại nến đã đóng cuối của từng mã.':`Tối đa ${DIVERGENCE_MAX_AGE} nến sau xác nhận. Đóng thủng đáy B làm mất hiệu lực.`} Quyền mua xem ở ticket.</p>
  </section>;
}

function EarlyDivergenceRadar({analyses,onOpen}:RadarProps) {
  const title = useId();
  const [filter,setFilter] = useState<RadarFilter>(initialFilter);
  const [page,setPage] = useState(0);
  const {frame,kind,indicator,status} = filter;
  const {entries,matchingSymbols,available,mapped} = useMemo(() => {
    let available = 0, mapped = 0;
    const matchingSymbols = new Set<string>();
    const entries = analyses.flatMap(a => {
      const data = a.research.frames[frame], closedBars = data.earlyDivergenceBars;
      if (closedBars != null) mapped++;
      if (closedBars != null && closedBars > 0) available++;
      const rows = (data.earlyDivergences ?? []).filter(row => matchingEpisode(row,filter));
      if (rows.length) matchingSymbols.add(a.row.symbol);
      return rows.map(episode => ({episode,symbol:a.row.symbol,closedBars}));
    }).sort((a,b) => recentFirst(a.episode,b.episode) || a.symbol.localeCompare(b.symbol,'en') || a.episode.id.localeCompare(b.episode.id,'en'));
    return {entries,matchingSymbols:matchingSymbols.size,available,mapped};
  }, [analyses,filter,frame]);
  const lastPage = Math.max(0,Math.ceil(entries.length / RADAR_PAGE_SIZE) - 1);
  const currentPage = Math.min(page,lastPage);
  const displayed = entries.slice(currentPage * RADAR_PAGE_SIZE,(currentPage + 1) * RADAR_PAGE_SIZE);
  const update = <K extends keyof RadarFilter>(key: K, value: RadarFilter[K]) => {
    setFilter(previous => ({...previous,[key]:value}));
    setPage(0);
  };
  return <section className="panel early-div-monitor early-div-radar" aria-labelledby={`${title}-title`}>
    <header className="early-div-head">
      <div><h2 id={`${title}-title`}>Radar phân kỳ sớm</h2><p>Theo dõi phản ứng giá và chỉ báo trên nến đã đóng của từng mã.</p></div>
      <div className="segmented" role="group" aria-label="Khung phân kỳ">
        {FRAMES.map(tf => <button key={tf} type="button" aria-pressed={tf === frame} className={tf === frame ? 'active' : undefined}
          onClick={() => update('frame',tf)}>{tf} · {FRAME_NAMES[tf]}</button>)}
      </div>
    </header>
    <div className="early-div-controls">
      <label>Loại phân kỳ<select value={kind} onChange={event => update('kind',event.target.value as RadarFilter['kind'])}>
        <option value="all">Tất cả</option>{Object.entries(EARLY_DIVERGENCE_KIND_LABELS).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Chỉ báo<select value={indicator} onChange={event => update('indicator',event.target.value as RadarFilter['indicator'])}>
        <option value="all">Tất cả</option>{OSCILLATORS.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>Trạng thái<select value={status} onChange={event => update('status',event.target.value as RadarFilter['status'])}>
        <option value="active">Còn hiệu lực</option>
        <option value="watch">Chờ xác nhận</option>
        {Object.entries(EARLY_DIVERGENCE_STATUS_LABELS).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        <option value="all">Mọi trạng thái</option>
      </select></label>
    </div>
    <p className="early-div-coverage" role="status">{matchingSymbols} mã · {entries.length} lần ghi nhận phù hợp · {available}/{analyses.length} mã có nến {frame} đã đóng.</p>
    {displayed.length ? <div className="table-scroll early-div-table">
      <table>
        <thead><tr><th scope="col">Mã</th><th scope="col">Chỉ báo và loại</th><th scope="col">Trạng thái</th><th scope="col">Mốc thời gian</th><th scope="col">Ngưỡng giá · nghìn đồng/cp</th></tr></thead>
        <tbody>{displayed.map(({symbol,episode}) => <tr key={`${symbol}-${episode.id}`}>
          <th scope="row">{onOpen ? <button type="button" className="ticker" aria-label={`Mở chart ${symbol}`} onClick={() => onOpen(symbol)}>{symbol}</button> : symbol}</th>
          <td><b>{episode.indicator}</b><small>{EARLY_DIVERGENCE_KIND_LABELS[episode.kind]}</small></td>
          <td><State episode={episode}/><small>{episode.statusReason}</small></td>
          <td><small>{episode.transitions[0]?.status==='FORMING'?'Hình thành':'Phát hiện sớm'} <SessionDate time={episode.earlyTime}/></small><small>Pivot B <SessionDate time={episode.bTime}/></small>
            {episode.confirmationTime != null && <small>Xác nhận <SessionDate time={episode.confirmationTime}/></small>}
            {!active(episode) && <small>Đổi trạng thái <SessionDate time={episode.statusTime}/></small>}</td>
          <td><small>Phản ứng {episode.kind.startsWith('bull') ? '≥' : '≤'} {price(episode.reclaimPrice)}</small><small>Vô hiệu tại {price(episode.invalidationPrice)}</small></td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="early-div-empty">{analyses.length === 0 ? 'Chưa có mã phân tích. Quét dữ liệu để đọc radar.'
      : mapped === 0 ? 'Chưa có số liệu phân kỳ sớm cho lượt phân tích này.'
        : available === 0 ? `Chưa có nến ${frame} hoàn tất.` : 'Chưa thấy phân kỳ phù hợp với bộ lọc.'}</p>}
    {lastPage > 0 && <nav className="early-div-controls" aria-label="Trang kết quả phân kỳ">
      <button type="button" className="button ghost" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Trang trước</button>
      <span>{currentPage + 1}/{lastPage + 1}</span>
      <button type="button" className="button ghost" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>Trang sau</button>
    </nav>}
    <p className="early-div-muted">Ứng viên chờ đủ ba nến phải của pivot B. Xem rõ điều kiện theo từng mã trên chart. Quyết định vào lệnh vẫn dựa trên ticket.</p>
  </section>;
}
