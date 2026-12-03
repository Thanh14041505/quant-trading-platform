import {fmt} from '../model';
import type {ScanRelativeHorizon, ScanRelativeRow} from './scan-relative';

export const scanPp = (value: number) => `${value>0?'+':''}${fmt(value,2)} điểm %`;
const pct = (value: number) => `${value>0?'+':''}${fmt(value,2)}%`;
const strengthTone = (value: number) => value>0?'positive':value<0?'negative':'';

export function ScanRelativeCell({row}: {row?: ScanRelativeRow}) {
  if (!row) return <small title="Thiếu mẫu nến chốt cùng ngày">—</small>;
  return <span className="scan-relative-cell">
    {([5,10] as const).map(n=><small key={n}><b>{n} phiên</b> <span className={strengthTone(row.horizons[n].excessPp)}>{scanPp(row.horizons[n].excessPp)}</span></small>)}
  </span>;
}

function Horizon({value, days}: {value: ScanRelativeHorizon; days: 5|10}) {
  const down = value.downDays;
  return <div className="scan-relative-horizon">
    <h4>{days} phiên · <b className={strengthTone(value.excessPp)}>{scanPp(value.excessPp)}</b></h4>
    <p>Mã <b>{pct(value.stockReturnPct)}</b> · mẫu <b>{pct(value.universeReturnPct)}</b> · vượt mẫu {value.beatingDays}/{days} phiên.</p>
    {down.count>0 && down.stockReturnPct!=null && down.universeReturnPct!=null &&
      <p>Trong {down.count} phiên mẫu giảm, mã giữ hoặc tăng {down.nonNegative} phiên. Lợi suất gộp các phiên đó {pct(down.stockReturnPct)} · mẫu {pct(down.universeReturnPct)}.</p>}
  </div>;
}

export function ScanRelativeEvidence({row}: {row?: ScanRelativeRow}) {
  if (!row) return <p className="session-plan-muted">Chưa đủ nến đồng phiên để so sức mạnh với mẫu quét.</p>;
  return <div>
    <p className="session-plan-muted">So với {row.peers} mã khác đủ cùng lịch giá trong danh sách quét.</p>
    <div className="scan-relative-evidence">
      <Horizon value={row.horizons[5]} days={5}/>
      <Horizon value={row.horizons[10]} days={10}/>
    </div>
  </div>;
}
