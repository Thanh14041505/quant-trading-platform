import {usePage,Track} from './Browse';
import {useId, useMemo, useState} from 'react';
import type {Analysis} from '../model';
import {DECISIONS} from '../execution';
import type {SectorRotationReport, SectorRotationRow} from './sector-rotation';
import {PARTICIPANT_PERIODS,participantHistory} from '../institutional/participant-history';
import type {ParticipantActorWindow,ParticipantPeriod} from '../institutional/participant-history';
import type {ParticipantHistoryClient} from '../institutional/client';
import {actorCoverage} from '../institutional/ParticipantSummary';
import type {SectorContext} from '../workspace/sector-context';
import {SymbolSectorWave} from './SectorWaveRead';
import './sector-rotation.css';

const plain = new Intl.NumberFormat('vi-VN', {minimumFractionDigits: 0, maximumFractionDigits: 2});
const signed = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 2, signDisplay: 'exceptZero'});
const percent = (value: number | null) => value == null ? '—' : plain.format(value)+'%';
const delta = (value: number | null, unit: string) => value == null ? '—' : signed.format(value)+unit;
const billions = (value: number) => plain.format(value/1e9);
const dateLabel = (date: string) => date.split('-').reverse().join('/');
const shortDay = (date: string) => dateLabel(date).slice(0,5);
const tone = (value: number | null) => value == null || value === 0 ? '' : value > 0 ? 'positive' : 'negative';

const emptyReasons: Partial<Record<SectorRotationReport['status'],string>> = {
  'missing-benchmark': 'Cần VNINDEX để xác định các phiên giao dịch đã chốt.',
  'insufficient-sessions': 'Cần ít nhất 25 phiên VNINDEX đã chốt để so GTGD và độ rộng CMF20.',
  'no-cohort': 'Chưa có mã đủ lịch giá và GTGD khớp lệnh trong cùng hai cửa sổ.',
  'no-turnover': 'Chưa tính được tỷ trọng vì tổng GTGD khớp lệnh của mẫu bằng 0 ở một cửa sổ.',
};

const viewLabels = {
  share: 'Tăng tỷ trọng GTGD',
  value: 'GTGD bình quân gần nhất',
  breadth: 'Độ rộng CMF20 dương',
} as const;

type Ranking = keyof typeof viewLabels;
function measure(row: SectorRotationRow, ranking: Ranking) {
  if (ranking === 'value') return row.avgValue.current;
  if (ranking === 'breadth') {
    const breadth = row.breadth.current;
    return breadth.count ? breadth.positive/breadth.count : -1;
  }
  return row.share.changePp;
}

function readSector(row: SectorRotationRow) {
  const reads: string[] = [];
  if (row.share.changePp > 0 && row.avgValue.changePct != null && row.avgValue.changePct < 0) {
    reads.push('Tỷ trọng tăng trong mẫu dù GTGD bình quân của ngành giảm.');
  }
  if (row.share.changePp > 0 && row.excludingLeaders && row.excludingLeaders.changePp <= 0) {
    reads.push(`Tỷ trọng hết tăng khi bỏ ${row.leaders.map(leader => leader.symbol).join(' và ')} khỏi cả hai cửa sổ.`);
  }
  if (row.share.changePp > 0 && row.persistence.above * 2 <= row.persistence.observed) {
    reads.push('Tỷ trọng chỉ vượt mốc nền ở tối đa một nửa số phiên có thể so.');
  }
  return reads.join(' ');
}

function DailyShares({row}: {row: SectorRotationRow}) {
  const {previous} = row.share;
  const scale = Math.max(previous, ...row.dailyShare.map(day => day.share ?? 0), 1);
  const pct = (value: number) => `${value / scale * 100}%`;
  return <div className="sector-rotation-daily">
    <h4>Tỷ trọng từng phiên</h4>
    <p>Mốc so từ 5 phiên trước <strong>{percent(previous)}</strong></p>
    <ul>{row.dailyShare.map(day => <li key={day.date}>
      <time dateTime={day.date}>{shortDay(day.date)}</time>
      <span className="sector-rotation-track" aria-hidden="true">
        {day.share != null && <span className={day.share > previous ? 'above' : ''} style={{width: pct(day.share)}} />}
        <i style={{left: pct(previous)}} />
      </span>
      <b>{percent(day.share)}</b>
    </li>)}</ul>
  </div>;
}

function ParticipantMetric({label, stats}: {label:string; stats:ParticipantActorWindow}) {
  return <div>
    <dt>{label}</dt>
    <dd className={tone(stats.net)}>{actorCoverage(stats)}</dd>
    <dd>{stats.covered}/{stats.expected} mã–phiên · phiên gần nhất {stats.latest ? dateLabel(stats.latest) : 'chưa có'}</dd>
  </div>;
}

export function SectorRotationView({report, analyses, participants, calendar, mode, onOpen, sectorContext}: {
  report: SectorRotationReport;
  analyses: readonly Analysis[];
  participants: ParticipantHistoryClient;
  calendar: readonly string[];
  mode: 'live'|'demo';
  onOpen?: (symbol: string) => void;
  sectorContext?: SectorContext;
}) {
  const [ranking, setRanking] = useState<Ranking>('share');
  const [selected, setSelected] = useState('');
  const [period,setPeriod] = useState<ParticipantPeriod>(5);
  const detail = useId();
  const rows = useMemo(() => [...report.sectors].sort((a,b) => measure(b,ranking)-measure(a,ranking) || b.count-a.count || a.name.localeCompare(b.name,'vi')), [report.sectors,ranking]);
  const {items,pager}=usePage(rows,ranking);
  const maxChange=Math.max(0,...rows.map(s=>Math.abs(s.share.changePp??0)));
  const row = items.find(sector => sector.id===selected) ?? items.find(sector => sector.count>=3) ?? items[0];
  const stockBySymbol = useMemo(() => new Map(analyses.map(a => [a.row.symbol,a])), [analyses]);
  const history = useMemo(() => participantHistory({rows:participants.rows,symbols:row?.members??[],calendar,asOf:report.asOf}),
    [participants.rows,row,calendar,report.asOf]);
  const cafe = history.scope.windows[period];
  const {windows, market, coverage} = report;
  const insight = row ? readSector(row) : '';

  return <section className="panel sector-rotation" aria-labelledby={detail+'-title'}>
    <header className="sector-rotation-head">
      <div><h2 id={detail+'-title'}>Dòng tiền khớp lệnh</h2>
        <p>{windows ? `So ${dateLabel(windows.previous.from)}–${dateLabel(windows.previous.to)} với ${dateLabel(windows.current.from)}–${dateLabel(windows.current.to)} · 5 phiên mỗi cửa sổ` : 'So 5 phiên gần nhất với 5 phiên trước trên cùng mẫu mã'}</p>
      </div>
      {rows.length>0 && <label>Sắp xếp <select value={ranking} onChange={e => setRanking(e.target.value as Ranking)}>
        {Object.entries(viewLabels).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>}
    </header>

    <div className="sector-rotation-coverage">
      <span><b>{coverage.matched}/{coverage.requested}</b> mã trong mẫu so sánh</span>
      {market && <span>GTGD mẫu <b>{billions(market.previous)} → {billions(market.current)} tỷ/phiên</b> · <b className={tone(market.changePct)}>{delta(market.changePct,'%')}</b></span>}
      {report.sources.length>0 && <span>Nguồn GTGD {report.sources.join(' · ')}</span>}
    </div>
    {windows && <p className="sector-rotation-note">
      {coverage.missingPrice} mã thiếu giá cùng phiên · {coverage.missingActivity} thiếu GTGD khớp lệnh đủ 10 phiên · {coverage.zeroTurnover} không phát sinh GTGD cả hai cửa sổ.
      {coverage.unclassified>0 && ` ${coverage.unclassified} mã đủ mẫu chưa phân ngành vẫn có trong tổng GTGD mẫu.`}
    </p>}

    {!rows.length ? <>
      <p className="sector-rotation-empty">{mode==='demo' ? 'Demo có giá và khối lượng tổng hợp. Xem phần CMF và RS bên dưới.' :
        emptyReasons[report.status] ?? 'Mẫu GTGD đã có nhưng chưa ghép được phân ngành. Đồng bộ phân ngành để xem xếp hạng.'}</p>
      {mode==='live' && <a className="button ghost" href="#institutional">Tra khối ngoại &amp; tự doanh</a>}
    </> : <>
      <div className="table-scroll sector-rotation-table">
        <table>
          <thead><tr>
            <th scope="col">Ngành</th>
            <th scope="col">Tỷ trọng GTGD</th>
            <th scope="col">GTGD bình quân</th>
            <th scope="col">Phiên vượt mốc nền</th>
            <th scope="col">CMF20 dương</th>
            <th scope="col">Bỏ hai mã lớn</th>
          </tr></thead>
          <tbody>{items.map(sector => <tr key={sector.id} className={sector.id===row?.id ? 'selected' : ''}>
            <th scope="row"><button type="button" className="sector-rotation-pick" aria-pressed={sector.id===row?.id} aria-controls={detail} onClick={() => setSelected(sector.id)}>{sector.name}</button>
              <small>{sector.count}/{sector.scopeCount} mã{sector.count<3 && ' · mẫu ít mã'}</small></th>
            <td><b className={tone(sector.share.changePp)}>{delta(sector.share.changePp,' điểm %')}</b><Track value={sector.share.changePp} max={maxChange} signed/><small>{percent(sector.share.previous)} → {percent(sector.share.current)}</small></td>
            <td><b className={tone(sector.avgValue.changePct)}>{delta(sector.avgValue.changePct,'%')}</b><small>{billions(sector.avgValue.previous)} → {billions(sector.avgValue.current)} tỷ/phiên</small></td>
            <td><b>{sector.persistence.above}/{sector.persistence.observed}</b><small>{sector.persistence.observed<5 ? 'Phiên so được' : 'So mốc 5 phiên trước'}</small></td>
            <td><b>{sector.breadth.previous.positive}/{sector.breadth.previous.count} → {sector.breadth.current.positive}/{sector.breadth.current.count}</b></td>
            <td><b className={tone(sector.excludingLeaders?.changePp ?? null)}>{delta(sector.excludingLeaders?.changePp ?? null,' điểm %')}</b>
              {sector.leaderShare!=null && <small>{sector.leaders.length===1 ? 'Một mã chiếm' : 'Hai mã chiếm'} {percent(sector.leaderShare)}</small>}</td>
          </tr>)}</tbody>
        </table>
      </div>

      {pager}
      {row && <section id={detail} className="sector-rotation-detail" aria-label={`Chi tiết dòng tiền ${row.name}`}>
        <div className="sector-rotation-detail-head">
          <h3>{row.name}</h3>
          <span>Trung vị RS5 so VNINDEX <b className={tone(row.relativeReturnPct)}>{delta(row.relativeReturnPct,'%')}</b></span>
        </div>
        {insight && <p className="sector-rotation-insight">{insight}</p>}
        <div className="sector-rotation-evidence">
          <DailyShares row={row}/>
          <div>
            <h4>{row.leaders.length===2 ? 'Hai mã có GTGD lớn nhất' : 'Mã có GTGD lớn nhất'}</h4>
            <ul className="sector-rotation-leaders">{row.leaders.map(member => <li key={member.symbol}>
              <b>{member.symbol}</b><span>{percent(member.share)} GTGD ngành</span>
            </li>)}</ul>
            <p>{row.excludingLeaders
              ? <>Bỏ {row.leaders.map(leader => leader.symbol).join(' & ')} khỏi ngành và tổng mẫu ở cả hai cửa sổ. Tỷ trọng {percent(row.excludingLeaders.previous)} → {percent(row.excludingLeaders.current)}.</>
              : row.leaders.length===0 ? 'Ngành không có GTGD khớp lệnh trong cửa sổ gần nhất.'
                : <>Chưa so được phần còn lại · {row.remainingCount} mã sau khi bỏ {row.leaders.length} mã lớn.</>}</p>
          </div>
        </div>
        <div className="table-scroll sector-rotation-table">
          <table>
            <caption>Mức đóng góp vào GTGD của ngành và kế hoạch của từng mã</caption>
            <thead><tr><th scope="col">Mã</th><th scope="col">Tỷ trọng trong ngành</th><th scope="col">Đổi GTGD</th><th scope="col">CMF20 và RS5</th><th scope="col">Chiến thuật và trạng thái Scanner</th></tr></thead>
            <tbody>{row.memberRows.map(member => {
              const stock = stockBySymbol.get(member.symbol);
              const plan = stock?.playbooks.find(plan => plan.id===stock.primaryId);
              const change = (member.currentValue-member.previousValue)/5e9;
              return <tr key={member.symbol}>
                <th scope="row">{stock && onOpen ? <button type="button" className="rc-ticker" aria-label={`Mở chart ${member.symbol}`} onClick={() => onOpen(member.symbol)}>{member.symbol}</button> : member.symbol}</th>
                <td>{percent(member.previousShare)} → <b>{percent(member.currentShare)}</b></td>
                <td className={tone(change)}>{delta(change,' tỷ/phiên')}</td>
                <td><b className={tone(member.cmf20)}>{member.cmf20 == null ? '—' : signed.format(member.cmf20)}</b><small>RS5 {delta(member.relativeReturnPct,'%')}</small></td>
                <td>{plan?.name ?? 'Chưa có setup chủ đạo'}<small>{stock ? DECISIONS[stock.decision] : 'Chưa có phân tích'}</small>
                  <SymbolSectorWave context={sectorContext} symbol={member.symbol} asOf={report.asOf}/></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        {mode==='live' && <div className="sector-rotation-cafef">
          <h4>Giao dịch ròng · {history.asOf ? dateLabel(history.asOf) : 'chờ lịch phiên'}</h4>
          <label>Cửa sổ giao dịch ròng <select value={period} onChange={e=>setPeriod(Number(e.target.value) as ParticipantPeriod)}>
            {PARTICIPANT_PERIODS.map(value=><option key={value} value={value}>{value} phiên</option>)}
          </select></label>
          <dl><ParticipantMetric label="Khối ngoại · VNDirect" stats={cafe.foreign}/><ParticipantMetric label="Tự doanh · CafeF + CRQuant" stats={cafe.proprietary}/></dl>
          <div className="session-plan-actions">
            <button type="button" className="button ghost" disabled={!participants.ready||participants.loading||participants.retryAt!=null}
              onClick={()=>void participants.load(row.members,report.asOf??undefined)}>Đồng bộ {row.members.length} mã trong ngành</button>
            <a className="button ghost" href="#institutional">Mở ma trận khối ngoại &amp; tự doanh</a>
          </div>
          {participants.loading && participants.progress && <p role="status">Đã tra {participants.progress.done}/{participants.progress.total} mã.</p>}
          {participants.retryAt!=null && <p role="status">CRQuant giới hạn lượt tải. Có thể tiếp tục lúc {new Date(participants.retryAt).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}.</p>}
        </div>}
      </section>}
    </>}
    <details className="sector-rotation-method">
      <summary>Cách tính và phạm vi so sánh</summary>
      <p>Tỷ trọng dùng tổng GTGD khớp lệnh của ngành chia cho tổng GTGD trong mẫu quét, tính riêng trên mỗi cửa sổ 5 phiên. Các mã giữ nguyên ở cả hai cửa sổ. Phiên vượt mốc nền có tỷ trọng riêng ngày cao hơn tỷ trọng gộp 5 phiên trước.</p>
      <p>CMF20 suy ra áp lực mua bán từ vị trí giá đóng cửa trong nến và khối lượng. RS5 so hiệu suất giá 5 phiên của mã với VNINDEX. Số ròng khối ngoại từ VNDirect và tự doanh từ CafeF, bổ sung CRQuant, được ghép theo ngày giao dịch.</p>
    </details>
  </section>;
}
