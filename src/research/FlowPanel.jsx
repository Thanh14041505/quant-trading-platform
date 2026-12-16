import { useMemo } from 'react';
import { Grid, num } from './ui.jsx';
import { classify, strategies } from './regime.mjs';
const signed = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + num(v) + '%');
export function FlowPanel({ market, liquidity }) {
  const {
    state,
    one: d,
    top,
    periods,
    repeat,
    recent
  } = useMemo(() => classify(market, liquidity), [market, liquidity]);
  const [strategy, plan] = strategies[state];
  const risk = ['Bán tháo', 'Áp lực phân phối', 'Cầu suy yếu'].includes(state);
  const strong = ['Phục hồi diện rộng', 'Dòng tiền bùng nổ'].includes(state);
  return (
    <div className="research flow-panel">
      <div className="lab-duo">
        <div className={'flow-box ' + (risk ? 'risk' : strong ? 'strong' : 'neutral')}>
          <small>TRẠNG THÁI DÒNG TIỀN · {market.asOf}</small>
          <h3>{state}</h3>
          <div>
            GTGD 5/20 <b>{num(liquidity.ratio)}×</b> · GTGD mã tăng <b>{num(d?.gainShare, 1)}%</b> · Top 10{' '}
            <b>{num(top, 1)}%</b>
          </div>
          <div className="flow-plan">
            <small>Ưu tiên nghiên cứu</small>
            <strong>{strategy}</strong>
            {plan}
          </div>
        </div>
        <div className={'flow-box ' + (d?.split ? 'split' : '')}>
          <small>
            VNINDEX VÀ ĐỘ RỘNG · {d?.n ?? 0}/{market.requested} MÃ ĐỦ MẪU
          </small>
          <h3>
            {d?.label ?? 'Thiếu mẫu'}
            {d?.severe ? ' · Rõ rệt' : ''}
          </h3>
          {d ? (
            <>
              <div>
                VNINDEX <b>{signed(d.move)}</b> · Bình quân <b>{signed(d.equal)}</b> · Trung vị{' '}
                <b>{signed(d.mid)}</b>
              </div>
              <div className="flow-meter" aria-hidden="true">
                {[d.up, d.flat, d.down].map((v, i) => (
                  <span
                    key={i}
                    style={{ width: (100 * v) / d.n + '%', background: ['#49d4aa', '#e6bd61', '#fb8399'][i] }}
                  />
                ))}
              </div>
              <div className="flow-legend">
                <span>↑ {d.up} tăng</span>
                <span>{d.flat} đứng giá</span>
                <span>↓ {d.down} giảm</span>
              </div>
              <p>
                {d.split ? (
                  <>
                    {repeat}/{recent.length} phiên gần nhất có cùng phân kỳ.{' '}
                    {d.move > 0
                      ? 'Hơn nửa rổ giảm dù chỉ số tăng. Kiểm tra mức tập trung trước khi mua đuổi.'
                      : 'Hơn nửa rổ tăng dù chỉ số giảm. Theo dõi ngành phục hồi trước chỉ số.'}
                  </>
                ) : (
                  'Chênh lệch chỉ số và bình quân rổ ' +
                  num(d.gap) +
                  ' điểm %. Đối chiếu thêm khung 5 và 20 phiên.'
                )}
              </p>
            </>
          ) : (
            <p>Cần ít nhất 5 mã giao dịch và 70% rổ cùng phiên VNINDEX.</p>
          )}
        </div>
      </div>
      <details>
        <summary>Đối chiếu 1, 5, 20 phiên và quy tắc phân loại</summary>
        <Grid
          headers={[
            'Kỳ',
            'Mã',
            'VNINDEX',
            'Bình quân',
            'Trung vị',
            'Chênh đ.%',
            'Tăng / ngang / giảm',
            'Nhận định'
          ]}
          rows={periods.map((x, i) => [
            i,
            [1, 5, 20][i] + ' phiên',
            x?.n ?? '—',
            signed(x?.move),
            signed(x?.equal),
            signed(x?.mid),
            num(x?.gap),
            x ? [x.up, x.flat, x.down].join(' / ') : '—',
            x?.label ?? 'Thiếu mẫu'
          ])}
        />
        <p>
          So lợi suất cùng kỳ với rổ hiện tại. Trên 50% mã ngược chiều chỉ số là phân kỳ. Từ 60% và chênh bình
          quân theo chiều chỉ số ≥ 0,5 điểm % là rõ rệt. Không quy kết mã kéo chỉ số khi chưa có trọng số
          thực.
        </p>
        <p>
          GTGD 5/20 so 5 phiên với 20 phiên liền trước trên {liquidity.n} mã, {liquidity.estimated} mã ước
          tính. Tỷ trọng tiền bên tăng bỏ mã đứng giá. Tỷ trọng top 10 tính trên cả rổ có giao dịch. Hai tỷ
          trọng dùng giá × KL phiên cuối.
        </p>
        <p>
          Xét theo thứ tự. GTGD ≥ 1,2×, trung vị âm và tỷ trọng GTGD mã tăng dưới 45% là áp lực phân phối. Nếu
          trung vị dưới −2% và tỷ trọng dưới 20% thì xếp bán tháo. Dưới 0,8× là cạn thanh khoản. Phân kỳ hoặc
          top 10 trên 50% với rổ ≥30 mã và dưới 60% mã tăng cho thấy dòng tiền chọn lọc. Trung vị âm và tỷ
          trọng bên tăng dưới 45% là cầu suy yếu.
        </p>
        <p>
          Khi trung vị dương, bùng nổ cần GTGD trên 1,2×, tỷ trọng bên tăng trên 60% và ít nhất 60% mã tăng.
          Phục hồi diện rộng cần GTGD ≥ 1×, tỷ trọng bên tăng trên 55% và ít nhất 55% mã tăng. Còn lại là cân
          bằng. Đây là gợi ý nghiên cứu, không tự cấp lệnh.
        </p>
      </details>
    </div>
  );
}
