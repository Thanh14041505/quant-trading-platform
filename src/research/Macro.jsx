import { useEffect, useState } from 'react';
import { validateMacro, macroFields } from '../cycle/monitor.mjs';
import { today } from '../hold/catalog.mjs';
import { Grid, num } from './ui.jsx';
import './research.css';
const links = {
  oil: [
    'Dịch vụ dầu khí có thể hưởng lợi, vận tải và hàng không chịu chi phí.',
    'Kiểm tra biên vận tải và tồn kho xăng dầu.'
  ],
  copper: ['Chi phí cáp, thiết bị điện tăng.', 'Theo dõi biên thiết bị điện.'],
  ore: ['Áp lực đầu vào thép lò cao.', 'Kiểm tra chênh lệch giá thép và quặng.'],
  coal: ['Chú ý giá vốn xi măng, nhiệt điện.', 'Kiểm tra khả năng giữ biên xi măng, điện.'],
  rubber: ['Theo dõi doanh thu cao su và chi phí săm lốp.', 'Chú ý áp lực lên nhà trồng cao su.'],
  fx: ['Kiểm tra nợ USD và đầu vào nhập khẩu.', 'Xem lại lợi thế quy đổi của nhóm xuất khẩu.'],
  iip: ['Đối chiếu đơn hàng, logistics, điện công nghiệp.', 'Kiểm tra tồn kho và công suất nhà máy.'],
  us10y: [
    'Theo dõi áp lực chiết khấu lên cổ phiếu tăng trưởng.',
    'Đối chiếu lãi suất trong nước trước khi nâng định giá.'
  ]
};
export function Macro({ apiKey, save, macro, day }) {
  const [message, set] = useState(''),
    [busy, wait] = useState(false),
    [nonce, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    wait(true);
    set('Đang tải FRED, Vietcombank và Cục Thống kê…');
    async function load() {
      const res = await fetch('/api/macro', {
        headers: apiKey ? { 'x-market-key': apiKey } : {},
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)])
      });
      if (!res.ok) throw Error();
      const packet = await res.json();
      const rows = validateMacro(packet.rows);
      if (controller.signal.aborted) return;
      if (!rows.length || packet.day !== today()) throw Error();
      await save(rows, true);
      set(
        'Đã nhận ' +
          rows.length +
          ' quan sát. ' +
          (packet.missing.length
            ? 'Thiếu ' + packet.missing.map((k) => macroFields[k]?.[0]).join(', ')
            : 'Đủ nguồn tự động.')
      );
    }
    load()
      .catch(() => {
        if (!controller.signal.aborted)
          set('Chưa cập nhật được. Kiểm tra kết nối và khóa API. Giữ dữ liệu đã lưu.');
      })
      .finally(() => {
        if (!controller.signal.aborted) wait(false);
      });
    return () => controller.abort();
  }, [apiKey, nonce]);
  return (
    <div className="research">
      <button className="button subtle" disabled={busy} onClick={() => refresh((n) => n + 1)}>
        Cập nhật nguồn vĩ mô
      </button>{' '}
      <span role="status">{message}</span>
      <p>
        Tự tải khi mở mục vĩ mô hôm nay, máy chủ lưu tạm 15 phút. Ghi nhận từ ngày tải, bỏ qua kỳ trùng dữ
        liệu đã nhập cùng ngày. USD/VND là giá bán VCB. CPI và IIP theo tháng, hàng hóa công nghiệp theo
        tháng, Brent theo ngày. Các chỉ tiêu nội địa còn thiếu cần nhập kèm nguồn.
      </p>
      <Grid
        headers={['Theo dõi đến ' + day, 'So kỳ trước', 'Giả thuyết cần kiểm tra']}
        rows={Object.entries(links).flatMap(([k, hints]) => {
          const s = macro.series[k];
          if (!s.valid || !s.previous || s.previous.value === s.b.value) return [];
          const d = s.b.value - s.previous.value;
          return [
            [
              k,
              macroFields[k][0],
              (d > 0 ? '+' : '') + num(d) + ' ' + macroFields[k][1],
              hints[d > 0 ? 0 : 1]
            ]
          ];
        })}
      />
    </div>
  );
}
