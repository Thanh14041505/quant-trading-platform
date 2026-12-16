import { useState } from 'react';
import { num, Grid } from './ui.jsx';
export function CashBoard({ screen, onOpen }) {
  const [query, set] = useState(''),
    [all, toggle] = useState(false);
  const text = query.trim().toUpperCase();
  const match = (r) => r.symbol.includes(text);
  const rows = screen.rows.filter(match);
  const ready = rows.filter((r) => !r.reasons.length);
  const visible = all || text ? rows : ready;
  const missing = screen.missing.filter(match);
  return (
    <section className="research yield-board">
      <div className="income-head">
        <h3>Cấu trúc giá + cổ tức · {screen.day || 'Chờ giá chốt'}</h3>
        <label>
          Tìm mã Hold <input value={query} onChange={(e) => set(e.target.value)} placeholder="Ví dụ VNM" />
        </label>
      </div>
      <p>
        Đã quét quyền {screen.scanned}/{screen.total} mã · {screen.rows.length} mã đủ dữ liệu. Dùng giá điều
        chỉnh để xác định vùng thấp, giá gốc để tính lợi suất. Có thể xét khi chưa có P/E, P/B.
      </p>
      <div className="ov-switch" role="group" aria-label="Sàng lọc Hold cổ tức">
        <button
          aria-pressed={!all && !text}
          onClick={() => {
            set('');
            toggle(false);
          }}
        >
          Cân nhắc gom · {screen.rows.filter((x) => !x.reasons.length).length}
        </button>
        <button aria-pressed={all || !!text} onClick={() => toggle(true)}>
          Xem cả mã chờ
        </button>
      </div>
      {!ready.length && (
        <p className="lab-note">
          {!screen.scanned
            ? 'Bấm Quét cổ tức. Cần OHLCV ngày đã điều chỉnh và VNINDEX cùng phiên.'
            : 'Chưa có mã phù hợp. Tìm mã hoặc mở danh sách chờ để xem lý do.'}
        </p>
      )}
      {visible.length > 0 && (
        <Grid
          headers={[
            'Mã',
            'Kết luận',
            'Giá gốc đ',
            'Tiền thường / CP',
            'Lợi suất',
            'Vị trí 252',
            'Vị trí dài hạn',
            'Đáy 20',
            'MA20',
            'Trần giá và cổ tức đ','Trần đủ biên đ','Cản gần đ','R:R hiện tại'
          ]}
          rows={visible.map((r) => [
            r.symbol,
            <button className="ov-link" onClick={() => onOpen(r.symbol)}>
              {r.symbol}
            </button>,
            <span title={r.coverage} className={r.reasons.length ? 'lab-note' : 'positive'}>
              {r.reasons.join(' · ') || 'Cân nhắc gom từng phần'}
            </span>,
            num(r.price, 0),
            num(r.cash, 0),
            num(r.yieldPct) + '%',
            num(r.position252, 1) + '%',
            num(r.position, 1) + '% · ' + r.length + ' phiên',
            num(r.support, 0),
            num(r.recovery, 0),
            num(Math.floor(r.ceiling), 0),num(r.entryCap==null?null:Math.floor(r.entryCap),0),num(r.barrier,0),num(r.rr)
          ])}
        />
      )}
      {missing.length > 0 && (
        <details open={!!text}>
          <summary>Thiếu dữ liệu · {missing.length} mã</summary>
          <div className="cap-members">
            {missing.map((r) => (
              <span key={r.symbol}>
                {r.symbol} · {r.reason}
              </span>
            ))}
          </div>
        </details>
      )}
      <details>
        <summary>Điều kiện gom, vùng giá và nguồn chi trả</summary>
        <p>
          Giá ở 35% thấp nhất của cả biên 252 phiên và biên dài nhất đủ 756, 504 hoặc 252 phiên. Đáy 20 phiên
          không thấp hơn 20 phiên trước, giá giữ MA20 và có giao dịch. So với đỉnh đáy của chính mã, chưa thể
          kết luận doanh nghiệp rẻ theo giá trị nội tại.
        </p>
        <p>
          Có tiền mặt thường cả ba năm dương lịch đã kết thúc. Lợi suất 12 tháng trước thuế từ 5%, loại phần
          đặc biệt được ghi rõ. Từ 10% hoặc có cảnh báo, chờ rà soát. Trần giá và cổ tức lấy mức thấp hơn giữa trần
          vùng giá và tiền thường mỗi CP chia 5%. Xem lại khi mất đáy 20 phiên hoặc cổ tức bị cắt. Đáy và MA
          quy về đơn vị giá gốc hiện tại.
        </p>
        <p>
          Trần đủ biên còn yêu cầu lãi ròng đến cản gần từ 5% và R:R từ 1,5× hoặc mức cài đặt cao hơn, dừng dưới đáy 20 phiên có đệm ATR. Thiếu báo cáo tài chính có thể bỏ sót rủi ro chi trả. Kiểm tra dòng tiền và lịch quyền trước khi
          mua.
        </p>
        {visible.map((r) => (
          <div key={r.symbol}>
            {r.symbol} · {r.coverage}
          </div>
        ))}
      </details>
    </section>
  );
}
