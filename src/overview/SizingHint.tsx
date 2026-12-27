import {sizingHint} from './sizing-hint';

export function SizingHint({record,settings,exposure}:{
 record:Parameters<typeof sizingHint>[0];settings:Parameters<typeof sizingHint>[1];exposure:number|null;
}){
 const hint=sizingHint(record,settings,exposure);
 if(!hint)return <small>—</small>;
 return <small title="Vốn mô hình theo mỗi mã, gồm phí ở giá vào tối đa. Cần kiểm tra phần vốn còn lại của mã, ngành, tổng rủi ro và drawdown trong Bàn giao dịch.">
  {hint.percent.toLocaleString('vi-VN',{maximumFractionDigits:2})}% · {hint.shares.toLocaleString('vi-VN')} cp
  {' · '}Mức thị trường {hint.exposure}%
 </small>;
}
