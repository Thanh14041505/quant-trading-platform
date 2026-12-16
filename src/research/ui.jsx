export const num = (v, n = 2) =>
  Number.isFinite(v) ? v.toLocaleString('vi-VN', { maximumFractionDigits: n }) : '—';
export function Stats({ items }) {
  return (
    <div className="lab-stats">
      {items.map(([key, value]) => (
        <div key={key}>
          <small>{key}</small>
          <b>{value}</b>
        </div>
      ))}
    </div>
  );
}
export function Grid({ headers, rows }) {
  return (
    <div className="lab-table">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, ...cells]) => (
            <tr key={key}>
              {cells.map((v, i) => (
                <td key={i}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>Chưa đủ dữ liệu cho bộ lọc này.</p>}
    </div>
  );
}
export function Plot({ points, xLabel, yLabel, quadrants, select, current, children = null }) {
  return (
    <div className="lab-chart">
      <div className="lab-axis">{yLabel} ↑</div>
      <div className="lab-plot">
        {quadrants.map((q, i) => (
          <span key={i}>{q}</span>
        ))}
        {children}
        {points.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.title}
            aria-label={p.title}
            aria-pressed={current === p.id}
            onClick={() => select(p.id)}
            style={{ left: p.x + '%', bottom: p.y + '%', width: p.size, height: p.size, background: p.color }}
          />
        ))}
      </div>
      <div style={{ textAlign: 'right' }}>{xLabel} →</div>
    </div>
  );
}
