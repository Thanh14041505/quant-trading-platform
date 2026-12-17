import { useMemo, useState } from 'react';
import { fmt, type Feed, type Settings } from '../model';
import { flowLabels } from '../effort-result';
import type { FastReport } from './fast-report';
import { fastStates, setups } from './fast';
import { replayFast } from './fast-replay';
import { daily } from '../overview/market';
import audit from '../../docs/audit-v1.113.json';
import './fast.css';

// Fixed audit, never mixed with the active scan or with the 21-session replay.
const periods = [...audit.A.periods, ...audit.B.periods];
const filled = periods.reduce((n, p) => n + p.checkedTrades.n, 0);
const reached = periods.reduce((n, p) => n + p.checkedTrades.at2, 0);
const losses = periods.reduce((n, p) => n + p.checkedTrades.negative, 0);

function Evidence() {
  return (
    <details className="fast-audit">
      <summary>
        Kiểm tra lịch sử · {reached}/{filled} lần khớp đạt ≥2% ròng · {losses} lần lỗ
      </summary>
      <p>
        Hai rổ gồm {audit.A.symbols.length + audit.B.symbols.length} mã khác 7 ví dụ, 420 phiên đến{' '}
        {audit.A.end}. Mô phỏng theo cài đặt mặc định, có bước chặn của Scanner và độ rộng. Dùng GTGD ước
        tính. Mẫu nhỏ, chưa chứng minh được lợi thế.
      </p>
      <p>
        “Canh mua” ở đây là kế hoạch thử nghiệm để theo dõi riêng. Không cộng vào lệnh của Scanner hay tự đặt
        lệnh. Kết quả kiểm tra cố định, không thay đổi theo rổ và cài đặt của bạn.
      </p>
    </details>
  );
}

type Row = FastReport['rows'][number];
const price = (v: number | null) => (v == null ? '—' : Math.floor(v).toLocaleString('vi-VN'));
const signed = (v: number) => (v > 0 ? '+' : '') + fmt(v, 2) + '%';
const names = (r: { candidates: Row['candidates'] }) => r.candidates.map((x) => x.name).join(' · ');
function Replay({
  feed,
  index,
  symbol,
  settings
}: {
  feed: Feed;
  index: Feed;
  symbol: string;
  settings: Settings;
}) {
  const rows = useMemo(
    () => replayFast({ ...feed, candles: daily(feed, false) }, daily(index, false), settings, 21, undefined, symbol),
    [feed, index, settings, symbol]
  );
  return (
    <div className="fast-history">
      <h4>{symbol} · Tín hiệu trong 21 phiên gần nhất</h4>
      <p>
        Đọc đến cuối từng ngày, dùng GTGD ước tính và cấu hình hiện tại. Đây là mô phỏng bộ lọc T+ nhanh trước
        bước chặn của Scanner và độ rộng toàn rổ. Dữ liệu điều chỉnh có thể thay đổi sau sự kiện doanh nghiệp.
      </p>
      {!rows.length ? (
        <p>Không thấy mẫu đủ lịch giá đã điều chỉnh và đồng phiên.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Phiên đọc</th>
                <th>Mẫu khi đó</th>
                <th>Trạng thái</th>
                <th>Giá chốt</th>
                <th>Vùng đủ biên</th>
                <th>Nếu mua mở cửa → đóng T+2</th>
                <th>Khớp giả lập theo kế hoạch</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ read: r, outcome: o }) => (
                <tr key={r.date}>
                  <td>{r.date}</td>
                  <td>{names(r)}</td>
                  <td>
                    <details>
                      <summary>{fastStates[r.state]}</summary>
                      {r.reasons.join(' · ') || 'Qua bộ lọc nhanh.'}
                    </details>
                  </td>
                  <td>{price(r.price)}</td>
                  <td>{r.plan ? price(r.plan.floor) + ' – ' + price(r.plan.cap) : '—'}</td>
                  <td>
                    {o.status === 'OBSERVED' ? (
                      <>
                        {signed(o.net)}
                        <small>
                          {o.buyDate} → {o.sellDate}
                        </small>
                      </>
                    ) : o.status === 'PENDING' ? (
                      'Chưa đến hạn'
                    ) : (
                      'Không đủ giao dịch'
                    )}
                  </td>
                  <td>
                    {r.state !== 'BUY' ? (
                      'Không cấp kế hoạch'
                    ) : o.status !== 'OBSERVED' ? (
                      'Chưa đánh giá'
                    ) : o.tradeNet == null ? (
                      'Không khớp'
                    ) : (
                      <>
                        {signed(o.tradeNet)} · {price(o.fill)} → {price(o.close)}
                        {o.breached && <small>Chạm vô hiệu trong thời gian nắm giữ</small>}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>
        Cột “Nếu mua” chỉ để so sánh, kể cả khi bị chặn. Chỉ giả lập khớp ở mở cửa trong vùng hoặc khi giá
        xuyên xuống trần mua từ trên. Bỏ qua mở dưới hỗ trợ, gap trên 2,5%, nến khóa giá hoặc thiếu lịch.
        Không bán ở đỉnh trong ngày hay giả định cắt lỗ trước khi hàng về.
      </p>
    </div>
  );
}
function RowDetail({ r, settings }: { r: Row; settings: Settings }) {
  const p = r.plan;
  return (
    <div className="fast-detail">
      <div>
        <b>Cấu trúc và dòng tiền</b>
        {r.candidates.map((a) => (
          <p key={a.kind}>
            {a.anchor} · {a.name} · {a.detail} Mốc {price(a.trigger)}.
          </p>
        ))}
        <p>
          RS5 {fmt(r.rs5, 1)} · RS20 {fmt(r.rs20, 1)} điểm % so VNINDEX. {r.effort && flowLabels[r.effort]} ·
          RVOL20 {fmt(r.rvol, 2)}×. {r.base && 'Đang giữ nền tích lũy.'}
        </p>
        <p>
          GTGD20 {r.valueBasis === 'ESTIMATED' ? '≈ ' : ''}
          {fmt((r.avgValue20 ?? 0) / 1e9, 1)} tỷ · Amihud tăng / giảm {fmt(r.up, 2)} / {fmt(r.down, 2)} điểm
          cơ bản mỗi tỷ.
        </p>
        <p>Scanner thường · {r.scanner || 'Chưa có xác nhận'}</p>
      </div>
      <div>
        <b>
          {fastStates[r.state]} · {r.date}
        </b>
        <p>
          {r.reasons.join(' · ') ||
            'Chỉ canh mua nếu giá khớp trong vùng ở phiên kế tiếp. Hủy nếu mở dưới vùng, gap trên 2,5% hoặc mất hỗ trợ.'}
        </p>
        <p>
          Hỗ trợ {price(r.support)} {r.held ? 'qua hai lần kiểm định' : 'theo cấu trúc'} · Vô hiệu{' '}
          {price(r.stop)} · Cản gần {price(r.resistance)}.
        </p>
        {p && (
          <>
            <p>
              Tính ở giá tối đa {price(p.cap)} đ · Lỗ dự kiến tại mốc vô hiệu {fmt(p.loss, 2)}%.{' '}
              {r.state === 'BUY' && <>Tối đa {p.shares} CP theo nửa ngân sách rủi ro.</>}
            </p>
            <p>
              Chốt ròng 2% ở {price(p.lower)} · R:R {fmt(p.earlyRR, 2)}×{' '}
              {p.earlyRR < settings.minRR && ' (dưới ngưỡng)'}
              <br />
              Chốt ròng 3% ở {price(p.tp)} · R:R {fmt(p.rr, 2)}×
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function FastPanel({
  report,
  feeds,
  settings,
  onOpen
}: {
  report: FastReport;
  feeds: Record<string, Feed>;
  settings: Settings;
  onOpen?: (symbol: string) => void;
}) {
  const [query, setQuery] = useState(''),
    [kind, setKind] = useState(''),
    [group, setGroup] = useState('all'),
    [limit, setLimit] = useState(12);
  const [expanded, expand] = useState(''),
    [replay, setReplay] = useState('');
  const key = query.trim().toUpperCase();
  const list = report.rows.filter(
    (r) =>
      r.symbol.includes(key) &&
      (!kind || r.candidates.some((x) => x.kind === kind)) &&
      (group === 'all' ||
        (group === 'buy' && r.state === 'BUY') ||
        (group === 'early' && !['BUY', 'LATE', 'BLOCK', 'THIN'].includes(r.state)) ||
        (group === 'late' && r.state === 'LATE') ||
        (group === 'thin' && ['THIN', 'BLOCK'].includes(r.state)))
  );
  const showHistory = (symbol: string) => {
    setReplay(symbol);
    setQuery(symbol);
    setGroup('all');
    setKind('');
  };
  return (
    <section className="panel fast-panel">
      <div className="fast-title">
        <div>
          <span className="eyebrow">T+ 2,5 PHIÊN · THỬ NGHIỆM</span>
          <h3>
            {report.buys.length} mã canh mua · {report.rows.length} mã có mẫu
          </h3>
        </div>
        <span>
          {report.session} · {report.market} · {report.breadth ?? 'Thiếu độ rộng'}
        </span>
      </div>
      <p>
        Quét sau 16h. Xét giá phiên kế tiếp, ưu tiên chốt khi có thể bán từ chiều T+2. Đơn vị đồng/CP. Mốc
        2–3% đã trừ phí, thuế và trượt giá. Khi hàng chưa về, lỗ thực có thể vượt kế hoạch.
      </p>
      <Evidence />
      {['BEAR', 'STRONG_BEAR'].includes(report.regime) && (
        <p className="rc-warn">
          VNINDEX đang giảm. Vẫn hiển thị các mẫu sớm và điều kiện cần chờ. Tạm khóa mua mới ngay cả khi biên
          giá đạt.
        </p>
      )}
      {report.regime === 'UNKNOWN' && (
        <p className="rc-warn">VNINDEX chưa đủ chỉ báo xu hướng. Chỉ xem mẫu và lịch sử, khóa mua mới.</p>
      )}
      <div className="fast-controls">
        <input
          aria-label="Tìm mã T+ nhanh"
          placeholder="Nhập mã để xem lại"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setReplay('');
          }}
        />
        <button
          className="button subtle"
          disabled={!key || !Object.hasOwn(feeds, key) || !feeds[key] || key === 'VNINDEX' || key === 'VN30'}
          onClick={() => showHistory(key)}
        >
          Xem lại 21 phiên
        </button>
        <select aria-label="Nhóm T+ nhanh" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="all">Tất cả trạng thái</option>
          <option value="buy">Canh mua</option>
          <option value="early">Theo dõi sớm</option>
          <option value="late">Đã chạy</option>
          <option value="thin">Mỏng thanh khoản / chặn</option>
        </select>
        <select aria-label="Mẫu T+ nhanh" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Tất cả mẫu</option>
          {Object.entries(setups).map(([id, name]) => (
            <option value={id} key={id}>
              {name}
            </option>
          ))}
        </select>
        <span>{list.length} mã</span>
      </div>
      {report.movers.length > 0 && (
        <div className="fast-movers">
          <b>Trước nhịp tăng</b> · Chọn mã để xem tín hiệu lúc chưa tăng. Mã tăng ≥4% phiên này hoặc ≥6% trong
          5 phiên, xếp theo mức tăng 5 phiên.
          <div>
            {report.movers.slice(0, 10).map((m) => (
              <button className="rc-chip" key={m.symbol} onClick={() => showHistory(m.symbol)}>
                {m.symbol} · 1P {signed(m.change)} · 5P {signed(m.five)}
              </button>
            ))}
          </div>
        </div>
      )}
      {replay && feeds[replay] && (
        <>
          <button className="rc-chip" onClick={() => setReplay('')}>
            Đóng lịch sử
          </button>
          <Replay symbol={replay} feed={feeds[replay]} index={feeds.VNINDEX} settings={settings} />
        </>
      )}
      {list.length > 0 ? (
        <>
          <div className="fast-grid fast-heading">
            <span>Mã · Giá</span>
            <span>Luận điểm</span>
            <span>Trạng thái</span>
            <span>Vùng đủ biên</span>
            <span>Ròng 3% · R:R</span>
            <span>Vô hiệu</span>
            <span>Chi tiết</span>
          </div>
          {list.slice(0, limit).map((r) => (
            <article key={r.symbol} className={'fast-row ' + r.state}>
              <div className="fast-grid">
                <button className="rc-ticker" onClick={() => onOpen?.(r.symbol)}>
                  {r.symbol}
                  <small>{price(r.price)}</small>
                </button>
                <span>
                  {names(r)}
                  <small>
                    {r.price < r.setup.trigger ? 'Mốc chưa vượt' : 'Giữ trên'} {price(r.setup.trigger)} ·{' '}
                    {r.setup.anchor}
                  </small>
                  <small>
                    {r.sector || 'Chưa phân ngành'}
                    {r.inflow ? ' · hút tiền' : ''}
                    {r.agreement ? ' · Scanner xác nhận' : ''}
                  </small>
                </span>
                <span>
                  <b>{fastStates[r.state]}</b>
                  <small>{r.reasons[0] ?? 'Hiệu lực một phiên'}</small>
                </span>
                <span>
                  {r.plan ? price(r.plan.floor) + ' – ' + price(r.plan.cap) : '—'}
                  <small>{r.state === 'BUY' ? 'Tối đa ' + r.plan?.shares + ' CP' : 'Chỉ tham khảo'}</small>
                </span>
                <span>
                  {r.plan ? price(r.plan.tp) + ' · ' + fmt(r.plan.rr, 2) + '×' : '—'}
                  <small>Cản {price(r.resistance)}</small>
                </span>
                <span>{price(r.stop)}</span>
                <div>
                  <button
                    className="rc-chip"
                    aria-expanded={expanded === r.symbol}
                    onClick={() => expand(expanded === r.symbol ? '' : r.symbol)}
                  >
                    Vì sao?
                  </button>
                  <button className="rc-chip" onClick={() => showHistory(r.symbol)}>
                    Lịch sử
                  </button>
                </div>
              </div>
              {expanded === r.symbol && <RowDetail r={r} settings={settings} />}
            </article>
          ))}
          {list.length > limit && (
            <button className="button subtle" onClick={() => setLimit(limit + 24)}>
              Xem thêm
            </button>
          )}
        </>
      ) : (
        <p>
          Không có mẫu khớp bộ lọc phiên này. Nhập mã đã quét rồi bấm Xem lại 21 phiên để tra tín hiệu cũ.
        </p>
      )}
      <details>
        <summary>Điều kiện, rủi ro và dữ liệu thiếu · {report.missing.length} mã</summary>
        <p>
          Tách khỏi ticket vài phiên đến hai tuần. Lọc theo giá và khối lượng đã chốt, sức mạnh tương đối, cản
          thật, độ nhạy giảm và GTGD20 từ 5 tỷ hoặc cài đặt cao hơn. Xếp trong cùng trạng thái theo cầu, RS,
          nền, ngành và xác nhận của Scanner. Thị trường yếu chỉ theo dõi.
        </p>
        <p>
          Trần mua cần R:R ròng ≥ {fmt(Math.max(1, settings.minRR), 2)}× tại mục tiêu 3%, không vượt cản gần.
          Vùng có số liệu vẫn chỉ là tham khảo nếu chưa ở nhóm Canh mua. Bỏ qua giá mở dưới vùng hoặc tăng
          cách phiên trước trên 2,5%. Không tự đặt lệnh. Mốc tính toán cần đối chiếu bước giá thực tế.
        </p>
        {report.missing.length > 0 && (
          <p>Thiếu giá đã điều chỉnh, chưa chốt hoặc khác phiên · {report.missing.join(', ')}</p>
        )}
      </details>
    </section>
  );
}
