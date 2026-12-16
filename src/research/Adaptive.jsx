import { useState } from 'react';
import { neighbors, stats } from './analog.mjs';
import { Grid, num } from './ui.jsx';
function results(label, s) {
  return [
    label,
    label,
    s.n + '/' + s.issued,
    s.locked,
    num(s.fill),
    num(s.win),
    num(s.mean),
    num(s.pf),
    num(s.dd),
    num(s.mfe) + ' / ' + num(s.mae),
    num(s.held),
    s.band ? num(s.tp, 1) + ' [' + s.band.map((v) => num(v, 1)).join('–') + ']' : '—'
  ];
}
const headers = [
  'Mẫu',
  'Đóng / phát',
  'Kẹt',
  'Khớp %',
  'Thắng %',
  'Ròng TB %',
  'PF',
  'DD %',
  'MFE / MAE %',
  'Trung vị phiên',
  'TP1 % [95%]'
];
export function Adaptive({ rows, sectors = {}, pool = rows, horizon }) {
  const [id, set] = useState('');
  const groups = new Map();
  for (const x of rows) {
    const k = x.ticket.playbook + ' · ' + x.ticket.regime;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(x);
  }
  const choices = rows
    .map((x) => x.ticket)
    .filter((t) => t.vector)
    .sort((a, b) => b.session.localeCompare(a.session));
  const target = choices.find((t) => t.id === id) ?? choices[0];
  const similar = neighbors(target, pool, sectors);
  return (
    <div className="research">
      <details>
        <summary>Hiệu quả theo thị trường · Lệnh tương tự · {horizon} phiên</summary>
        <Grid
          headers={headers}
          rows={[...groups]
            .map(([k, x]) => [k, stats(x)])
            .sort((a, b) => (b[1].mean ?? -Infinity) - (a[1].mean ?? -Infinity))
            .map(([k, s]) => results(k, s))}
        />
        <p>
          Ẩn hiệu quả dưới 30 lệnh đóng. Tỷ lệ khớp gồm lệnh kẹt, loại lượt chờ hoặc thiếu. PF là tổng lãi /
          tổng lỗ tuyệt đối. DD giả định nối tiếp từng lệnh theo ngày phát, có thể trùng vốn. MFE/MAE tính đến
          trước phiên thoát và giá thoát. TP1 là rào chạm trước, có thể bán trễ và lỗ.
        </p>
        {target ? (
          <>
            <label>
              Chọn tín hiệu{' '}
              <select value={target.id} onChange={(e) => set(e.target.value)}>
                {choices.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.session} · {t.symbol} · {t.playbook}
                  </option>
                ))}
              </select>
            </label>
            <Grid
              headers={['Mẫu', 'Lệnh đã đóng', ...headers.slice(4)]}
              rows={[[target.id, target.symbol + ' · ' + target.regime, similar.length,
                ...results(target.symbol, stats(similar)).slice(5)]]}
            />
            <p>
              Chỉ so lệnh đã đóng, không suy ra tỷ lệ khớp. Chọn tối đa 50 ngày tương đồng nhất theo khoảng cách ≤1,25, mỗi ngày một mẫu cùng phương pháp,
              trạng thái và xu hướng. Chỉ lấy kết quả đủ kỳ trước ngày phát. So vị trí 60 phiên, RVOL, GTGD,
              Amihud 20 ước tính, điểm và ngành khi có. Khoảng Wilson 95% tham khảo, các kỳ có thể chồng lấn.
              Không tự thay trọng số.
            </p>
            {similar.slice(0, 5).map(({ ticket: t, result: r }) => (
              <div key={t.id}>
                {t.session} · {t.symbol} · {r.barrier} · {num(r.netPct)}%
              </div>
            ))}
          </>
        ) : (
          <p>Cần tín hiệu lưu từ v1.108 có 61 phiên đồng bộ.</p>
        )}
      </details>
    </div>
  );
}
