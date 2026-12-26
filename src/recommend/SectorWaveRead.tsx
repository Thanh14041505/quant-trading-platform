import {usePage,Track} from './Browse';
import {useId,useMemo,useState} from 'react';
import type {SectorContext} from '../workspace/sector-context';
import type {SectorWaveReport,SectorWaveRow} from '../workspace/sector-wave';
import {SECTOR_WAVE_LABELS, WAVE_RULES} from '../workspace/sector-wave';
import {MARKET_CAP_THRESHOLDS} from '../workspace/market-caps';

type Phase = SectorWaveRow['phase'];
export {SECTOR_WAVE_LABELS as SECTOR_WAVE_PHASES};
const PHASE_RANK:Record<Phase,number> = {CONFIRMED:0,FORMING:1,MIXED:2,WEAK:3,INSUFFICIENT:4};
const CAP_LABELS = {large:'Vốn hóa lớn',small:'Vốn hóa nhỏ',unknown:'Chưa rõ vốn hóa'};
const CAP_MISSING = {ready:'',stale:'Số vốn hóa đã cũ',conflict:'Số vốn hóa mâu thuẫn',missing:'Chưa có vốn hóa tại phiên xét'};
const REAL_ESTATE_LABELS = {industrial:'Khu công nghiệp',commercial:'Thương mại / nhà ở',mixed:'Nhiều mảng',unclassified:'Chưa phân nhánh'};
const signed = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2,signDisplay:'exceptZero'});
const plain = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const delta = (n:number|null|undefined,unit:string) => n == null || !Number.isFinite(n) ? '—' : `${signed.format(n)}${unit}`;
const dateLabel = (d:string) => d.split('-').reverse().join('/');

function PhaseLabel({phase,reason}: {phase?:Phase;reason?:string}) {
  return <span className="sw-phase" data-phase={phase??'INSUFFICIENT'} title={reason}>{SECTOR_WAVE_LABELS[phase??'INSUFFICIENT']}</span>;
}

export function SymbolSectorWave({context,symbol,asOf,detail=false}: {
  context?:SectorContext; symbol:string; asOf?:string|null; detail?:boolean;
}) {
  if(!context)return null;
  const read=context.bySymbol[symbol];
  if(!read?.industry)return detail ? <p className="sw-symbol">Chưa có phân ngành cho {symbol}.</p> : null;
  const day=context.wave.asOf;
  const sameOrEarlier=day!=null&&(!asOf||day<=asOf);
  const cap=read.cap?.reportDate&&asOf&&read.cap.reportDate>asOf?undefined:read.cap;
  const parent=sameOrEarlier?read.sector:undefined;
  const subgroup=sameOrEarlier?read.capWave:undefined;
  return <div className="sw-symbol" aria-label={`Sóng ngành ${symbol}`}>
    <div className="sw-symbol-summary"><b title={read.industry.taxonomyVerified??read.industry.taxonomy}>{read.industry.name}</b><PhaseLabel phase={parent?.phase} reason={parent?.reason}/>
      {cap && <><span className="sw-symbol-divider" aria-hidden="true">·</span><b>{CAP_LABELS[cap.tier]}</b>
        {cap.tier!=='unknown' && <PhaseLabel phase={subgroup?.phase} reason={subgroup?.reason}/>}</>}
      {day&&sameOrEarlier&&<time dateTime={day} title="Phiên chốt dùng để đọc sóng ngành">{dateLabel(day)}</time>}
    </div>
    {detail && <div className="sw-symbol-details">
      {!sameOrEarlier && <p>Chưa có bối cảnh sóng ngành cho phiên đang xem.</p>}
      {sameOrEarlier&&!parent&&<p>Chưa có nhóm đủ căn cứ để đọc sóng của mã trong mẫu.</p>}
      {parent && <p>Toàn ngành · {parent.reason}</p>}
      {subgroup && <p>{subgroup.name} · {subgroup.reason}</p>}
      {cap && <p>{cap.marketCapVnd!=null ? `Vốn hóa ${plain.format(cap.marketCapVnd/1e9)} tỷ đồng` : CAP_MISSING[cap.status] || 'Chưa có vốn hóa'}
        {cap.marketCapVnd!=null&&cap.status!=='ready' && <> · {CAP_MISSING[cap.status]}</>}
        {cap.reportDate && <> · <time dateTime={cap.reportDate}>{dateLabel(cap.reportDate)}</time></>}
        {' · '}Ngưỡng nhóm lớn {plain.format(cap.thresholdVnd/1e9)} tỷ đồng{cap.observation && <> · {cap.observation.source}</>}</p>}
      {read.property && <p>{REAL_ESTATE_LABELS[read.property.bucket]} · {read.property.evidence} <a href={read.property.source} target="_blank" rel="noreferrer">Hồ sơ doanh nghiệp</a></p>}
      {read.industry.source && read.industry.source!==read.property?.source && <p>{read.industry.taxonomyVerified} <a href={read.industry.source} target="_blank" rel="noreferrer">Nguồn phân nhóm</a></p>}
    </div>}
  </div>;
}

const sortLabels={phase:'Mức độ sóng',relative:'Chênh lệch giá so rổ',coverage:'Độ phủ giá'} as const;
type WaveSort=keyof typeof sortLabels;
type WaveFilter='all'|'industry'|'caps';

function orderRows(report:SectorWaveReport,filter:WaveFilter,sort:WaveSort) {
  const ranked = [...report.rows].sort((a,b)=>{
    const relativeA=a.price.relativeReturnPp??-Infinity,relativeB=b.price.relativeReturnPp??-Infinity;
    const byPhase=PHASE_RANK[a.phase]-PHASE_RANK[b.phase];
    const byCoverage=b.price.covered/Math.max(b.symbols.length,1)-a.price.covered/Math.max(a.symbols.length,1);
    const byStrength=relativeB-relativeA;
    return (sort==='coverage'?byCoverage:sort==='relative'?byStrength:byPhase)||byPhase||byStrength||a.name.localeCompare(b.name,'vi');
  });
  if(filter!=='all')return ranked.filter(row=>Boolean(row.parentId)===(filter==='caps'));
  const industryIds=new Set(ranked.filter(row=>!row.parentId).map(row=>row.id));
  return ranked.filter(row=>!row.parentId||!industryIds.has(row.parentId))
    .flatMap(row=>[row,...ranked.filter(r=>r.parentId===row.id)]);
}

export function SectorWaveBoard({context,onOpen}: {context:SectorContext; onOpen?:(symbol:string)=>void}) {
  const [filter,setFilter]=useState<WaveFilter>('all');
  const [sort,setSort]=useState<WaveSort>('phase');
  const [active,setActive]=useState('');
  const id=useId();
  const report=context.wave;
  const rows=useMemo(()=>orderRows(report,filter,sort),[report,filter,sort]);
  const {items,pager}=usePage(rows,filter+sort);
  const selected=items.find(row=>row.id===active)??items[0];
  const counts=Object.values(context.capBySymbol);
  return <section className="panel sw-board" aria-labelledby={`${id}-title`}>
    <header className="sw-board-head">
      <div><h2 id={`${id}-title`}>Sóng ngành theo độ lan tỏa</h2>
        <p>{report.asOf ? <>Phiên <time dateTime={report.asOf}>{dateLabel(report.asOf)}</time> · 5 phiên gần nhất so với 5 phiên liền trước</> : 'Chờ lịch VNINDEX đã chốt để xác định phiên xét.'}</p>
      </div>
      <div className="sw-board-actions">
        {counts.length>0 && <button type="button" className="button ghost" disabled={context.loadingCaps} onClick={()=>void context.syncCaps()}>{context.loadingCaps?'Đang tải vốn hóa…':'Đồng bộ vốn hóa'}</button>}
        <label>Hiển thị <select value={filter} onChange={e=>setFilter(e.target.value as WaveFilter)}>
          <option value="all">Ngành và lớp vốn hóa</option><option value="industry">Chỉ ngành chính</option><option value="caps">Chỉ nhóm vốn hóa</option>
        </select></label>
        <label>Sắp xếp <select value={sort} onChange={e=>setSort(e.target.value as WaveSort)}>
          {Object.entries(sortLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>
      </div>
    </header>
    <p>Mẫu quét đủ giá {report.market.priceCovered}/{report.market.requested} mã · đủ GTGD khớp lệnh {report.market.turnoverCovered}/{report.market.requested} mã.
      {counts.length>0 && ` Vốn hóa có thể xếp nhóm ${counts.filter(row=>row.tier!=='unknown').length}/${counts.length} mã ngân hàng và chứng khoán.`}
    </p>
    {context.capIssues.length>0 && <details><summary>Lưu ý dữ liệu vốn hóa · {context.capIssues.length}</summary><ul>{context.capIssues.map(issue=><li key={issue}>{issue}</li>)}</ul></details>}
    {rows.length===0 ? <p>{filter==='caps' ? 'Chưa có nhóm vốn hóa trong mẫu. Kiểm tra dữ liệu vốn hóa theo phiên.' : 'Chưa có dữ liệu ngành để đọc độ lan tỏa.'}</p> : <>
      <div className="table-scroll sw-table"><table>
        <thead><tr><th scope="col">Ngành / nhóm</th><th scope="col">Giai đoạn</th><th scope="col">Mã tăng · vượt rổ</th><th scope="col">Chênh lệch so rổ</th><th scope="col">GTGD khớp 5 phiên</th><th scope="col">GTGD bỏ mã lớn nhất</th></tr></thead>
        <tbody>{items.map(row=><tr key={row.id} className={`${row.parentId?'sw-subgroup ':''}${row.id===selected?.id?'selected':''}`}>
          <th scope="row"><button type="button" className="sw-pick" aria-pressed={row.id===selected?.id} aria-controls={`${id}-detail`}
            onClick={()=>setActive(row.id)}>{row.name}</button><small>{row.price.covered}/{row.symbols.length} mã đủ giá</small>
            {row.capCoverage && <small>{row.capCoverage.covered}/{row.capCoverage.total} mã toàn ngành có vốn hóa</small>}</th>
          <td><PhaseLabel phase={row.phase} reason={row.reason}/></td>
          <td>{row.price.covered ? <>{row.price.advancing}/{row.price.covered} tăng<Track value={row.price.advancing} max={row.price.covered}/><small>{row.price.beating==null ? 'Chưa đủ mẫu rổ' : `${row.price.beating}/${row.price.covered} vượt rổ`}</small></> : '—'}</td>
          <td>{delta(row.price.relativeReturnPp,' điểm %')}<small>Đà {delta(row.price.accelerationPp,' điểm %')}</small></td>
          <td>{delta(row.turnover.changePct,'%')}<small>{row.turnover.covered}/{row.symbols.length} mã đủ GTGD</small>
            {row.turnover.covered>0 && <small>{row.turnover.advancingAndExpanding} mã tăng giá và GTGD</small>}</td>
          <td>{delta(row.turnover.exLeaderChangePct,'%')}{row.turnover.leaderSymbol&&<small>Bỏ {row.turnover.leaderSymbol}</small>}</td>
        </tr>)}</tbody>
      </table></div>{pager}
      {selected && <div id={`${id}-detail`} className="sw-board-detail" aria-label={`Chi tiết sóng ${selected.name}`}>
        <div><h3>{selected.name}</h3><PhaseLabel phase={selected.phase}/></div>
        <p>{selected.reason}</p>
        {selected.capCoverage && <p>Độ phủ vốn hóa toàn ngành {selected.capCoverage.covered}/{selected.capCoverage.total} mã.</p>}
        <p>Giá trung vị 5 phiên {delta(selected.price.medianReturnPct,'%')} · Tỷ trọng GTGD trong rổ {delta(selected.turnover.shareChangePp,' điểm %')}
          {selected.turnover.leaderSymbol && selected.turnover.leaderSharePct!=null && <> · {selected.turnover.leaderSymbol} chiếm {plain.format(selected.turnover.leaderSharePct)}% GTGD của nhóm</>}.</p>
        <details><summary>{selected.symbols.length} mã thuộc mẫu nhóm</summary>
          <div className="sw-members">{selected.symbols.map(symbol=><span key={symbol}>{onOpen
            ? <button type="button" className="button ghost" onClick={()=>onOpen(symbol)}>{symbol}</button> : symbol}</span>)}</div>
        </details>
      </div>}
    </>}
    <details className="sw-method"><summary>Cách đọc sóng ngành</summary>
      <p>Cần ít nhất {WAVE_RULES.minMembers} mã, đủ giá và GTGD khớp lệnh cho {WAVE_RULES.coveragePct}% nhóm và rổ. Sóng lan tỏa cần ít nhất {WAVE_RULES.priceBreadthPct}% số mã tăng và {WAVE_RULES.priceBreadthPct}% vượt rổ, GTGD tăng ít nhất {WAVE_RULES.turnoverGrowthPct}%, đồng thời GTGD phần còn lại tăng sau khi bỏ mã lớn nhất.</p>
      <p>Giá rổ là lợi suất bình quân mỗi mã một tỷ trọng đầu kỳ. Lớp vốn hóa dùng số có ngày của VNDirect Finfo. Nhóm lớn bắt đầu từ {plain.format(MARKET_CAP_THRESHOLDS.banks/1e9)} tỷ đồng cho ngân hàng và {plain.format(MARKET_CAP_THRESHOLDS.brokers/1e9)} tỷ đồng cho chứng khoán.</p>
      <p>Khi xem một mã, dùng sóng để hiểu bối cảnh. Quyết định mua lấy từ điều kiện điểm vào và ticket của mã.</p>
    </details>
  </section>;
}
