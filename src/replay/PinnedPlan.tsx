import type {Analysis,Feed,Settings} from '../model';
import {price,fmt} from '../model';
import type {PinnedPlan} from './pinned-plan';
import {reviewPinnedPlan} from './pinned-plan';
export function PinnedPlanReview({pin,current,feed,benchmark,settings,onClear}: {
  pin:PinnedPlan; current:Analysis; feed:Feed; benchmark?:Feed; settings:Settings; onClear:()=>void;
}) {
  const r=reviewPinnedPlan(pin,feed,current,settings,benchmark),t=pin.ticket;
  const next=r.nextOpen;
  const delta=next?.overMax;
  const gap=delta==null ? null : delta>=10 ? fmt(Math.round(delta/10)*10,0) : fmt(delta,2);
  return <section className="panel">
    <h3>Đối chiếu kế hoạch đã ghim · {pin.symbol} · {pin.asOf}</h3>
    <p>{pin.name} · {t.planId??'Snapshot cố định tại ngày ghim'}</p>
    <p>Entry {price(t.pricing?.zone?.low??t.low)}–{price(t.pricing?.zone?.high??t.high)} · cap {price(r.cap)} · SL {price(t.sl)} · TP1 {price(t.tp1)} · TP2 {price(t.tp2)}</p>
    <p><b>{r.status}</b> · {r.reason}</p>
    {next && <p>{next.session} · {next.open==null?'Thiếu giá mở đúng phiên kế':`Mở ${price(next.open)} nghìn đồng`}
      {gap!=null&&` · mở vượt mua tối đa khoảng ${gap} đồng · lợi suất tại giá mở —`}
    </p>}
    <p>Trigger lúc ghim · {pin.trigger}</p>
    <p>Kết quả Scanner phiên này · {current.action} · {current.reason}</p>
    <p>{r.samePlan?'Scanner vẫn dùng cùng kế hoạch/mốc.':'Scanner đang dùng kế hoạch/mốc khác hoặc chưa có ticket. Các mốc ghim bên trên giữ nguyên.'} R:R tới TP1 cũ tại close · {fmt(r.rr,2)}.</p>
    <details>
      <summary>Sự kiện giá kể từ ngày ghim ({r.events.length})</summary>
      {r.events.map((e,i)=><p key={i}>{e.date} · {e.kind}</p>)}
      <p>Không mô phỏng khớp lệnh. OHLCV D1 không xác định thứ tự chạm entry, SL và TP trong cùng nến. Chạm vùng cần đối chiếu trigger và khả năng mua bán. Kế hoạch chụp sau phiên bắt đầu theo dõi từ phiên kế tiếp.</p>
    </details>
    <button onClick={onClear}>Bỏ ghim</button>
  </section>;
}
