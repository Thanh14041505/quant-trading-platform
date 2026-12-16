import { useRef, useEffect, useMemo, useState } from 'react';
import { loadMarketCaps } from '../workspace/market-caps';
import { allocation, VN30 } from './capital.mjs';
import { Grid, num } from './ui.jsx';

function Groups({ groups, onOpen, ready }) {
  return (
    <>
      <Grid
        headers={[
          'Nhóm',
          'Mã',
          'GTGD TB · tỷ',
          'Tỷ trọng %',
          'Δ đ.%',
          'Δ GTGD %',
          'Giá TB %',
          'Mã tăng %',
          'Amihud 20'
        ]}
        rows={groups.map((g) => [
          g.name,
          g.name,
          g.n,
          num(g.daily, 1),
          num(g.share),
          num(g.delta),
          num(g.growth),
          num(g.move),
          num(g.positive),
          num(g.impact, 3)
        ])}
      />
      {groups
        .filter((g) => g.n > 0)
        .map((g) => (
          <details key={g.name}>
            <summary>
              {g.name} · GTGD dẫn đầu ·{' '}
              {g.members
                .slice(0, 3)
                .map((x) => x.symbol)
                .join(' · ')}{' '}
              · Xem {g.n} mã
            </summary>
            <div className="cap-members">
              {g.members.map((s) => (
                <button
                  className="ov-link"
                  key={s.symbol}
                  disabled={!ready.has(s.symbol)}
                  onClick={() => onOpen(s.symbol)}
                >
                  {s.symbol} {num(s.move, 1)}%
                </button>
              ))}
            </div>
          </details>
        ))}
    </>
  );
}
export function Capital({ rows, market, demo, apiKey, ready, onOpen }) {
  const [packet, setPacket] = useState(null),
    [busy, wait] = useState(false),
    [period, setPeriod] = useState(5);
  const request = useRef();
  useEffect(() => () => request.current?.abort(), []);
  async function load() {
    if (demo || busy || !rows.length) return;
    const current = (request.current = new AbortController());
    wait(true);
    try {
      const p = await loadMarketCaps(
        rows.map((s) => s.symbol),
        market.asOf,
        { apiKey, signal: current.signal }
      );
      if (!current.signal.aborted) setPacket(p);
    } catch {
      if (!current.signal.aborted) setPacket({ observations: [], issues: ['Chưa lấy được dữ liệu'] });
    } finally {
      if (!current.signal.aborted) wait(false);
    }
  }
  const a = useMemo(
    () => allocation(rows, packet?.observations ?? [], market.asOf, period, market.requested),
    [rows, packet, market, period]
  );
  const vn = a.reference[0];
  return (
    <details
      className="cap-panel"
      onToggle={(e) => {
        if (e.currentTarget.open && !packet) void load();
      }}
    >
      <summary>
        Phân bổ theo vốn hóa và VN30 · {vn.n}/30 mã ·{' '}
        {vn.share == null ? 'Chưa đủ dữ liệu' : num(vn.share, 1) + '% GTGD rổ'}
      </summary>
      <div className="ov-head">
        <h3>Nhóm nào đang hút tiền?</h3>
        <div className="ov-switch" role="group" aria-label="Kỳ so sánh vốn hóa">
          {[5, 10, 20].map((n) => (
            <button key={n} aria-pressed={period === n} onClick={() => setPeriod(n)}>
              {n} phiên
            </button>
          ))}
        </div>
      </div>
      <p>
        So {period} phiên gần nhất với {period} phiên liền trước trên cùng mẫu. GTGD ước tính theo giá × KL.
        Giá là mức tăng giảm bình quân đều trong {period} phiên. Amihud là trung vị 20 phiên.
      </p>
      <button className="button subtle" disabled={demo || busy || !rows.length} onClick={load}>
        {demo ? 'Vốn hóa cần giá thật' : busy ? 'Đang tải vốn hóa…' : 'Tải lại vốn hóa rổ'}
      </button>
      {!demo && packet && (
        <p role="status">
          Vốn hóa Finfo trong 7 ngày đến {market.asOf} · {a.count}/{market.requested} mã cùng lịch.{' '}
          {packet.issues.length > 0 && 'Thiếu ' + packet.issues.length + ' lô dữ liệu. Thử tải lại sau.'}
        </p>
      )}
      {a.bins.length ? (
        <>
          <p className="flow-plan">
            {a.leader ? (
              <>
                Nhóm <b>{a.leader.name}</b> tăng tỷ trọng nhiều nhất (+{num(a.leader.delta)} điểm %).{' '}
                {a.rotation
                  ? 'GTGD và giá cùng tăng, ít nhất nửa nhóm tăng giá. Đối chiếu RS ngành và độ nhạy giảm trước khi chọn mã.'
                  : 'Chưa xác nhận dòng tiền mới. Tỷ trọng có thể tăng khi các nhóm khác giao dịch ít đi.'}
              </>
            ) : (
              'Chưa có dịch chuyển tỷ trọng rõ ràng.'
            )}
          </p>
          <Groups groups={a.bins} {...{ ready, onOpen }} />
        </>
      ) : (
        !busy && (
          <p>
            Chia ba nhóm theo thứ hạng vốn hóa cần ≥9 mã và ≥70% rổ quét. VN30 bên dưới dùng dữ liệu giá
            riêng.
          </p>
        )
      )}
      <small>
        Ba nhóm có số mã gần bằng nhau trong mẫu có vốn hóa, xếp từ lớn đến nhỏ. Tỷ trọng tính trên mẫu này.
      </small>
      <h3>
        VN30 và phần còn lại · {a.eligible}/{market.requested} mã đồng bộ
      </h3>
      <p>
        Danh sách 30 mã cố định do người dùng cung cấp, đối chiếu trên rổ đã quét, không tái dựng thành phần
        lịch sử. {demo && 'Giá Demo.'}
      </p>
      {a.missing.length > 0 && (
        <p className="lab-note">
          VN30 chỉ có {vn.n}/30 mã. Thiếu trong rổ hoặc chưa đủ lịch giao dịch · {a.missing.join(', ')}.
        </p>
      )}
      <Groups groups={a.reference} {...{ ready, onOpen }} />
      <details>
        <summary>Danh sách VN30 tham chiếu</summary>
        {VN30.join(', ')}
      </details>
    </details>
  );
}
