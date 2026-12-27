// Gom 56 rule D của Backtest Lab thành 10 họ, vì nhiều rule bắt cùng một hành vi giá.
// Một họ có tín hiệu khi BẤT KỲ rule thành viên nào báo mua, và không chồng lệnh trong họ.
import type {SmartId} from '../smart-filters';

export interface Family{key:string;name:string;note:string;ids:SmartId[]}
const ids=(s:string)=>s.split(' ') as SmartId[];
export const FAMILIES:Family[]=[
  {key:'vsa',name:'VSA: test cung, cạn cung',note:'Lực bán yếu dần ở nhịp chỉnh rồi cầu xác nhận. Các bản kèm EMA, CMF, Kijun, BB chỉ khác bộ lọc.',
    ids:ids('VSA_STOP_TEST_SOS VSA_PULLBACK_NS VSA_EMA_RSI VSA_CMF_MFI VSA_KIJUN_RETEST VSA_BB_DRY VSA_TEST VSA_BREAKOUT_RETEST')},
  {key:'wyckoff',name:'Wyckoff: spring, đảo chiều đáy',note:'Thủng đáy giả hoặc cạn cung ở đáy rồi lấy lại biên. Bắt đáy, rủi ro cao khi xu hướng lớn còn giảm.',
    ids:ids('WYCKOFF_SPRING_TEST WYCKOFF_DRYUP BASE_WYCKOFF BOTTOM_REVERSAL')},
  {key:'base',name:'Nền tích lũy, siết biên',note:'Giá đi ngang hẹp dần (VCP, nền yên, nền nâng đáy, SMC) rồi mới có điểm vào.',
    ids:ids('QUIET_RANGE QUIET_FIB RISING_BASE VCP_TIGHTEN BASE_CONFLUENCE ACCUM_FVG_OB BASE_SMC')},
  {key:'breakout',name:'Vượt đỉnh, sức mạnh dẫn dắt',note:'Mua khi vượt đỉnh hoặc test lại đỉnh cũ, ưu tiên mã mạnh hơn thị trường.',
    ids:ids('DONCHIAN_RS BREAK_RETEST LEADER_REST VN_MOMENTUM_FLOW')},
  {key:'squeeze',name:'Nén biến động rồi bung (BB, NR7)',note:'Biên độ co lại rồi phá lên. Khác nhóm vượt đỉnh ở điều kiện phải nén trước.',
    ids:ids('BB_FLOW_BREAK BB_BASE BB_BREAK BB_WATCH NR7_BREAK SQUEEZE_RS BASE_BB')},
  {key:'trend',name:'Hồi theo xu hướng (MA, MACD, RSI)',note:'Xu hướng đang tăng, mua khi chỉnh về MA hoặc động lượng quay lại.',
    ids:ids('MA_FLOW MA_FAST MA_SLOW MA_CROSS_RETEST BASE_MA W_TREND_D_TEST RSI_PULLBACK MACD_TREND')},
  {key:'ichimoku',name:'Ichimoku',note:'Phá mây, hồi Kijun, bám Tenkan. Cùng một hệ đường nên gom chung.',
    ids:ids('ICHI_DOUBLE_KUMO ICHI_ATTRACTION ICHI_TRIPLE_SWORD ICHI_CHIKOU_CLEAR ICHI_RIDE ICHI_PULLBACK BASE_ICHIMOKU')},
  {key:'daogam',name:'Dao Găm (ngày, tuần, tháng)',note:'Cùng một mẫu Dao Găm đọc ở ba khung.',ids:ids('DG_D DG_W DG_M')},
  {key:'divergence',name:'Phân kỳ (RSI, MACD, MFI, CMF)',note:'Giá tạo đáy mới nhưng chỉ báo không theo, chờ lấy lại mốc.',
    ids:ids('DIV_WATCH DIV_RECLAIM FLOW_DIVERGENCE_RECLAIM BASE_RSI BASE_MACD BASE_MFI BASE_CMF')},
  {key:'meanrev',name:'Hồi về trung bình khi đi ngang',note:'Giá lấy lại dải BB dưới sau quá bán, hợp thị trường không có xu hướng.',ids:ids('BB_MEAN_RECLAIM')},
];
