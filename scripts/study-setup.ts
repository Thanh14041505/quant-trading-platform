import {setupStudyConfig as config} from '../src/validation/setup-config';
import {type studyUniverse} from './study-universe';
import {horizon,setupIds,studySettings,type SetupEvent} from './setup-events';
import {compareSetup} from './setup-metrics';
import {publish} from './study-cache';
import {COST_VERSION} from '../src/trading-costs';
import {STRATEGY_VERSION} from '../src/strategy-lab/rules';
import {planKind} from '../src/entry-pricing';

export function report(data:ReturnType<typeof studyUniverse>,events:SetupEvent[]){
 const windows=compareSetup(events,setupIds,data.dates,horizon);
 const {buyFee,sellFee,sellTax,slippage,risk,maxPosition,capital,strategyLeads}=studySettings;
 const settings={...config,signal:STRATEGY_VERSION,costs:COST_VERSION,horizon,buyFee,sellFee,sellTax,
  slippage,risk,maxPosition,capital,strategyLeads,allowCountertrend:studySettings.allowCountertrend,indexHash:data.summary.indexHash,
  symbols:data.symbols.length,requested:data.summary.requested};
 const labels=['Toàn kỳ','Phát triển','Xác thực','Kiểm tra cuối'];
 const fmt=(v:number|null)=>v===null?'—':v.toFixed(2);
 const tables=windows.map((w,i)=>[
  '## '+labels[i]+' · '+w.first+' → '+w.last,
  'Loại '+w.excluded+' tín hiệu qua biên thời gian. Còn '+w.total.signals+' lượt kích hoạt và '+w.total.shared+' lệnh đóng chung.',
  ...[w.total.legacy,w.total.trial].map((t,j)=>(j?'SETUP-1':'v1.127')+' · '+t.n+' lệnh đóng · R:R dự kiến '+fmt(t.plannedRR)+' · kỳ vọng '+(t.meanR===null?'—':t.meanR.toFixed(3)+'R')+'.'),
  '',
  '| Quy tắc | Hồ sơ | Tín hiệu | Phát | Không khớp | Chưa rõ | Đóng | R:R dự kiến | E(R) | Ròng % | MFE % | MAE % | TP1 % | DD % | Lệnh DD |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...w.rows.flatMap(row=>[row.legacy,row.trial].map((r,j)=>'| '+[row.id,(j?'Mới ':'Cũ ')+planKind(row.id,false,j?{setupPricing:config.pricing}:undefined),
   row.signals,r.issued,r.noFill,r.pending,r.n,...[r.plannedRR,r.expectancyR,r.netPct,r.mfe,r.mae,r.tpPct,r.maxDrawdown].map(fmt),r.trades].join(' | ')+' |')),
 ].join('\n')).join('\n\n');
 publish('SETUP-STUDY','Đối chiếu hồ sơ giá v1.127 và SETUP-1',{settings,windows},[
  'Chạy `npm run study:universe -- --download` rồi `npm run study:setup`. Đối chiếu danh sách và mã kiểm tra từng chuỗi trong STUDY-UNIVERSE.json. Rổ gồm '+settings.symbols+'/'+settings.requested+' cổ phiếu. Không dùng báo cáo này để tự đổi cấu hình.',
  'Sau 249 phiên khởi động, xét từng phiên D với 13 quy tắc có thể kích hoạt. BASE thuần không sinh lệnh. Dùng sáu nhóm dẫn dắt, bỏ PRICE_VOLUME để bật các quy tắc chuyên biệt. Cả hai nhánh đều cho phép thăm dò. Hồ sơ trong bảng áp dụng khi thuận xu hướng, tín hiệu ngược xu hướng luôn dùng PROBE. DG tháng cần ít nhất 65 tháng nên có thể thiếu toàn bộ tín hiệu.',
  'So từng quy tắc độc lập, trước bước xếp hạng. Tái xác nhận tín hiệu trên lịch sử cắt tại ngày xét. Dùng cùng cổng Scanner, SL theo cấu trúc, TP1, trần mua và sàn thực tế. Khớp ở mở cửa kế tiếp trong vùng hợp lệ. Phí mỗi chiều '+buyFee+'%, thuế bán '+sellTax+'%, trượt mỗi chiều '+slippage+'% và làm tròn bước giá. Dùng OPEN của sổ forward, chờ ba phiên kể từ khi khớp, xét bán từ phiên thứ tư, tối đa '+horizon+' phiên trừ khi bị hoãn. Không gán lợi nhuận cho lệnh chưa rõ hay không khớp.',
  'E(R) là trung bình lãi lỗ ròng chia cho rủi ro ban đầu sau chi phí. MFE và MAE là biến động giá thuận và nghịch từ giá mua đã khớp, tính cả giá bán nhưng bỏ cực trị trong ngày bán. TP1 là tỷ lệ thực sự thoát tại TP1. Tín hiệu có thể chồng nhau. Xem số ngày khác nhau, quyết định, lệnh khớp chung và nguyên nhân loại trong JSON.',
  'DD đo mức sụt vốn lớn nhất sau các lần bán, riêng mỗi quy tắc, tối đa một vị thế và ưu tiên mã theo bảng chữ cái. Tái đầu tư theo tỷ lệ vốn của ticket với ngân sách 1%, thăm dò 0,5%, trần vị thế 20%. Không chọn lại mã khác khi không khớp. Ẩn DD nếu lệnh đã chọn chưa rõ kết quả. Không phản ánh sụt giảm trong lúc giữ.',
  'Trung bình gộp theo từng lệnh đã đóng, kể cả khi một mã có nhiều tín hiệu cùng ngày. Đây là thống kê sự kiện, không đại diện cho tỷ suất danh mục.',
  'Chia 60/20/20 theo thời gian sau khởi động. Loại cửa sổ vắt qua biên ở cả hai nhánh. Toàn kỳ tính cả các cửa sổ đó. Không tối ưu tham số trên kỳ cuối. Dưới 30 lệnh chỉ có giá trị mô tả. Dấu — là thiếu quan sát.',
  tables,
 ].join('\n\n'));
}
