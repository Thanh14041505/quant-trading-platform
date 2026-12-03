import {fmt} from '../model';
import type {ScanRelativeHorizon, ScanRelativePeriod, ScanRelativeRow} from './scan-relative';

export const scanPp = (value: number) => `${value>0?'+':''}${fmt(value,2)} điểm %`;
const pct = (value: number) => `${value>0?'+':''}${fmt(value,2)}%`;
const strengthTone = (value: number) => value>0?'positive':value<0?'negative':'';

export function ScanRelativeCell({row}: {row?: ScanRelativeRow}) {
  if (!row) return <small title="Thiếu mẫu nến chốt cùng ngày">—</small>;
  return <span className="scan-relative-cell">
    {([5,10,20] as const).map(n=>{
      const value=row.horizons[n]?.excessPp;
      return <small key={n}><b>{n} phiên</b> {value==null?<span title="Chưa có 21 nến đồng phiên hoặc bản lưu chưa có RS20">—</span>:
        <span className={strengthTone(value)}>{scanPp(value)}</span>}</small>;
    })}
  </span>;
}

function Horizon({value, days, peers}: {value: ScanRelativeHorizon; days: ScanRelativePeriod; peers:number}) {
  const down = value.downDays;
  return <div className="scan-relative-horizon">
    <h4>{days} phiên · <b className={strengthTone(value.excessPp)}>{scanPp(value.excessPp)}</b></h4>
    <p>Mã <b>{pct(value.stockReturnPct)}</b> · mẫu <b>{pct(value.universeReturnPct)}</b> · vượt mẫu {value.beatingDays}/{days} phiên · {peers} mã đối chứng.</p>
    {down.count>0 && down.stockReturnPct!=null && down.universeReturnPct!=null &&
      <p>Trong {down.count} phiên mẫu giảm, mã giữ hoặc tăng {down.nonNegative} phiên. Lợi suất gộp các phiên đó {pct(down.stockReturnPct)} · mẫu {pct(down.universeReturnPct)}.</p>}
  </div>;
}

export function ScanRelativeEvidence({row}: {row?: ScanRelativeRow}) {
  if (!row) return <p className="session-plan-muted">Chưa đủ nến đồng phiên để so sức mạnh với mẫu quét.</p>;
  return <div>
    <p className="session-plan-muted">Rổ đối chứng loại mã đang xét và dùng cùng lịch đóng cửa. Kỳ 20 phiên có thể có mẫu khác kỳ 5/10.</p>
    <div className="scan-relative-evidence">
      <Horizon value={row.horizons[5]} days={5} peers={row.peers}/>
      <Horizon value={row.horizons[10]} days={10} peers={row.peers}/>
      {row.horizons[20]?<Horizon value={row.horizons[20]} days={20} peers={row.horizons[20].peers}/>:
        <div className="scan-relative-horizon"><h4>20 phiên · —</h4><p>Chưa có mẫu 21 nến cùng lịch. Bản lưu cũ có thể chỉ có 5 và 10 phiên.</p></div>}
    </div>
  </div>;
}
