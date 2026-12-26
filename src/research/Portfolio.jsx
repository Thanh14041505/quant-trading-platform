import {legacyPreview} from '../portfolio/lot-ledger';
import {PositionGuide} from './PositionGuide';
import {HoldingsToday} from './HoldingsToday';
import { useMemo, useState } from 'react';
import { ledger, risk } from './portfolio.mjs';
import { aligned, sum, change } from './market.mjs';
import { exitSessions } from '../overview/risk';
import { Stats, Grid, num } from './ui.jsx';
const money = (v) => (Number.isFinite(v) ? num(v / 1e6, 3) + ' tr' : '—');
export function Portfolio({ market, feeds, demo, apply, settings }) {
  const key = 'tplus-ledger-v1-' + (demo ? 'demo' : 'live');
  const [text, set] = useState(() => {
    try {
      return localStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  });
  const [status, say] = useState(''),
    [floor, limit] = useState(7),
    [rate, participate] = useState('2');
  const book = useMemo(() => ledger(text, market.asOf), [text, market.asOf]);
  const preview = useMemo(() => {
    if (book.error || !text.trim()) return null;
    try { return legacyPreview(text, demo ? 'demo' : 'live', market.asOf); }
    catch { return null; }
  }, [text, demo, market.asOf, book]);
  const held = useMemo(
    () =>
      book.stocks
        ?.filter((r) => r.qty > 0)
        .map((p) => {
          const q = market.quotes.find((x) => x.symbol === p.symbol),
            f = feeds[p.symbol];
          const bars = f && q ? aligned(f, market.benchmark, demo, 253) : [];
          return {
            ...q,
            ...p,
            value: q ? p.qty * q.price : null,
            verified: demo || f?.priceBasis === 'ADJUSTED_OHLC',
            returns: bars.slice(1).map((b, i) => change(b.close, bars[i].close))
          };
        }) ?? [],
    [book, feeds, market, demo]
  );
  const read = useMemo(() => risk(held, market.benchmark), [held, market]);
  const missing = held.filter((x) => !x.value);
  const total = missing.length ? null : sum(held.map((x) => x.value));
  const unrealized = total != null ? total - sum(held.map((x) => x.basis)) : null;
  const groups = new Map();
  for (const p of held) {
    const k = p.industry ?? 'Khác';
    groups.set(k, (groups.get(k) ?? 0) + p.value);
  }
  const sectors = [...groups].sort((a, b) => b[1] - a[1]);
  function save() {
    try {
      localStorage.setItem(key, text);
      window.dispatchEvent(new Event('trade-ledger-saved'));
      say('Đã lưu tại trình duyệt này.');
    } catch {
      say('Không thể lưu tại trình duyệt này.');
    }
  }
  return (
    <section className="research">
      <p>
        Sổ đến {market.asOf} · {demo ? 'Demo riêng' : 'Tài khoản cá nhân'} · mỗi dòng theo ngày tăng dần, gồm
        ngày, mã, MUA/BAN/CT/TANG, số CP, giá khớp hoặc cổ tức mỗi CP (đồng), tổng phí và thuế thực trả (mặc
        định 0). CT dùng số CP hưởng quyền và ngày nhận tiền. TANG thêm CP thưởng giá 0.
      </p>
      <textarea
        aria-label="Sổ giao dịch danh mục"
        rows={5}
        style={{ width: '100%' }}
        value={text}
        onChange={(e) => {
          set(e.target.value);
          say('Chưa lưu');
        }}
        placeholder={'2025-01-02,FPT,MUA,100,105000,15750\n2025-06-02,FPT,CT,100,1000,5000'}
      />
      {preview && <details>
        <summary>Đối soát {preview.lots.length} lần mua · {preview.pending.length} dòng chưa rõ lô</summary>
        <p>Chỉ xem chứng từ mua ban đầu. Chưa trừ các lần bán chưa gán lô. Sổ gốc vẫn tính số dư theo mã.</p>
        <ul>{preview.lots.map(l => <li key={l.id}>{l.id} · {l.day} · {l.symbol} · {l.qty} CP × {l.price}đ · phí {l.fee}đ</li>)}</ul>
        {preview.pending.map(e => <p className="warning" key={e.id}>{e.day} · {e.symbol} · {e.kind} {e.qty} CP cần đối soát</p>)}
      </details>}
      <div className="session-inputs">
        <button type="button" className="button subtle" disabled={!!book.error} onClick={save}>
          Lưu sổ trên máy
        </button>
        <button
          type="button"
          className="button subtle"
          disabled={!total}
          onClick={() => {
            apply(held.map((p) => p.symbol + ',' + p.qty).join('\n'));
            say('Đã thay vị thế trong phần ước tính từng lệnh của tab này.');
          }}
        >
          Dùng thay vị thế nhập tay
        </button>
        <span role="status">{status}</span>
      </div>
      {book.error ? (
        <p role="alert">{book.error}</p>
      ) : (
        book.stocks.length > 0 && (
          <>
            <HoldingsToday held={held} storage={key} feeds={feeds} settings={settings}/>
            {held.map(p=><PositionGuide key={key+p.symbol+p.opened} position={p} storage={key} settings={settings} feed={feeds[p.symbol]}/>)}
            {missing.length > 0 && (
              <p className="lab-note">
                Thiếu giá {missing.map((p) => p.symbol).join(', ')}. Thêm vào rổ để tính toàn bộ danh mục.
              </p>
            )}
            <Stats
              items={[
                ['Giá trị cổ phiếu', money(total)],
                ['Lãi đã chốt', money(book.realized)],
                ['Lãi chưa chốt', money(unrealized)],
                ['Cổ tức ròng', money(book.cash)],
                ['Tổng lãi', money(total != null ? unrealized + book.realized + book.cash : null)]
              ]}
            />
            <div className="session-inputs">
              <label>
                Tỷ lệ thoát / GTGD (%){' '}
                <input
                  type="number"
                  min=".01"
                  max="100"
                  step="any"
                  value={rate}
                  onChange={(e) => participate(e.target.value)}
                />
              </label>
              <label>
                Biên giả định mỗi phiên{' '}
                <select value={floor} onChange={(e) => limit(+e.target.value)}>
                  {[7, 10, 15].map((n) => (
                    <option key={n} value={n}>
                      {n}%
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Grid
              headers={[
                'Mã',
                'CP',
                'Vốn / CP',
                'Giá chốt',
                'Lãi mở',
                'Đã chốt',
                'Cổ tức',
                'Tỷ trọng',
                'Beta',
                'Phiên thoát',
                'GTGD giảm nửa'
              ]}
              rows={book.stocks.map((p) => {
                const i = held.findIndex((x) => x.symbol === p.symbol),
                  q = held[i];
                const exit = (scale) =>
                  q ? (exitSessions(q.value, q.avgValue20 * scale, Number(rate)) ?? '—') : '—';
                return [
                  p.symbol,
                  p.symbol,
                  num(p.qty),
                  p.qty ? num(p.basis / p.qty) : '—',
                  num(q?.price),
                  money(q?.value ? q.value - p.basis : null),
                  money(p.realized),
                  money(p.cash),
                  total && q ? num((100 * q.value) / total) + '%' : '—',
                  num(read?.betas[i]),
                  exit(1),
                  exit(0.5)
                ];
              })}
            />
            {total > 0 && (
              <>
                {total > settings.capital && (
                  <p className="lab-note">Giá trị cổ phiếu vượt vốn trong cài đặt.</p>
                )}
                <Grid
                  headers={['Ngành', 'Tỷ trọng', 'Giá trị', 'Nếu riêng ngành giảm 10%']}
                  rows={sectors.map(([k, v]) => [
                    k,
                    k,
                    num((100 * v) / total) + '%',
                    money(v),
                    money(-v * 0.1)
                  ])}
                />
                <Stats
                  items={[
                    ['Hai phiên sàn giả định', money(total * ((1 - floor / 100) ** 2 - 1))],
                    ...[-3, -7].map((n) => [
                      'VNINDEX ' + n + '% · theo beta',
                      money(read?.beta != null ? (total * read.beta * n) / 100 : null)
                    ])
                  ]}
                />
                {read ? (
                  <>
                    <h3>Rủi ro trên {read.n} phiên đồng bộ</h3>
                    <Stats
                      items={[
                        ['Beta', num(read.beta)],
                        ['Sụt giảm tối đa', num(read.dd) + '%'],
                        ['VaR 95% · 1 ngày', money((total * read.valueAtRisk) / 100)],
                        ['ES 95% · 1 ngày', money((total * read.es) / 100)]
                      ]}
                    />
                    {read.pairs.length > 0 && (
                      <Grid
                        headers={['Cặp · 10 tương quan cao nhất', 'Pearson']}
                        rows={read.pairs.slice(0, 10).map((p) => [p.id, p.id, num(p.corr)])}
                      />
                    )}
                  </>
                ) : (
                  <p>Cần 60 phiên lợi suất đồng bộ với VNINDEX và giá điều chỉnh cho mọi vị thế.</p>
                )}
                <p>
                  Giá vốn bình quân. Lãi mở chưa trừ phí bán. Kịch bản tách biệt, áp cùng biên giả định cho cả
                  rổ. Số phiên thoát theo GTGD TB20, giả định có bên mua. VaR là ngưỡng lỗ của 5% phiên xấu
                  nhất, ES là lỗ trung bình nhóm đó. Mô phỏng tối đa 252 phiên với tỷ trọng cổ phiếu hiện tại
                  cố định, bỏ qua tiền mặt. Đây là rủi ro giả định, có thể lỗ vượt ngưỡng.
                </p>
              </>
            )}
          </>
        )
      )}
    </section>
  );
}
