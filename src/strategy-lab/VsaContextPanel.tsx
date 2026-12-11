import {useId, useMemo} from 'react';
import {fmt, price, type Analysis} from '../model';
import {formatVnSession} from '../quant/dates';
import {readVsaContext, VSA_FOLLOW_THROUGH, VSA_REACTION_LOOKBACK, VSA_VOLUME, VSA_VOLUME_COLORS, type VsaReaction, type VsaVolumeTier} from './vsa-context';
import {VSA_BASE_SESSIONS} from './vsa-bar';

const TIER_LABEL: Record<VsaVolumeTier, string> = {LOW: 'Thấp', NORMAL: 'Thông thường', HIGH: 'Cao', ULTRA: 'Rất cao'};
const PHASE_LABEL: Record<VsaReaction['phase'], string> = {
  WATCH: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', INVALIDATED: 'Mất hiệu lực', EXPIRED: 'Hết cửa sổ',
};
const multiple = (n: number, decimals = 2) => `${fmt(n, decimals)}×`;

function ReactionRead({reaction}: {reaction: VsaReaction}) {
  const {side, phase, time, kind, stats, resolvedAt, confirmedStats} = reaction;
  const support = side === 'SUPPORT';
  const tone = phase === 'CONFIRMED' ? (support ? 'positive' : 'negative') : phase === 'WATCH' ? 'amber-text' : 'muted';
  const target = `${support ? 'trên' : 'dưới'} ${price(reaction.breakLevel)}`;
  const invalidation = `${support ? 'dưới' : 'trên'} ${price(reaction.invalidation)}`;
  const reason = kind === 'RECLAIM'
    ? (support ? 'Thủng rồi lấy lại hỗ trợ' : 'Vượt rồi đóng lại dưới cản')
    : `Khối lượng cao, giá dịch chuyển ít sát ${support ? 'hỗ trợ' : 'kháng cự'}`;
  return <li>
    <div className="vsa-context-reaction"><b>{support ? 'Phản ứng tại hỗ trợ' : 'Bị từ chối ở kháng cự'}</b>
      <strong className={tone}>{PHASE_LABEL[phase]}</strong></div>
    <p><time>{formatVnSession(time)}</time> · {reason} {price(reaction.level)} · KL {multiple(stats.rvol, 3)} · biên độ {multiple(stats.spreadRatio)}.</p>
    {phase === 'WATCH' && <p>Trong {reaction.remaining} nến D tới, chờ đóng {target} ở 35% {support ? 'trên' : 'dưới'} của nến, với KL ≥ {multiple(VSA_VOLUME.high)} và biên độ ≥ 1×. Hủy nếu đóng {invalidation}.</p>}
    {phase === 'CONFIRMED' && confirmedStats && <p>{formatVnSession(resolvedAt)} đóng {target} · KL {multiple(confirmedStats.rvol, 3)} · biên độ {multiple(confirmedStats.spreadRatio)}.</p>}
    {phase === 'INVALIDATED' && <p>{formatVnSession(resolvedAt)} đóng {invalidation}.</p>}
    {phase === 'EXPIRED' && <p>Đến {formatVnSession(resolvedAt)} chưa có phản ứng theo sau đạt chuẩn.</p>}
  </li>;
}

export function VsaContextPanel({a}: {a: Analysis}) {
  const title = useId();
  const {candles, fetchedAt, source} = a.feed;
  const read = useMemo(() => readVsaContext(candles, fetchedAt), [candles, fetchedAt]);
  const {time, excluded, stats, rvol, tier, reactions} = read;
  return <section className="panel vsa-context" aria-labelledby={title}>
    <h2 id={title}>VSA · Khối lượng và phản ứng giá</h2>
    <p className="muted">{source} · {time ? `D1 chốt ${formatVnSession(time)}` : 'Chưa có nến D1 đã chốt'}{excluded && ' · Bỏ qua nến chưa chốt hoặc sau mốc xem'}</p>
    {rvol != null && tier
      ? <dl>
        <div><dt>Khối lượng</dt><dd><span style={{color: VSA_VOLUME_COLORS[tier]}}>{TIER_LABEL[tier]}</span> · {multiple(rvol, 3)}</dd></div>
        {stats && <div><dt>Biên độ đỉnh–đáy</dt><dd>{multiple(stats.spreadRatio)}</dd></div>}
        {stats && <div><dt>Vị trí đóng trong nến</dt><dd>{fmt(stats.closeLocation * 100, 0)}% từ đáy</dd></div>}
      </dl>
      : <p>Cần nến hiện tại và {VSA_BASE_SESSIONS} nến D liền trước có giá và khối lượng hợp lệ.</p>}
    {rvol != null && !stats && <p>Thiếu biên độ giá để đọc phản ứng. Vẫn đọc được khối lượng.</p>}
    {reactions.length
      ? <ul className="vsa-context-events">{reactions.map(reaction => <ReactionRead key={reaction.time} reaction={reaction}/>)}</ul>
      : stats && <p>Chưa thấy phản ứng đủ điều kiện ở biên giá trong {VSA_REACTION_LOOKBACK} nến D gần nhất.</p>}
    <details>
      <summary>Cách đọc VSA</summary>
      <p>Bội số so với trung vị {VSA_BASE_SESSIONS} nến D liền trước. Khối lượng thấp ≤ {multiple(VSA_VOLUME.low)}, cao ≥ {multiple(VSA_VOLUME.high)}, rất cao ≥ {multiple(VSA_VOLUME.ultra)}.</p>
      <p>Đáy và đỉnh của cùng cửa sổ đặt biên theo dõi. Cần khối lượng cao, giá thử biên và đóng về phía thuận trong nến. Xác nhận cần một nến theo sau vượt mốc phản ứng trong {VSA_FOLLOW_THROUGH} nến D.</p>
      <p>Giá mốc tính bằng nghìn VNĐ. Đây là quan sát từ OHLCV. Điểm mua cần đối chiếu kế hoạch giao dịch.</p>
    </details>
  </section>;
}
