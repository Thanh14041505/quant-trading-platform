import {SCENARIOS} from './market-context';
import {fmt,price,type Analysis} from './model';

const NOTES:Record<keyof typeof SCENARIOS,string>={
  BEAR_LEADER:'Ưu tiên xem retest MA hoặc Ichimoku khi mã còn giữ xu hướng và vượt VNINDEX ở cả hai cửa sổ RS.',
  WEEKLY_TURN:'Đã có break cấu trúc tuần và giá ngày lấy lại MA20. Xem retest hỗ trợ hoặc rule đảo chiều đã xác nhận.',
  RELIEF:'Khung tuần còn giảm. Ưu tiên đọc playbook hồi ngắn, phân kỳ lấy lại mốc hoặc đảo chiều có xác nhận.',
  TREND:'Các khung đang cùng tăng. Ưu tiên kế hoạch tiếp diễn hoặc retest thuận xu hướng.',
  RANGE:'Khung tuần đan xen. Ưu tiên kiểm tra biên nền, Wyckoff và Bollinger.',
  DEFENSIVE:'Ưu tiên quan sát rule đảo chiều hoặc kiểm tra cung ở nền. Ticket vẫn áp dụng điều kiện thị trường và ngân sách rủi ro.',
  MIXED:'Chọn theo bằng chứng của từng playbook. Các khung chưa đủ điều kiện cho ưu tiên theo bối cảnh.',
  UNKNOWN:'Chưa đủ nến đã chốt của mã hoặc VNINDEX cùng phiên để ưu tiên phương pháp.'
};
export function MarketContextRead({a,cohort}:{a:Analysis;cohort?:Analysis[]}){
  const c=a.marketContext;
  if(!c)return null;
  const valid=cohort?.filter(x=>x.marketContext && x.marketContext.asOf===c.asOf && x.marketContext.d!=='Thiếu mẫu');
  const up=valid?.filter(x=>x.marketContext?.d==='Tăng').length;
  return <div className="structure-summary"><h3>{SCENARIOS[c.scenario]}</h3>
    <p>Bối cảnh theo nến đã chốt {c.asOf??'—'} · VNINDEX {c.market} · D {c.d} · W {c.w} · M {c.m}</p>
    <p>RS20 {fmt(c.rs20,2)}% · RS60 {fmt(c.rs60,2)}% · {NOTES[c.scenario]}</p>
    {c.recovery&&<p>D lấy lại MA20 ngày {c.recovery}, close hiện cao hơn 5 phiên trước.</p>}
    {c.turn&&<p>W xác nhận vượt {price(c.turn.level)} vào {c.turn.knownAt}. Đáy vô hiệu theo close W {price(c.turn.floor)} (nghìn VNĐ).</p>}
    {!!valid?.length&&<p>Độ rộng trong mẫu đang phân tích: {up}/{valid.length} mã có xu hướng D tăng trên cùng phiên ({cohort?.length} mã đã phân tích). Độ rộng dùng để đối chiếu.</p>}
    {a.methodFit?.contextualAlternative&&<p>Setup khác phù hợp bối cảnh: {a.methodFit.contextualAlternative}. Phương pháp đứng đầu có tỷ lệ bằng chứng dẫn dắt đạt cao hơn.</p>}
    {a.methodFit?.preferred&&<small>Phương pháp hiển thị thuộc nhóm ưu tiên của bối cảnh này.</small>}
  </div>;
}
