import { useState } from 'react';
import { EXECUTION_REASONS } from './strategy-lab/diagnosis';
import type { SignalAudit } from './backtest';
import { price, fmt } from './model';
import { vnDateFromUnix as day } from './quant/dates';
const labels: Record<SignalAudit['status'], string> = {
  QUEUED: 'Đã xếp chờ open kế tiếp',
  WAIT_NEXT_SESSION: 'Chưa có phiên kế tiếp trong dữ liệu — chưa mô phỏng mua',
  POSITION_OPEN: 'Rule còn đúng khi đang giữ vị thế — không mở lệnh thứ hai',
  FILLED_OPEN: 'Đã mua, vị thế chưa đóng',
  FILLED_CLOSED: 'Đã mua và đóng',
  SKIPPED: 'Không khớp: xem vốn, lô, volume, gap/SL và settlement',
};
export function SignalHistory({
  rows,
  currentPrice,
  onSelect,
}: {
  rows?: SignalAudit[];
  currentPrice?: number;
  onSelect?: (time: number) => void;
}) {
  const [all, setAll] = useState(false);
  return (
    <details className="signal-history" open>
      <summary>Tín hiệu kỹ thuật ({rows?.length ?? 0}) · gồm cả tín hiệu chưa thành lệnh</summary>
      <p>
        Ngày signal là ngày quy tắc được thỏa mãn, không phải ngày mua. Một rule có thể đúng nhiều nến liên tiếp. Bảng
        lệnh đã đóng bên dưới không chứa tín hiệu cuối kỳ đang chờ phiên sau hoặc lệnh chưa bán. Mức thay đổi giá là
        close so với close, chưa trừ phí và không phải lợi nhuận thực hiện.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Ngày signal</th>
              <th>Close signal</th>
              <th>Close cuối cửa sổ / thay đổi</th>
              <th>Trạng thái mô phỏng</th>
            </tr>
          </thead>
          <tbody>
            {rows
              ?.slice(all ? 0 : -12)
              .reverse()
              .map((r) => (
                <tr key={r.signalTime}>
                  <td>
                    {r.status === 'FILLED_CLOSED' && onSelect ? (
                      <button className="ticker" onClick={() => onSelect(r.signalTime)}>
                        {day(r.signalTime)}
                      </button>
                    ) : (
                      day(r.signalTime)
                    )}
                  </td>
                  <td>{price(r.close)}</td>
                  <td>
                    {currentPrice != null
                      ? `${price(currentPrice)} / ${fmt((currentPrice / r.close - 1) * 100, 2)}%`
                      : 'N/A'}
                  </td>
                  <td>
                    {r.reasons?.length ? r.reasons.map((k) => EXECUTION_REASONS[k] ?? k).join(' · ') : labels[r.status]}
                    {r.trigger && <small>{r.trigger}</small>}
                    {r.entryTime && (
                      <small>
                        Mua {day(r.entryTime)}
                        {r.exitTime ? ` · bán ${day(r.exitTime)}` : ''}
                      </small>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!rows?.length && <p>Không có tín hiệu đủ điều kiện trong cửa sổ này.</p>}
      {rows && rows.length > 12 && (
        <button className="button ghost" onClick={() => setAll(!all)}>
          {all ? 'Thu gọn' : 'Xem tất cả ' + rows.length + ' tín hiệu'}
        </button>
      )}
    </details>
  );
}
