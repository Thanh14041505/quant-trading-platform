import {recentTurns} from './turns';
import type { Analysis } from './model';
import {hasBullishDivergence,parseConfirmedDivergenceView,readConfirmedDivergences} from './divergence-filter';
import {isWyckoffView,matchesWyckoffView} from './strategy-lab/wyckoff-display';
import {vnDateFromUnix} from './quant/dates';
import {isDivergenceWatch} from './quant/early-divergence';
export const BASE_VIEWS=[
 {id:'accumulation',label:'Mọi nền gần đây',description:'Nền ngắn quanh MA9 và nền đáy Fib 0.618. Xem riêng giai đoạn chờ vượt và vừa rời nền.'},
 {id:'baseWatch',label:'Nền ngắn chờ vượt',description:'Nền ngắn còn giữ biên trên nến D đã chốt. Theo dõi vượt đỉnh nền và xác nhận bằng khối lượng.'},
 {id:'baseExit',label:'Nền ngắn vừa vượt',description:'Giá đã đóng qua biên trên của nền ngắn. Xem có xác nhận và giá hiện đã cách đỉnh nền bao xa.'},
 {id:'baseFailed',label:'Nền ngắn mất hiệu lực',description:'Giá đã làm nền ngắn gần nhất mất hiệu lực. Cần hình thành vùng mới.'},
 {id:'baseFib',label:'Nền đáy Fib 0.618',description:'Nền từ 6 phiên quanh MA9 phẳng trong vùng đáy–Fib 0.618, hoặc vừa rời vùng đó.'},
] as const;
export const isBaseView=(id:string)=>BASE_VIEWS.some(v=>v.id===id);

function matchesBase(a:Analysis,id:string):boolean {
 if(a.row.status!=='OK'||a.row.sessionLagDays<0||a.row.sessionLagDays>3)return false;
 const short=a.shortBase?.state;
 switch(id){
  case 'baseWatch':return short==='PREPARE';
  case 'baseExit':return short==='UNCONFIRMED'||short==='BREAKOUT';
  case 'baseFailed':return short==='FAILED';
  case 'baseFib':return a.accumulation?.matched===true;
  default:return a.shortBase?.matched===true||a.accumulation?.matched===true;
 }
}

export const VIEWS=[
 {id:'turnLow',label:'Vừa xác nhận đáy · SMC',description:'Đáy swing ZigZag theo ngưỡng SMC chung mới xác nhận≤10 phiên D trước; chưa có close phá đáy. Ngày xác nhận khác ngày xuất hiện đáy; chưa phải quyền mua.'},
 {id:'turnHigh',label:'Vừa xác nhận đỉnh · SMC',description:'Đỉnh swing ZigZag theo ngưỡng SMC chung mới xác nhận≤10 phiên D trước; chưa có close vượt đỉnh. Không phải lệnh short hay yêu cầu bán hết.'},
 {id:'turnLowToday',label:'Đáy xác nhận phiên scan',description:'Đáy ZigZag theo ngưỡng SMC chung có ngày xác nhận bằng phiên đã chốt cuối snapshot. Không phải đáy được tạo ngay trong phiên đó.'},
 {id:'turnHighToday',label:'Đỉnh xác nhận phiên scan',description:'Đỉnh ZigZag theo ngưỡng SMC chung có ngày xác nhận bằng phiên đã chốt cuối snapshot. Bảng Đỉnh/đáy mới có cả pivot3/3 và ngày/giá cụ thể.'},
 {id:'all',label:'Tất cả',description:'Toàn bộ mã đã phân tích.'},
 {id:'buy',label:'Có thể mua',description:'Setup xác nhận, giá trong entry, R:R ròng đủ và mua được tối thiểu một lô.'},
 {id:'probe',label:'Thăm dò',description:'Thăm dò tại hỗ trợ với R:R riêng, hoặc hồi/đảo chiều đã xác nhận; dùng 50% ngân sách rủi ro.'},
 {...BASE_VIEWS[0],label:'Nền tích lũy'},
 {id:'price',label:'Chờ vùng mua',description:'Có kế hoạch long hợp lệ; giá trên entry và chưa tới TP. Đánh giá lại xác nhận khi retest.'},
 {id:'breakout',label:'Chờ breakout',description:'Có nền / kế hoạch; chờ vượt đỉnh và volume xác nhận.'},
 {id:'confirm',label:'Chờ xác nhận',description:'Đã nhận diện setup nhưng checklist hoặc nến kích hoạt chưa đủ.'},
 {id:'setup',label:'Chờ setup',description:'Chưa có setup đủ rõ. Không gộp vào chờ vùng mua.'},
 {id:'smc',label:'SMC Longs',description:'Quorum fresh BUY theo bản đồ khung lớn; độc lập với trạng thái thực thi T+.'},
 {id:'smcdiv',label:'SMC + phân kỳ',description:'SMC fresh BUY và phân kỳ RSI Composite dương thường đã xác nhận.'},
 {id:'rr',label:'R:R / biên mỏng',description:'R:R ròng hoặc biên lợi nhuận đến cản chính chưa đủ; không tự dời TP xa hơn.'},
 {id:'extended',label:'Không mua đuổi',description:'Giá đã tới/vượt TP1 của kế hoạch.'},
 {id:'blocked',label:'Cần xem lại',description:'Dữ liệu/veto, thiếu kế hoạch hoặc thăm dò đang tắt.'},
 {id:'ichiD',label:'Test Tenkan/Kijun D',description:'Test và giữ Tenkan9 hoặc Kijun17 ngày; chưa tự là lệnh mua.'},
 {id:'ichiW',label:'Test Tenkan/Kijun W',description:'Test và giữ Tenkan/Kijun tuần đã đóng.'},
 {id:'ichiM',label:'Test Tenkan/Kijun M',description:'Test và giữ Tenkan/Kijun tháng đã đóng.'},
 {id:'dgM',label:'Test DG tháng',description:'Test DG65 hoặc DG129 tháng trong dung sai; chưa tự đồng nghĩa mua.'},
 {id:'dgW',label:'Test DG tuần',description:'Test DG tuần trong dung sai, có đóng lại trên đường.'},
 {id:'dgD',label:'Test DG ngày',description:'Test DG ngày trong dung sai, có đóng lại trên đường.'},
 {id:'dgRisk',label:'Gãy / sát cản',description:'DG vừa gãy hoặc giá nằm sát phía dưới MA/DG/Kumo mạnh: xem cảnh báo quản trị vị thế.'},
 {id:'maBase',label:'Nền MA9',description:'Ít nhất 4/5 phiên đóng trong ±2% quanh MA9.'},
 {id:'bbD',label:'BB nén D',description:'BB20×2σ ngày co hẹp theo percentile/median hoặc width rất thấp.'},
 {id:'bbW',label:'BB nén W',description:'BB tuần co hẹp; nến tuần gần nhất có thể còn hình thành.'},
 {id:'bbM',label:'BB nén M',description:'BB tháng co hẹp; cần đủ lịch sử, nến tháng có thể còn hình thành.'},
 {id:'divEarlyD',label:'Phân kỳ sớm D',description:'Dương/âm, thường/ẩn trên RSI, MACD, MFI hoặc CMF. Giá và chỉ báo đã cùng phản ứng, hoặc cặp đạt chuẩn trên hai nến phải và đang chờ phản ứng. Đọc nến ngày đã chốt.'},
 {id:'bullD',label:'PK dương D · xác nhận',description:'Ít nhất một RSI/MACD/MFI/CMF đạt DIV-STRICT-1: RSI≤30/MFI≤25 hoặc MACD/CMF đủ sâu; thường/ẩn có điều kiện trend, còn hiệu lực tối đa3 nến sau xác nhận. Không tự là lệnh mua.'},
 {id:'bullW',label:'PK dương W · xác nhận',description:'PK dương DIV-STRICT-1 trên tuần đã đóng, tối đa3 nến sau xác nhận; hết hiệu lực nếu đóng thủng đáy B. Không dùng tuần đang hình thành.'},
 {id:'bullM',label:'PK dương M · xác nhận',description:'PK dương DIV-STRICT-1 trên tháng đã đóng, tối đa3 nến sau xác nhận; hết hiệu lực nếu đóng thủng đáy B. Không dùng tháng đang hình thành.'},
 {id:'maLoss',label:'Mất MA9',description:'Hai phiên ngày đóng liên tiếp dưới SMA9: cảnh báo thoát/giảm vị thế đang giữ.'},
 {id:'discount',label:'Discount',description:'Chỉ vị trí trong cấu trúc SMC, chưa phải tín hiệu mua.'},
] as const;
export function matchesView(a:Analysis,id:string):boolean {
 if(isWyckoffView(id)){
  const phase=a.wyckoffPhase,basis=a.priceBasis;
  if(!phase?.asOf||basis?.provisional||basis?.needsRefresh||basis?.benchmarkNeedsRefresh)return false;
  const day=vnDateFromUnix(phase.asOf);
  if(day!==a.feed.sessionDate||basis?.lastClosedSession&&day!==basis.lastClosedSession
      ||basis?.benchmarkSession&&day!==basis.benchmarkSession)return false;
  return matchesWyckoffView(phase,id);
 }
 if(id.startsWith('divConfirm:')){
  const divergence=parseConfirmedDivergenceView(id);
  return divergence!=null&&readConfirmedDivergences(a,divergence).events.length>0;
 }
 if(isBaseView(id))return matchesBase(a,id);
 if(id.startsWith('turn')){const kind=id.includes('Low')?'L':'H';return a.row.status==='OK'&&a.row.sessionLagDays>=0&&a.row.sessionLagDays<=3&&recentTurns(a.turns,'MAJOR',id.endsWith('Today')?0:10).some(e=>e.kind===kind);}
 switch(id){case 'all':return true;case 'divEarlyD':return a.research.frames.D.earlyDivergences?.some(d=>isDivergenceWatch(d.status))??false;case 'bullD':return hasBullishDivergence(a,'D');case 'bullW':return hasBullishDivergence(a,'W');case 'bullM':return hasBullishDivergence(a,'M');case 'buy':return a.decision==='BUY_NOW';case 'probe':return a.decision==='PROBE';case 'price':return a.decision==='WAIT_PRICE';case 'breakout':return a.decision==='WAIT_BREAKOUT';case 'confirm':return a.decision==='WAIT_CONFIRMATION';case 'setup':return a.decision==='WAIT_SETUP';case 'smc':return a.row.smc?.fresh==='BUY';case 'smcdiv':return a.smcDivergence;case 'rr':return a.decision==='LOW_RR'||a.decision==='LOW_REWARD';case 'extended':return a.decision==='EXTENDED';case 'blocked':return ['BLOCKED','NO_PLAN','COUNTERTREND_OFF'].includes(a.decision);case 'ichiD':case 'ichiW':case 'ichiM':return a.technical.levels.some(l=>(l.kind==='TENKAN'||l.kind==='KIJUN')&&l.frame===id.slice(-1)&&l.tested);case 'dgM':return a.technical.dgTest.includes('M');case 'dgW':return a.technical.dgTest.includes('W');case 'dgD':return a.technical.dgTest.includes('D');case 'dgRisk':return a.technical.dgBroken.length>0||!!a.technical.strongResistance;case 'maBase':return a.technical.bands.D.maBase;case 'bbD':return a.technical.bands.D.squeeze;case 'bbW':return a.technical.bands.W.squeeze;case 'bbM':return a.technical.bands.M.squeeze;case 'maLoss':return a.technical.bands.D.maLoss;case 'discount':return a.row.smc?.pd==='DISCOUNT';default:return false;}
}
