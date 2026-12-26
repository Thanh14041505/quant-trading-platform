import type {CandidatePlan} from './candidate-plan';

const price=(value:number)=>value.toLocaleString('vi-VN',{maximumFractionDigits:0});

export function CandidateConditions({plan}:{plan:CandidatePlan}){
  return <dl className="candidate-conditions">
    <div><dt>{plan.research?'Vùng giá tham khảo':'Điều kiện giá'}</dt>
      <dd>{plan.zone?plan.zone.map(price).join(' – ')+' đ':'Chưa có vùng đủ căn cứ'}</dd></div>
    <div><dt>Mốc vô hiệu</dt><dd>{plan.stop==null?'Thiếu mốc':price(plan.stop)+' đ'}</dd></div>
    <div><dt>Cần xác nhận</dt><dd>{plan.confirmation}</dd></div>
  </dl>;
}
