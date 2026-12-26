import {Track,usePage} from './Browse';
import {useId, useMemo, useState} from 'react';
import type {Feed} from '../model';
import type {ScanRelativeHorizon, ScanRelativeReport} from '../workspace/scan-relative';
import type {ScanPeerGroups, ScanPeerMembership} from '../workspace/scan-peer-groups';
import type {SectorContext} from '../workspace/sector-context';
import {relativeLeaderReport} from './relative-leaders';
import {SymbolSectorWave} from './SectorWaveRead';
import './relative-leaders.css';

const PERIODS = [5, 10, 20] as const;
type Period = typeof PERIODS[number];
type LiquidityFilter = 'ALL' | 'MATCHED' | 'ESTIMATED';
type VolumeFilter = 'ALL' | 'LOW' | 'NORMAL' | 'HIGH';
type LeaderReport = ReturnType<typeof relativeLeaderReport>;
type Leader = LeaderReport['rows'][number];
type Read = {read: ScanRelativeHorizon; peers: number};

const number = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 2});
const signed = new Intl.NumberFormat('vi-VN', {signDisplay: 'exceptZero', maximumFractionDigits: 2});
const metric = (value: number | null | undefined, unit: string) => value == null ? '—' : `${signed.format(value)}${unit}`;
const tone = (value: number | null | undefined) => value == null || value === 0 ? undefined : value > 0 ? 'positive' : 'negative';
const amount = (value: number | null) => value == null ? '—' : `${number.format(value / 1e9)} tỷ`;
const ratio = (value: number | null) => value == null ? '—' : `${number.format(value)}×`;
const dateLabel = (value: string) => value.split('-').reverse().join('/');
const basisLabels = {MATCHED: 'Khớp lệnh VNDirect', ESTIMATED: 'Ước tính OHLCV'};
const liquidityLabels = {UNAVAILABLE: 'Chưa đo được thanh khoản', THIN: 'Ít phiên có giao dịch', BELOW_FLOOR: 'Dưới ngưỡng GTGD', PASS: 'Đạt ngưỡng đối chiếu'};
const volumeLabels = {LOW: 'Thấp', NORMAL: 'Bình thường', HIGH: 'Cao', UNAVAILABLE: 'Thiếu nền so sánh'};

interface Props {
  feeds: Record<string, Feed>;
  scope: readonly string[];
  relative: ScanRelativeReport;
  industry: ScanPeerMembership;
  peerGroups?: ScanPeerGroups;
  mode: 'live' | 'demo';
  minValueM: number;
  onOpen?: (symbol: string) => void;
  onSyncIndustries?: () => void;
  syncing?: boolean;
  syncStatus?: string;
  onScanner?: (period: Period) => void;
  sectorContext?: SectorContext;
}

function ScopeRead({reading, benchmark = 'Rổ'}: {reading: Read | null | undefined;benchmark?: string}) {
  return reading ? <>
    <strong className={tone(reading.read.excessPp)}>{metric(reading.read.excessPp, ' điểm %')}</strong>
    <small>{benchmark} {metric(reading.read.universeReturnPct, '%')} · {reading.peers} mã khác</small>
  </> : <span className="relative-muted">Thiếu mẫu</span>;
}

function PriceRead({reading}: {reading: Read | null | undefined}) {
  if (!reading) return <span className="relative-muted">Thiếu mẫu</span>;
  const {stockReturnPct, excessPp} = reading.read;
  return <>
    <strong className={tone(stockReturnPct)}>{metric(stockReturnPct, '%')}</strong>
    {stockReturnPct < 0 && excessPp > 0 && <small>Giảm ít hơn rổ</small>}
  </>;
}

function TradeValue({liquidity}: {liquidity: Leader['liquidity']}) {
  return <>
    <strong>{amount(liquidity.medianValue)}</strong>
    <small>{liquidity.basis ? basisLabels[liquidity.basis] : 'Thiếu nguồn'}{liquidity.tradedDays != null && ` · ${liquidity.tradedDays}/${liquidity.sessions} phiên có giao dịch`}</small>
    {liquidity.ratio != null && <small>So nền GTGD 20 trước · {ratio(liquidity.ratio)}</small>}
    {liquidity.context !== 'PASS' && <small className="relative-caution">{liquidityLabels[liquidity.context]}</small>}
  </>;
}

function VolumeContext({liquidity}: {liquidity: Leader['liquidity']}) {
  return <>
    <strong className={liquidity.volumeContext === 'LOW' ? 'relative-caution' : undefined}>{volumeLabels[liquidity.volumeContext]}</strong>
    {liquidity.volumeRatio != null && <small>{ratio(liquidity.volumeRatio)} · {liquidity.volumeBasis === 'MATCHED' ? 'KL khớp lệnh' : 'KL nến D1'}</small>}
  </>;
}

function LeaderEvidence({row, period, id}: {row: Leader; period: Period; id: string}) {
  return <section className="relative-leader-detail" id={id} aria-label={`Đối chiếu các kỳ của ${row.symbol}`}>
    <h3>{row.symbol} · đối chiếu lợi suất</h3>
    <div className="table-scroll relative-leaders-table">
      <table>
        <thead><tr><th scope="col">Kỳ giá</th><th scope="col">Lợi suất mã</th><th scope="col">So toàn rổ</th><th scope="col">So {row.sector?.name ?? 'ngành'}</th></tr></thead>
        <tbody>{PERIODS.map(window => {
          const market = row.marketHorizons[window], sector = row.industryHorizons[window];
          const reading = market ?? sector;
          return <tr key={window} className={window === period ? 'selected' : undefined}>
            <th scope="row">{window} phiên{reading && <small>{dateLabel(reading.read.from)} → {dateLabel(reading.read.to)}</small>}</th>
            <td><PriceRead reading={reading}/></td>
            <td><ScopeRead reading={market}/></td>
            <td><ScopeRead reading={sector} benchmark="Ngành"/>{sector?.peers === 1 && <small>So tham khảo với một mã</small>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <p>GTGD nền 20 phiên trước {row.liquidity.previousMedianValue == null ? 'thiếu dữ liệu cùng nguồn' : `${amount(row.liquidity.previousMedianValue)}/phiên`}.
      {row.liquidity.previousVolumeMedian != null && ` Khối lượng nền ${number.format(row.liquidity.previousVolumeMedian)} cp/phiên.`}
      {` Bối cảnh thanh khoản theo kỳ ${period} phiên đang chọn.`}</p>
  </section>;
}

function IndustryShortlist({rows, onSelect}: {rows: Leader[];onSelect: (id: string) => void}) {
  const first = new Map<string, {sector: NonNullable<Leader['sector']>; symbol: string; count: number}>();
  for (const row of rows) {
    if (!row.sector) continue;
    const current = first.get(row.sector.id);
    if (current) current.count++;
    else first.set(row.sector.id,{sector:row.sector,symbol:row.symbol,count:1});
  }
  if (!first.size) return null;
  return <details className="relative-method"><summary>Ngành có mã trong top đang xem</summary>
    <ul className="relative-industry-rows">{[...first.values()].map(({sector,symbol,count}) => <li key={sector.id}>
      <button type="button" className="button ghost" onClick={() => onSelect(sector.id)}>{sector.name}</button><span>{count} mã · hạng cao nhất {symbol}</span>
    </li>)}</ul>
  </details>;
}

function EmptyResult({report, minimumValue, volume}: {report: LeaderReport; minimumValue: number; volume: VolumeFilter}) {
  const {coverage, period} = report;
  if (!coverage.requested) return <p className="relative-empty">Rổ này chưa có mã để so sánh.</p>;
  if (!report.asOf) return <p className="relative-empty">Chưa xác định được lịch nến ngày đã chốt để so {period} phiên.</p>;
  if (report.comparison === 'SECTOR' && report.status === 'insufficient-cohort') return <p className="relative-empty">Ngành cần ít nhất 3 mã đủ giá cùng lịch để xếp hạng. Kỳ {period} phiên hiện có {coverage.priceEligible}/{coverage.requested} mã.</p>;
  if (!coverage.priceEligible || !coverage.ranked) return <p className="relative-empty">Thiếu mã cùng lịch giá để làm đối chứng trong khung {period} phiên.</p>;
  return <p className="relative-empty">Chưa có mã phù hợp bộ lọc đang chọn{minimumValue > 0 ? ` · GTGD từ ${amount(minimumValue)}/phiên` : ''}{volume !== 'ALL' ? ` · khối lượng ${volumeLabels[volume].toLowerCase()} so nền` : ''}.</p>;
}

export function RelativeLeaders({feeds, scope, relative, industry, peerGroups, mode, minValueM, onOpen,
  onSyncIndustries, syncing = false, syncStatus, onScanner, sectorContext}: Props) {
  const title = useId();
  const [period, setPeriod] = useState<Period>(5);
  const [activeSector, setActiveSector] = useState('');
  const [manualMin, setManualMin] = useState<string | null>(null);
  const [basis, setBasis] = useState<LiquidityFilter>('ALL');
  const [applyFloor, setApplyFloor] = useState(false);
  const [volume, setVolume] = useState<VolumeFilter>('ALL');
  const [opened, setOpened] = useState<string | null>(null);
  const defaultMin = Number.isFinite(minValueM) ? Math.max(0, minValueM) * 1e6 : 0;
  const enteredMin = manualMin == null || manualMin.trim() === '' ? NaN : Number(manualMin) * 1e9;
  const invalidMin = manualMin != null && manualMin.trim() !== '' && (!Number.isFinite(enteredMin) || enteredMin < 0);
  const minimumValue = Number.isFinite(enteredMin) && enteredMin >= 0 ? enteredMin : defaultMin;
  const report = useMemo(() => relativeLeaderReport(feeds, scope, relative, industry,
    {period,sectorId:activeSector || null,minimumValue,liquidityFilter:basis,applyFloor,volumeFilter:volume},peerGroups),
    [feeds, scope, relative, industry, period, activeSector, minimumValue, basis, applyFloor, volume, peerGroups]);
  const {coverage, rows, sectors} = report;
  const missingSector = Math.max(0, relative.requested - sectors.reduce((total, sector) => total + sector.requested, 0));
  const leading = report.comparison === 'SECTOR' ? 'ngành' : 'rổ';
  const scale=Math.max(0,...rows.map(row=>Math.abs((report.comparison==='SECTOR'?row.industry:row.market)?.read.excessPp??0)));
  const {items,pager}=usePage(rows,[period,activeSector,minimumValue,basis,applyFloor,volume].join("/"),5);
  const picked = items.find(row => row.symbol === opened);
  const selectedName = activeSector ? report.sectorName ?? 'Ngành chưa có trong rổ' : 'Toàn rổ đã quét';
  const selectSector = (id: string) => {
    setActiveSector(id);
    setOpened(null);
  };

  return <section className="panel relative-leaders" aria-labelledby={`${title}-title`}>
    <header className="relative-leaders-head">
      <div>
        <h2 id={`${title}-title`}>Top 10 sức mạnh tương đối</h2>
        <p>{selectedName}{report.asOf && <> · nến D1 đã chốt đến <time dateTime={report.asOf}>{dateLabel(report.asOf)}</time></>}</p>
      </div>
      <small className="relative-source" title="Xếp theo chênh lệch lợi suất giá, rổ chia vốn đều đầu kỳ và loại chính mã đang xét.">
        {mode === 'demo' ? 'Demo · OHLCV tổng hợp' : 'Giá D1 · Nến đã chốt'}
      </small>
    </header>

    <div className="relative-leaders-controls">
      <div className="relative-periods" role="group" aria-label="Số phiên so sánh">
        {PERIODS.map(window => <button key={window} type="button" className="button ghost" aria-pressed={period === window} onClick={() => setPeriod(window)}>{window} phiên</button>)}
      </div>
      <label>Rổ đối chứng<select value={activeSector} onChange={event => selectSector(event.target.value)}>
        <option value="">Toàn rổ đã quét</option>
        {activeSector && !sectors.some(group => group.id === activeSector) && <option value={activeSector}>Ngành chưa có trong rổ</option>}
        {sectors.map(sector => <option key={sector.id} value={sector.id}>{sector.name} · {sector.requested} mã</option>)}
      </select></label>
      <label className="relative-floor"><input type="checkbox" checked={applyFloor} onChange={event => setApplyFloor(event.target.checked)}/> Đạt ngưỡng thanh khoản</label>
      {applyFloor && <label>GTGD trung vị tối thiểu (tỷ/phiên)<input type="number" min="0" step="any" inputMode="decimal" aria-invalid={invalidMin}
        value={manualMin ?? defaultMin / 1e9} onChange={event => setManualMin(event.target.value)}/></label>}
      <label>Nguồn GTGD<select value={basis} onChange={event => setBasis(event.target.value as LiquidityFilter)}>
        <option value="ALL">Khớp lệnh hoặc ước tính</option>
        <option value="MATCHED">Chỉ GTGD khớp lệnh</option>
        <option value="ESTIMATED">Chỉ ước tính OHLCV</option>
      </select></label>
      <label>Khối lượng so nền<select value={volume} onChange={event => setVolume(event.target.value as VolumeFilter)}>
        <option value="ALL">Mọi mức</option>
        <option value="LOW">Thấp</option>
        <option value="NORMAL">Bình thường</option>
        <option value="HIGH">Cao</option>
      </select></label>
    </div>
    {applyFloor && invalidMin && <p className="amber-text" role="status">Nhập ngưỡng GTGD từ 0 trở lên. Đang dùng ngưỡng Cài đặt.</p>}
    <div className="relative-leaders-actions">
      {applyFloor && manualMin != null && <button type="button" className="button ghost" onClick={() => setManualMin(null)}>Dùng ngưỡng Cài đặt · {amount(defaultMin)}</button>}
      {mode === 'live' && onSyncIndustries && <button type="button" className="button ghost" disabled={syncing} onClick={onSyncIndustries}>{syncing ? 'Đang tải phân ngành…' : 'Đồng bộ phân ngành'}</button>}
      {onScanner && <button type="button" className="button ghost" onClick={() => onScanner(period)}>Scanner toàn rổ · RS{period}</button>}
    </div>
    {syncStatus && <p role="status" className="relative-muted">{syncStatus}</p>}
    <p className="relative-coverage" aria-live="polite">
      <b>{coverage.priceEligible}/{coverage.requested}</b> mã đủ giá cùng lịch · <b>{coverage.ranked}</b> mã có đối chứng · <b>{coverage.passingFilter}</b> mã trong danh sách sau lọc
      {report.calendarSource && ` · lịch ${report.calendarSource === 'VNINDEX' ? 'VNINDEX' : 'đồng thuận trong rổ'}`}
    </p>
    {(coverage.missingLiquidity > 0 || missingSector > 0) && <p className="relative-muted">
      {[coverage.missingLiquidity > 0 ? `${coverage.missingLiquidity} mã chưa đủ dữ liệu GTGD` : '', missingSector > 0 ? `${missingSector} mã trong rổ chưa ghép ngành` : ''].filter(Boolean).join(' · ')}.
    </p>}
    {rows.length ? <div className="table-scroll relative-leaders-table"><table>
      <thead><tr><th scope="col">Hạng gốc / mã</th><th scope="col">Lợi suất mã</th><th scope="col">Chênh so {leading}</th><th scope="col">GTGD trung vị {period} phiên</th><th scope="col">Khối lượng so nền 20 phiên trước</th><th scope="col">Đối chiếu các kỳ</th></tr></thead>
      <tbody>{items.map(row => {
        const result = report.comparison === 'SECTOR' ? row.industry : row.market;
        const expanded = picked?.symbol === row.symbol;
        return <tr key={row.symbol} className={expanded ? 'selected' : undefined}>
          <th scope="row"><span className="relative-rank">#{row.rank}</span> {onOpen ? <button type="button" className="rc-ticker" aria-label={`Mở chart ${row.symbol}`} onClick={() => onOpen(row.symbol)}>{row.symbol}</button> : <b>{row.symbol}</b>}
            {sectorContext ? <SymbolSectorWave context={sectorContext} symbol={row.symbol} asOf={report.asOf}/>
              : row.sector && report.comparison === 'SCAN' && <small>{row.sector.name}</small>}</th>
          <td><PriceRead reading={result}/></td>
          <td><Track value={result?.read.excessPp} max={scale} signed/><ScopeRead reading={result} benchmark={report.comparison === 'SECTOR' ? 'Ngành' : 'Rổ'}/></td>
          <td><TradeValue liquidity={row.liquidity}/></td>
          <td><VolumeContext liquidity={row.liquidity}/></td>
          <td><button type="button" className="button ghost" aria-label={`Đối chiếu 5, 10 và 20 phiên ${row.symbol}`} aria-expanded={expanded} aria-controls={expanded ? `${title}-details` : undefined}
            onClick={() => setOpened(expanded ? null : row.symbol)}>{expanded ? 'Thu gọn' : 'Chi tiết'}</button></td>
        </tr>;
      })}</tbody>
    </table></div> : <EmptyResult report={report} minimumValue={applyFloor ? minimumValue : 0} volume={volume}/>}
    {pager}
    {picked && <LeaderEvidence row={picked} id={`${title}-details`} period={period}/>}
    {!activeSector && <IndustryShortlist rows={rows} onSelect={selectSector}/>}

    <details className="relative-method"><summary>Cách tính và giới hạn mẫu</summary>
      <p>Thứ tự dựa trên chênh lợi suất của kỳ chọn. Rổ chia vốn đều đầu kỳ giữa các mã đủ giá cùng lịch và loại chính mã đang xét. Cần ít nhất hai mã khác để xếp hạng trong ngành. Các bộ lọc giữ nguyên hạng giá gốc.</p>
      <p>GTGD là trung vị theo phiên. Nguồn OHLCV ước tính GTGD bằng giá đóng cửa nhân khối lượng. Ngưỡng thanh khoản dùng GTGD và yêu cầu ít nhất 80% phiên có giao dịch trong kỳ.</p>
      <p>So khối lượng trung vị trong kỳ với 20 phiên trước đó của chính mã. Thấp dưới 0,8×, bình thường từ 0,8× đến dưới 1,3×, cao từ 1,3×. Đây là thống kê khối lượng giao dịch.</p>
    </details>
  </section>;
}
