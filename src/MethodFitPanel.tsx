import {MarketContextRead} from './MarketContextRead';
import {FLOW_LABELS} from './money-flow/engine';
import {DECISIONS} from './execution';
import {price, type Analysis} from './model';

export function MethodFitPanel({a,cohort}: {a: Analysis;cohort?:Analysis[]}) {
  const fit = a.methodFit;
  const p = fit && a.playbooks.find(plan => plan.id === fit.id);
  if (!fit || !p) return <section className="panel"><MarketContextRead a={a} cohort={cohort}/><h3>Phương pháp theo cấu trúc giá</h3><p>Chưa đủ bằng chứng dẫn dắt trong các họ đang chọn.</p></section>;
  const ticket = p.candidate ? p.ticket : null;
  const cap = ticket?.pricing?ticket.pricing.zone?.high:ticket && Math.min(ticket.high, ticket.maxBuyPrice);
  const closed = !a.moneyFlow.excludedIntraday;
  const flow = a.moneyFlow.reads.D20;
  const lead = p.evidence.filter(e => e.role === 'lead');
  const missing = p.evidence.filter(e => e.role !== 'context' && !e.ok);
  return <section className="panel">
    <div className="eyebrow">PHƯƠNG PHÁP THEO CẤU TRÚC GIÁ</div>
    <h2>{fit.name}</h2><MarketContextRead a={a} cohort={cohort}/>
    <p>{p.candidate ? 'Đã nhận diện setup' : 'Gần nhất theo bằng chứng hiện có · đang chờ setup'} · {a.feed.sessionDate} · {closed ? 'Snapshot D đã chốt' : 'Snapshot D đang hình thành'} · VNINDEX {a.row.regime}</p>
    <p><b>Vị trí giá theo khung</b> · {(['D','W','M'] as const).map(frame => {
      const read = a.research.frames[frame];
      return frame+' '+(read.maTrend === 'N/A' ? 'thiếu lịch sử MA50' : read.maTrend)+(read.provisional ? ' (tham chiếu)' : '');
    }).join(' · ')}</p>
    <p><b>Dòng tiền D20 trên nến đã chốt</b> · {flow.ready ? flow.tags.map(tag => FLOW_LABELS[tag]).join(' · ') || 'Chưa có dấu hiệu nổi bật' : 'Chưa đủ lịch sử'}{flow.against[0] && ' · Bằng chứng nghịch: '+flow.against[0].text}</p>
    <p>{p.thesis}</p>
    <p><b>Đã đạt</b> · {lead.filter(e => e.ok).map(e => e.label).join(' · ')}</p>
    <p><b>Còn thiếu</b> · {missing.map(e => e.label).join(' · ') || 'Đã đủ bằng chứng dẫn dắt và xác nhận của checklist.'}</p>
    {p.candidate && <p><b>Trigger</b> · {p.trigger}</p>}
    {!!fit.tied.length && <p>Đồng hạng theo checklist · {fit.tied.join(' · ')}</p>}
    {!!fit.supporting.length && <p>Họ khác có trigger cùng phiên phân tích · {fit.supporting.join(' · ')}</p>}
    <p><b>Đánh giá của phương pháp</b> · {a.decision === 'BLOCKED' ? a.reason : p.candidate ? DECISIONS[p.decision] + ' · ' + p.reason : 'Chờ điều kiện hình thành setup.'}</p>
    {ticket && <p><b>Mốc của {p.name}</b> (nghìn VNĐ) · Vùng kỹ thuật {price(ticket.low)}–{price(ticket.high)} · {cap != null && cap >= ticket.low ? 'Cap '+price(cap) : 'Không có giá trong vùng đạt cap'} · SL {price(ticket.sl)} · TP1 {price(ticket.tp1)}. {ticket.entrySource}</p>}
    <p><b>Kế hoạch Scanner đang chọn</b> · {a.playbooks.find(plan => plan.id === a.primaryId)?.name || 'Chưa có kế hoạch'} · {a.action}. {a.reason}</p>
    <details><summary>Cách chọn phương pháp</summary><p>Trong các họ chủ đạo, xếp setup đã nhận diện trước, sau đó so tỷ lệ trọng số đạt của bằng chứng dẫn dắt. Khi hai tỷ lệ bằng nhau, ưu tiên phương pháp phù hợp với bối cảnh rồi mới so bằng chứng xác nhận. Đồng hạng hiển thị theo mã rule. Đây là mức khớp checklist tại snapshot, chưa đo hiệu quả lịch sử của riêng mã.</p></details>
  </section>;
}
