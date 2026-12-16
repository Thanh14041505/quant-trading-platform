import type {Candle} from '../quant/types';
import type {marketInternals} from './market-health';

export type Internals=ReturnType<typeof marketInternals>;
export const phases=[
  {name:'Thu hẹp',action:'Giữ sức mua, giảm đòn bẩy. Chờ số mã tạo đáy mới giảm trước khi thăm dò.',
    sectors:'Điện, nước, dược, thực phẩm, hàng thiết yếu, viễn thông',
    assets:'Tiền gửi, tín phiếu và trái phiếu ngắn hạn chất lượng cao',
    drivers:'Lãi suất huy động, USD/VND, áp lực tái cấp vốn và biên lợi nhuận.'},
  {name:'Tạo đáy',action:'Lập danh sách cổ phiếu giữ nền. Chờ vượt MA50 và độ rộng cải thiện để xác nhận.',
    sectors:'Ngân hàng có chất lượng tài sản tốt, bảo hiểm, công nghệ, hạ tầng',
    assets:'Tiền mặt dự phòng, ETF chỉ số theo từng phần khi xác nhận',
    drivers:'Lãi liên ngân hàng, OMO, nợ xấu và ổn định tỷ giá. Trái phiếu dài hạn nhạy với lợi suất.'},
  {name:'Phục hồi',action:'Ưu tiên ngành vượt VNINDEX với nhiều mã cùng tham gia. Chờ kiểm định vùng vừa vượt.',
    sectors:'Chứng khoán, ngân hàng, bán lẻ, nhà ở, thép, vật liệu, xây dựng, ô tô',
    assets:'ETF cổ phiếu, cổ phiếu chu kỳ có dòng tiền xác nhận',
    drivers:'Tăng trưởng tín dụng, M2, giải ngân công và sức mua nội địa.'},
  {name:'Mở rộng',action:'Giữ mã dẫn dắt còn trên hỗ trợ. Theo dõi phân kỳ độ rộng và nâng mốc bảo vệ.',
    sectors:'KCN, cảng biển, logistics, xuất khẩu, dệt may, thủy sản, thiết bị điện, công nghệ',
    assets:'Quỹ cổ phiếu đa ngành và cổ phiếu có tăng trưởng lợi nhuận',
    drivers:'GDP, FDI thực hiện, đơn hàng, chi phí vận tải và tỷ giá.'},
  {name:'Chậm lại',action:'Hạn chế mua đuổi, kiểm tra breakout thất bại. Giảm vị thế khó thoát nếu độ rộng tiếp tục giảm.',
    sectors:'Tiện ích, y tế, tiêu dùng thiết yếu. Dầu khí, phân bón, cao su nếu giá bán thuận lợi',
    assets:'Tiền gửi ngắn hạn, cổ phiếu cổ tức bền vững',
    drivers:'CPI, lợi suất 10 năm và lãi suất thực. Vàng chịu thêm rủi ro tỷ giá và chênh lệch nội địa.'},
];
export function inferCycle(m:Internals,bars:Candle[]){
  const [fast,mid,slow]=m.breadth;
  const sufficient=Math.min(mid.n,slow.n,m.comparisonN)>=Math.max(5,.7*m.scope);
  const index=bars.at(-1)?.close;
  const ma=(period:number)=>bars.slice(-period).reduce((s,b)=>s+b.close,0)/period;
  const ma50=bars.length>=50?ma(50):null,ma200=bars.length>=200?ma(200):null;
  const leaders=m.sectors.filter(g=>g.n>=3&&g.coverage>=70&&Number(g.pct)>=50&&Number(g.rs20)>0)
    .sort((a,b)=>b.rs20!-a.rs20!);
  const result=(phase:number,why:string)=>({phase,why,ma50,ma200,leaders});
  if(!sufficient||!index||!ma50||!ma200||mid.pct==null||slow.pct==null||fast.pct==null||m.delta50==null||m.index5==null)
    return result(-1,'Cần 200 phiên VNINDEX, ít nhất 5 mã và 70% rổ đủ lịch MA200 và so sánh MA50.');
  const widening=m.delta50>=3&&m.index5>0&&fast.pct>mid.pct;
  const narrowing=m.delta50<=-3&&m.newLow20>m.newHigh20;
  const failure=m.matured>=10&&m.failed/m.matured>=.5;
  if(index>ma200&&(narrowing||(failure&&m.delta50<0&&index<ma50)))
    return result(4,'Chỉ số còn trên MA200 nhưng độ rộng suy yếu cùng áp lực từ đáy mới hoặc breakout thất bại.');
  if(index>ma50&&ma50>=ma200&&mid.pct>=55&&slow.pct>=50&&m.newHigh20>=m.newLow20&&!failure)
    return result(3,'MA50 trên MA200, đa số cổ phiếu giữ xu hướng trung và dài hạn.');
  if(index>ma50&&mid.pct>=40&&widening&&m.newHigh20>m.newLow20&&!failure)
    return result(2,'Giá trên MA50, độ rộng tăng ít nhất 3 điểm % trong 5 phiên và đỉnh mới lấn át đáy mới.');
  if(index<=ma200&&mid.pct<50&&widening&&m.newHigh20>=m.newLow20)
    return result(1,'Độ rộng và chỉ số hồi 5 phiên, đáy mới không còn lấn át. Xu hướng dài hạn còn yếu.');
  if(index<ma50&&index<ma200&&mid.pct<40&&slow.pct<50&&m.newLow20>m.newHigh20)
    return result(0,'Chỉ số dưới MA50 và MA200, dưới 40% rổ giữ MA50, đáy mới chiếm ưu thế.');
  return result(-1,'Giá, độ rộng và mức xác nhận chưa đồng thuận. Chờ thêm phiên trước khi tăng rủi ro.');
}
