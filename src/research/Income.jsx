import { useState } from 'react';
import { metricValue, classifyForm } from '../hold/engine.mjs';
import { valuationWindows } from '../hold/history.mjs';
import { today } from '../hold/catalog.mjs';
import { project, yearly } from './income.mjs';
import { Grid, num } from './ui.jsx';
import './research.css';
const notes = {
  BANK: 'Ưu tiên P/B cùng ROE, kiểm tra NIM, nợ xấu và dự phòng.',
  SECURITIES: 'So P/B cùng ROE qua chu kỳ, dư nợ margin và tỷ trọng tự doanh.',
  INSURANCE: 'Kiểm tra khả năng thanh toán, bồi thường và lợi suất tái đầu tư.',
  NON_FINANCE: 'Đối chiếu dòng tiền tự do, nợ ròng và lợi nhuận bình thường hóa trước khi dùng P/E.'
};
export function Bands({ bundle, industry }) {
  const day = today();
  const rows = ['pe', 'pb'].flatMap((key) => {
    const history = bundle?.history?.[key],
      item = bundle?.ratios?.[key];
    if (
      !history ||
      history.error ||
      history.truncated ||
      bundle?.ratioAudit?.[key]?.state === 'conflict' ||
      item?.publicationDate > day
    )
      return [];
    const current = metricValue(bundle, key, day);
    if (!(current > 0)) return [];
    const windows = valuationWindows(history, bundle.symbol, key, current, item.date);
    return [3, 5, 10].map((year) => {
      const w = windows[year];
      const label = (key === 'pe' ? 'P/E' : 'P/B') + ' · ' + year + ' năm';
      return [
        label,
        label,
        item.date,
        num(current),
        w.ready ? (
          <>
            <meter value={w.percentile} max="100" aria-label={label} /> P{num(w.percentile, 1)}
          </>
        ) : (
          <span title={w.reason}>Thiếu mẫu · {w.n} phiên</span>
        ),
        num(w.p25),
        num(w.median),
        num(w.p75),
        w.ready ? num(100 * (w.median / current - 1)) + '%' : '—'
      ];
    });
  });
  return (
    <section className="panel research">
      <h3>
        Vùng định giá · {bundle?.symbol} · {industry?.name ?? 'Chưa gắn ngành'}
      </h3>
      <p>
        {notes[classifyForm(bundle, industry)] ?? 'Kiểm tra ngành và chuẩn báo cáo trước khi so sánh.'} Phân
        vị dùng các phiên dương trước ngày quan sát. Khoảng về trung vị giả định EPS hoặc BVPS giữ nguyên.
      </p>
      {rows.length ? (
        <Grid headers={['Hệ số', 'Ngày', 'Hiện tại', 'Phân vị', 'P25', 'P50', 'P75', 'Về P50']} rows={rows} />
      ) : (
        <p>Đồng bộ lịch sử P/E, P/B và chỉ tiêu hiện tại để so sánh.</p>
      )}
    </section>
  );
}
const fields = [
  ['capital', 'Vốn (triệu)', 100],
  ['goal', 'Mục tiêu tháng (triệu)', 1],
  ['years', 'Số năm', 5],
  ['tax', 'Thuế cổ tức %', 5],
  ['growth', 'Tăng cổ tức %/năm', 0],
  ['move', 'Tăng giá %/năm', 0],
  ['deposit', 'Tiền gửi %/năm', 5]
];
export function Income({ d }) {
  const [inputs, edit] = useState(Object.fromEntries(fields.map(([k, , v]) => [k, String(v)])));
  const [reinvest, toggle] = useState(false);
  const plan = Object.fromEntries(fields.map(([k]) => [k, inputs[k] === '' ? NaN : Number(inputs[k])]));
  plan.capital *= 1e6;
  plan.goal *= 1e6;
  Object.assign(plan, { reinvest, price: d.price, cash: d.cash12 - d.special12 });
  const scenarios = [0, 0.3, 0.5].map((cut) => project(plan, cut));
  const base = scenarios[0];
  const events = d.events
    .filter((e) => e.type === 'DIVIDEND' && e.paidOn && e.amount > 0)
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn));
  const fmt = (v) => num(v / 1e6, 2);
  return (
    <section className="research">
      <div className="session-inputs">
        {fields.map(([k, label]) => (
          <label key={k}>
            {label}{' '}
            <input
              type="number"
              step="any"
              value={inputs[k]}
              onChange={(e) => edit({ ...inputs, [k]: e.target.value })}
            />
          </label>
        ))}
        <label>
          <input type="checkbox" checked={reinvest} onChange={(e) => toggle(e.target.checked)} /> Tái đầu tư
          cuối năm
        </label>
      </div>
      {base ? (
        <>
          <p>
            {num(base.initial, 0)} CP · cơ sở {num(plan.cash)} đ/CP từ 12 tháng gần nhất, loại khoản ghi rõ
            đặc biệt. Đơn vị triệu đồng. Mục tiêu tháng quy đổi từ cả năm.
          </p>
          <Grid
            headers={[
              'Kịch bản',
              'Ròng năm đầu',
              'Ròng năm cuối',
              'Yield trên giá vốn',
              'Vốn cần theo DPS năm đầu',
              'Giá trị cuối',
              'Tổng sinh lời',
              'Gửi lãi kép'
            ]}
            rows={scenarios.map((s, i) => {
              const a = s.payments[0],
                b = s.payments.at(-1);
              return [
                i,
                ['Cơ sở', 'Cắt 30%', 'Cắt 50%'][i],
                fmt(a.income),
                fmt(b.income),
                num(b.yoc) + '%',
                fmt(a.goal),
                fmt(b.value),
                num(b.total) + '%',
                fmt(b.deposit)
              ];
            })}
          />
          <details>
            <summary>Dòng tiền từng năm · cơ sở</summary>
            <Grid
              headers={['Năm', 'CP cuối năm', 'Cổ tức ròng', 'Tài sản', 'Tiền gửi']}
              rows={base.payments.map((x, i) => [
                i,
                i + 1,
                num(x.shares),
                fmt(x.income),
                fmt(x.value),
                fmt(x.deposit)
              ])}
            />
          </details>
        </>
      ) : (
        <p>
          Cần giá gốc, cổ tức thường dương và vốn mua được ít nhất 1 CP. Nhập từ 1 đến 40 năm, thuế 0 đến dưới
          100%, biến động trên −100% đến 100%.
        </p>
      )}
      <p>
        Giả định mua lẻ, giữ tiền dư với lãi suất 0%, chưa tính phí hay thuế khi bán. Tái đầu tư dùng toàn bộ
        tiền tích lũy. Cổ tức thực tế có thể ngừng trả.
      </p>
      <Grid
        headers={['Năm quyền', 'Tiền danh nghĩa / CP', 'So năm trước']}
        rows={d.annual.map(({ year }, i) => {
          const a = yearly(d.events, year),
            b = i + 1 < d.annual.length ? yearly(d.events, year - 1) : null;
          return [
            year,
            year,
            num(a),
            a && b ? num(100 * (a / b - 1)) + '%' : a ? '—' : 'Chưa thấy đủ dữ liệu'
          ];
        })}
      />
      <p>
        So theo mệnh giá chi trả từng năm, kiểm tra thay đổi số cổ phiếu. Lịch theo ngày trả đã công bố, cần
        sở hữu trước ngày giao dịch không hưởng quyền.
      </p>
      <Grid
        headers={['Tháng trả', 'Ngày trả', 'Ngày quyền', 'Đồng / CP']}
        rows={events.map((e) => [e.key, e.paidOn.slice(0, 7), e.paidOn, e.date, num(e.amount)])}
      />
    </section>
  );
}
