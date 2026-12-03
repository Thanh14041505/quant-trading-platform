import type {Analysis,Feed,Settings} from '../model';
import {price,fmt} from '../model';
import type {PinnedPlan} from './pinned-plan';
import {reviewPinnedPlan} from './pinned-plan';
export function PinnedPlanReview({pin,current,feed,settings,onClear}:{pin:PinnedPlan;current:Analysis;feed:Feed;settings:Settings;onClear:()=>void}){
 const r=reviewPinnedPlan(pin,feed,current,settings),t=pin.ticket;
 return <section className="panel"><h3>Đối chiếu kế hoạch đã ghim · {pin.symbol} · {pin.asOf}</h3><p>{pin.name} · {t.planId??'Snapshot cố định tại ngày ghim'}</p><p>Entry {price(t.low)}–{price(t.high)} · cap {price(r.cap)} · SL {price(t.sl)} · TP1 {price(t.tp1)} · TP2 {price(t.tp2)}</p><p><b>{r.status}</b> · {r.reason}</p><p>Trigger lúc ghim: {pin.trigger}</p><p>Kết quả Scanner phiên này: {current.action} · {current.reason}</p><p>{r.samePlan?'Scanner vẫn dùng cùng kế hoạch/mốc.':'Scanner đang dùng kế hoạch/mốc khác hoặc chưa có ticket. Các mốc ghim bên trên giữ nguyên.'} R:R tới TP1 cũ tại close: {fmt(r.rr,2)}.</p><details><summary>Sự kiện giá kể từ ngày ghim ({r.events.length})</summary>{r.events.map((e,i)=><p key={i}>{e.date} · {e.kind}</p>)}<p>Không mô phỏng khớp lệnh. OHLCV D1 không cho biết thứ tự chạm entry/SL/TP trong nến; cùng ngày chạm nhiều mốc là không xác định. Chạm vùng chưa chứng minh trigger/khả năng mua bán đã đạt. Kế hoạch chụp tại EOD chỉ theo dõi từ phiên sau.</p></details><button onClick={onClear}>Bỏ ghim</button></section>;
}
