import type {CandidatePlan} from './candidate-plan';

const price=(value:number)=>value.toLocaleString('vi-VN',{maximumFractionDigits:0});

export function CandidateConditions({plan}:{plan:CandidatePlan}){
  const steps=plan.confirmation.split(' · ');
  return <dl className="candidate-conditions">
    <div><dt>{plan.research?'Vùng giá tham khảo':'Điều kiện giá'}</dt>
      <dd>{plan.zone?plan.zone.map(price).join(' – ')+' đ':'Chưa có vùng đủ căn cứ'}</dd></div>
    <div><dt>Mốc vô hiệu</dt><dd>{plan.stop==null?'Thiếu mốc':price(plan.stop)+' đ'}</dd></div>
    <div><dt>Cần xác nhận</dt><dd>{steps.length>1&&plan.confirmation.length>110?
      <details><summary>{steps[0]} <b>+{steps.length-1} mục</b></summary>
        <ul>{steps.slice(1).map((step,i)=><li key={i}>{step}</li>)}</ul>
      </details>:plan.confirmation}</dd></div>
  </dl>;
}
