import { EXECUTION_REASONS } from '../strategy-lab/diagnosis';
import { fmt } from '../model';
import type { Segment } from '../strategy-lab/backtest';
export function Diagnostics({ segment }: { segment: Segment }) {
  return (
    <section className="desk-panel">
      <h3>Mổ xẻ lệnh · MFE / MAE / thoát lệnh</h3>
      <p>
        {segment.diagnostics?.n ?? 0} lệnh đóng; MFE TB {fmt(segment.diagnostics?.mfe, 2)}%, MAE TB{' '}
        {fmt(segment.diagnostics?.mae, 2)}%, lợi suất ròng TB {fmt(segment.diagnostics?.returnPct, 2)}%. Có{' '}
        {segment.diagnostics?.gaveBack ?? 0} lệnh từng có MFE dương nhưng kết thúc không lãi. MFE là giá tốt nhất trong
        nến, không chứng minh có thể khớp đúng đỉnh.
      </p>
      {segment.breakdown && (
        <>
          <p>
            Diễn biến: {segment.breakdown.setups} nến khớp setup → {segment.breakdown.rawTriggers} trigger thô →{' '}
            {segment.breakdown.eligibleTriggers} qua thanh khoản/giá → {segment.breakdown.queued} lệnh chờ →{' '}
            {segment.breakdown.entries} entry ({segment.breakdown.closed} đóng, {segment.breakdown.open} còn mở).{' '}
            {segment.breakdown.skipped} entry bị bỏ theo simulator; {segment.breakdown.settlementBlocks} lần thoát bị
            hạn chế bởi giả định thanh toán.
          </p>
          <p>
            Lý do thực thi (một lần bỏ lệnh có thể có nhiều lý do):{' '}
            {Object.entries(segment.breakdown.execution ?? {})
              .map(([key, n]) => `${EXECUTION_REASONS[key] ?? key}: ${n}`)
              .join(' · ') || 'Chưa có thống kê lý do; chạy lại để cập nhật.'}
          </p>
          <p>
            Stop rồi trở lại entry trong5 phiên: {segment.breakdown.stopThenBackToEntry}/
            {segment.breakdown.stopFollowupMatured} lệnh stop đủ kỳ. Tăng giá3 phiên trước tín hiệu TB{' '}
            {fmt(segment.breakdown.preSignalMove3, 2)}%. Lợi suất/lệnh TB trước phí (đã có slippage){' '}
            {fmt(segment.breakdown.grossMean, 2)}%, sau phí {fmt(segment.breakdown.netMean, 2)}%.
          </p>
          <ul>
            {segment.breakdown.hypotheses.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Thoát vì</th>
              <th>Lệnh</th>
              <th>Return TB%</th>
              <th>MFE / MAE TB%</th>
            </tr>
          </thead>
          <tbody>
            {segment.diagnostics?.exitGroups.map((g) => (
              <tr key={g.reason}>
                <td>{g.reason}</td>
                <td>{g.n}</td>
                <td>{fmt(g.returnPct, 2)}</td>
                <td>
                  {fmt(g.mfe, 2)} / {fmt(g.mae, 2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Theo regime VNINDEX tại ngày tín hiệu</h3>
      <p>
        Chỉ dùng nến chỉ số có thời gian không sau tín hiệu. Đây là phân tổ hồi cứu của kỳ đã chọn; mẫu ít không đủ kết
        luận chiến thuật phù hợp regime.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Regime</th>
              <th>Lệnh</th>
              <th>Return ròng TB%</th>
              <th>MFE / MAE TB%</th>
            </tr>
          </thead>
          <tbody>
            {segment.regimes?.map((g) => (
              <tr key={g.regime}>
                <td>{g.regime}</td>
                <td>{g.diagnostics.n}</td>
                <td>{fmt(g.diagnostics.returnPct, 2)}</td>
                <td>
                  {fmt(g.diagnostics.mfe, 2)} / {fmt(g.diagnostics.mae, 2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
