import {CLOSE_HOUR_ICT} from './session-clock.mjs';
import {VSA_CONFLUENCE_PRESETS,isVsaConfluence,vsaConfluence,type VsaConfluenceId} from './strategy-lab/vsa-confluence';
import {VSA_BEAR_RISK_ID,VSA_SEQUENCE_IDS,vsaBearRisk,vsaSequence} from './strategy-lab/vsa-sequence';
import {TECHNICAL_STATE_PRESETS,TECHNICAL_STATE_D_ONLY} from './strategy-lab/technical-states';
import {ICHIMOKU_ALPHA_PRESETS} from './strategy-lab/ichimoku-alpha';
import {INDICATOR_ALPHA_PRESETS,isIndicatorAlpha,indicatorAlpha} from './strategy-lab/indicator-alpha';
import {CANDLE_STATE_PRESETS,CANDLE_STATE_D_ONLY} from './strategy-lab/candle-state';
import type {SmcSwingConfig} from './quant/smc-config';
import {supplyTest} from './strategy-lab/vsa-test';
import {quietMembership} from './strategy-lab/quiet-base';
import {activeDivergences} from './quant/divergence-policy';
import {risingBaseMembership} from './strategy-lab/rising-base';
import {dryupMembership} from './strategy-lab/wyckoff-dryup';
import type {Candle} from './quant/types';
import type {SmartSnapshot,SmartReadResult} from './strategy-lab/rules';
import type {IchiConfig} from './quant/ichimoku';
import {computeTf} from './quant/ichimoku';
import {closedFrameSeries} from './hold/technical.mjs';
import {prepareFrame,ruleAt} from './research';
import type {Family} from './research';
import type {FramePack,RuleSignal} from './research';
import type {Analysis} from './model';
export const BASE_FAMILIES={BASE_MA:'MA',BASE_BB:'BB',BASE_ICHIMOKU:'ICHIMOKU',BASE_RSI:'RSI',BASE_MACD:'MACD',BASE_MFI:'MFI',BASE_CMF:'CMF',BASE_WYCKOFF:'WYCKOFF',BASE_SMC:'SMC',BASE_CONFLUENCE:'CONFLUENCE'} as const satisfies Record<string,Family>;
export const SMART_PRESETS=[
 {id:VSA_BEAR_RISK_ID,name:'Wyckoff · Upthrust → No Demand → SOW',note:'D · cảnh báo rủi ro. Vượt giả đỉnh nền, hồi thiếu cầu rồi mất biên dưới có áp lực bán. Không tạo lệnh short.'},
 {id:'VSA_STOP_TEST_SOS',name:'VSA · hấp thụ → test cung → SOS',note:'D · hấp thụ sau giảm, test cung khối lượng thấp rồi vượt đỉnh test có cầu. Đáy hấp thụ là mốc vô hiệu.'},
 {id:'VSA_PULLBACK_NS',name:'VSA · cạn cung trong nhịp chỉnh',note:'D · xu hướng tăng, hồi về hỗ trợ, test cạn cung và xác nhận vượt đỉnh test. Theo dõi hỗ trợ và SL gốc.'},
 {id:'WYCKOFF_SPRING_TEST',name:'Wyckoff · Spring → Test → SOS',note:'D · dùng nền đã biết trước, xuyên đáy và lấy lại biên. Test riêng, chỉ kích hoạt khi vượt mốc có cầu.'},
 {id:'VSA_BREAKOUT_RETEST',name:'VSA · phá nền → retest cạn cung',note:'D · phá nền đã biết có spread/volume, giữ biên, test lại vol thấp rồi xác nhận vượt đỉnh test.'},
 ...VSA_CONFLUENCE_PRESETS,
 ...INDICATOR_ALPHA_PRESETS,
 ...ICHIMOKU_ALPHA_PRESETS,
 ...TECHNICAL_STATE_PRESETS,
 ...CANDLE_STATE_PRESETS,

 {id:'VSA_TEST',name:'VSA · test cung tại hỗ trợ',note:'D · test đáy 10 phiên với biên và RVOL ≤0.8× TB20 trước; chờ vượt đỉnh test trong 3 phiên, RVOL ≥1.2×.'},
 {id:'QUIET_RANGE',name:'Wyckoff · đáy range + RVOL thấp dài',note:'QB-1 · chỉ D: ≥5 phiên liên tiếp RVOL≤0.8 (TB20 trước, không gồm phiên đang xét), nền giữ/co biên ở35% dưới range đã xác nhận trước nền và giảm≥15% từ đỉnh120 trước. Đếm tối đa60+, chưa định danh tổ chức; chờ breakout có cầu.'},
 {id:'QUIET_FIB',name:'SMC/Fib · nền đáy + RVOL thấp dần',note:'QB-1 · chỉ D: RVOL≤0.8 ít nhất5 phiên, median3 cuối≤90%3 đầu và≥3/4 bước cuối không tăng; nền trong L→H−0.618(H−L) từ swing theo ngưỡng SMC chung đã xác nhận trước nền. Chưa gọi là pha Wyckoff; chờ vượt nền/RVOL1.3.'},
 {id:'BASE_MA',name:'MA · rule Backtest Lab',note:'Đúng rule MA của Backtest Lab: MA20>MA50, test MA9/20, nến không đỏ; thoát2 nến mất MA9 hoặc mất MA50. Khác bộ MA_FAST/MA_SLOW.'},
 {id:'BASE_BB',name:'BB · rule Backtest Lab',note:'Đúng rule BB của Backtest Lab: BB nén ở nến trước, vượt đỉnh5 với RVOL≥1.2; thoát2 nến mất MA9. Khác BB_BREAK.'},
 {id:'BASE_ICHIMOKU',name:'Ichimoku / DG · rule Backtest Lab',note:'Đúng rule Ichimoku: test DG65/129 hoặc Tenkan/Kijun, nến không đỏ, flow không âm; thoát2 nến mất Kijun. Không đồng nhất với DG_D/W/M.'},
 {id:'BASE_RSI',name:'PK RSI · xác nhận mới',note:'DIV-STRICT-1: RSI ít nhất một pivot≤30, Δ≥5; PK ẩn cần trend. Đúng rule RSI của Backtest Lab: PK dương thường/ẩn, pivot đã chốt sau3 nến phải; chỉ kích hoạt tại nến xác nhận có phục hồi. Thoát PK âm mới hoặc SL/maxHold.'},
 {id:'BASE_MACD',name:'PK MACD · xác nhận mới',note:'DIV-STRICT-1: hai pivot MACD<0, ít nhất một sâu≥0.5ATR14, Δ≥0.1ATR14. Đúng rule MACD của Backtest Lab; phân kỳ tại pivot đã xác nhận và nến phục hồi. Không phải MACD cắt signal của MACD_TREND.'},
 {id:'BASE_MFI',name:'PK MFI · xác nhận mới',note:'DIV-STRICT-1: MFI ít nhất một pivot≤25, Δ≥5; PK ẩn cần trend. Đúng rule MFI của Backtest Lab; PK dương thường/ẩn tại ngày xác nhận pivot kèm phục hồi. Không xác định nhà đầu tư mua gom.'},
 {id:'BASE_CMF',name:'PK CMF · xác nhận mới',note:'DIV-STRICT-1: ít nhất một CMF≤−0.10, Δ≥0.05. Đúng rule CMF của Backtest Lab; phân kỳ tại pivot đã xác nhận kèm phục hồi. Khác điều kiện CMF>0 của các bộ phối hợp.'},
 {id:'BASE_WYCKOFF',name:'Wyckoff · SOS range',note:'Đúng rule Wyckoff của Backtest Lab: SOS trên range swing có xác nhận và volume; thoát SOW hoặc SL/maxHold. Không ép pha và không phải WD-1.'},
 {id:'BASE_SMC',name:'SMC · test HL swing theo ngưỡng SMC chung',note:'Đúng rule SMC của Backtest Lab: ZigZag theo ngưỡng SMC chung đã xác nhận, HH/HL rồi test đáy trong dung sai; thoát mất đáy. Khác Quorum SMC tổng hợp Scanner.'},
 {id:'BASE_CONFLUENCE',name:'MA + Ichimoku + flow · rule Lab',note:'Đúng rule phối hợp của Backtest Lab: MA trend + test Ichimoku + CMF dương; thoát MA/Ichimoku. Không thay thế từng bộ độc lập.'},
 {id:'RISING_BASE',name:'Nền nhích lên · MA9 + volume co',note:'RB-1: nền12/20/30 nến co hẹp, giá nhích lên0.3–3.5%/5 nến, MA9 dốc nhẹ và đáy ngắn nâng, Vol5≤90%20 trước. Chuẩn bị; chờ vượt đỉnh nền với RVOL≥1.3, đóng khỏe trong10 nến; không hứa sắp nổ.'},
 {id:'WYCKOFF_DRYUP',name:'Wyckoff · nền đáy + vol co',note:'Giả thuyết WD-1: range swing SHORT/MEDIUM, giá ở35% dưới nền và thấp hơn đỉnh120≥15%; Vol5≤80%5 trước và≤70%20 trước, spread co, đáy giữ. Chuẩn bị; chỉ long sau vượt đỉnh phản ứng3 nến trong10 nến, RVOL≥1.2. Không xác định tổ chức mua gom.'},
 {id:'DG_D',name:'DG D · test thành công',note:'Test DG65/129 ngày trong2.5%, đóng xanh lấy lại đường không giảm rõ; chưa tự cấp quyền mua.'},
 {id:'DG_W',name:'DG W · test thành công',note:'Test đường DG tuần đã đóng bằng nến D hiện tại, dung sai2.5%, không bắt dao rơi.'},
 {id:'DG_M',name:'DG M · test thành công',note:'Test đường DG tháng đã đóng bằng nến D hiện tại, dung sai2.5%; cần đủ65/129 tháng.'},
 {id:'ICHI_RIDE',name:'Ichimoku · bám đường đi lên',note:'Tenkan≥Kijun, cả hai không giảm;4/5 nến giữ Tenkan/Kijun trong3%, trên đáy mây. Giá hiện tại cách Tenkan tối đa5%; >3% báo đã giãn, không là điểm mua.'},
 {id:'DIV_WATCH',name:'PK dương · giảm đang chậm',note:'PK dương thường DIV-STRICT-1 (RSI≤30/MFI≤25 hoặc MACD/CMF đủ sâu), đáy sau thấp hơn; MA20 đang giảm. Chưa coi là đảo chiều hoàn tất.'},
 {id:'DIV_RECLAIM',name:'PK dương · phá đáy rồi lấy lại',note:'PK dương thường DIV-STRICT-1 còn hiệu lực≤3 nến sau xác nhận, đáy sau thấp hơn đáy trước; đóng xanh lấy lại đáy trước và vượt đỉnh phiên trước, CMF≥0.'},
 {id:'LEADER_REST',name:'Mã mạnh · nghỉ giữ MA20',note:'Giá trên MA50 tăng,60 nến tăng≥10%;6 nến co biên≤6%, giữ MA20, volume5≤85%volume20 và CMF≥0. Proxy sức mạnh giá, chưa xác nhận leader thị trường.'},
 {id:'BB_BASE',name:'MA + BB · nền có cầu',note:'BB nén,5/6 đóng trong2%MA9, giữ MA20 và CMF dương. Chuẩn bị, chờ vượt đỉnh nền.'},
 {id:'MA_FLOW',name:'MA retest · CMF dương',note:'MA50 tăng; test MA9/20/200 trong2%, đóng xanh trên đường và CMF>0. Kích hoạt kỹ thuật, vẫn kiểm tra ticket.'},
 {id:'MA_FAST',name:'MA · hồi MA9/20',note:'MA20 tăng, MA9≥MA20; test trong2%, đóng xanh lấy lại đường. Thoát2 nến mất MA9.'},
 {id:'MA_SLOW',name:'MA · bật MA50/200',note:'MA50>MA200, cả hai không giảm; test MA50/200 trong2%, đóng xanh. Thoát2 nến mất MA50.'},
 {id:'BB_WATCH',name:'BB · co hẹp chờ hướng',note:'Width20×2σ thuộc20% thấp nhất120 mẫu trước và≤75% median. Chỉ theo dõi, chưa xác nhận hướng.'},
 {id:'BB_BREAK',name:'BB · bung lên sau nén',note:'Có nén trong5 phiên trước; đóng vượt dải trên hiện tại, width nở và nến xanh. Thoát2 nến mất dải giữa.'},
 {id:'ICHI_PULLBACK',name:'Ichimoku · hồi rồi bật',note:'Trên đáy Kumo;5 phiên trước có đóng dưới Kijun; hôm nay cắt lên Tenkan. Thoát2 nến mất Kijun. Bộ9–17–26 / dịch26.'}
 ,{id:'DONCHIAN_RS',name:'Donchian20 + RS · vượt đỉnh có cầu',note:'Đóng vượt đỉnh20 nến trước; MA20>MA50 tăng, RS20 so VNINDEX>0, RVOL trước20≥1.3 và đóng≥65% biên. Thoát2 nến mất MA20 hoặc mất đáy10 trước.'}
 ,{id:'RSI_PULLBACK',name:'MA + RSI + CMF · hồi rồi phục hồi',note:'Xu hướng MA20>MA50 tăng; RSI từng ở40–55 trong5 nến trước rồi cắt lên50; test MA20±2%, đóng phục hồi, CMF≥0. Thoát2 nến mất MA20 hoặc RSI<40.'}
 ,{id:'BREAK_RETEST',name:'Breakout + retest · volume co lại',note:'Đã vượt đỉnh20 với RVOL≥1.3 trong2–10 nến trước; giữ biên cũ, retest±2%, volume<80% bình quân20 trước rồi đóng phục hồi. Thoát2 nến mất MA20.'}
 ,{id:'MACD_TREND',name:'MA50 + MACD + CMF · động lượng trở lại',note:'Giá trên MA50 tăng; MACD cắt lên signal sau ít nhất1 histogram âm trong5 nến trước, RSI50–70 và CMF≥0. Thoát MACD cắt xuống hoặc2 nến mất MA20.'}
 ,{id:'NR7_BREAK',name:'NR7 + MA · phá nến nén',note:'Nến trước có biên nhỏ nhất7 nến; hôm nay vượt đỉnh nến đó, MA20>MA50 tăng, RVOL≥1.2, RSI50–70, đóng xanh. Thoát2 nến mất MA20.'}
 ,{id:'SQUEEZE_RS',name:'BB + RS + volume · bung nền mạnh',note:'BB_BREAK cộng RS20>0, RVOL≥1.3, RSI55–75 và MA20>MA50. Thoát2 nến mất dải giữa. Các điều kiện là giả thuyết, không phải PTKT tốt nhất.'}
 ,{id:'W_TREND_D_TEST',name:'W xu hướng + D MA20 · hồi đa khung',note:'Chỉ D: tuần đã đóng có giá>MA20>MA50 và MA20 không giảm; ngày test MA20±2%, MA20>MA50 tăng, CMF≥0 và đóng phục hồi. Thoát2 nến D mất MA20.'}
 ,{id:'ACCUM_FVG_OB',name:'SMC · tích lũy trong FVG / Order Block',note:'Chỉ D: xu hướng SMC BULL còn hiệu lực, giá hiện tại trong vùng FVG tăng hoặc Order Block tăng (±2%), RVOL≤0.85×TB20 (đang tích lũy yên lặng). Chuẩn bị; chờ RVOL≥1.2 và vượt biên trên FVG/OB để kích hoạt. Không xác nhận pha Wyckoff hay tổ chức mua gom.'}
 ,{id:'VCP_TIGHTEN',name:'VCP · co thắt dần (Minervini)',note:'Chỉ D: xu hướng nền trước tăng (≥25%/60 nến, MA50>MA200), nền co thắt — biên5 nến <70% biên10 trước, đáy nâng, Vol5≤85%TB20 (volume cạn). Chuẩn bị; chờ vượt đỉnh10 nến (pivot) với RVOL≥1.3. Không hứa breakout.'}
 ,{id:'BOTTOM_REVERSAL',name:'Đáy đảo chiều · lực giảm yếu dần',note:'Chỉ D: vị trí thấp (dưới MA200 hoặc giảm≥20% từ đỉnh120), RSI hồi từ vùng quá bán (≤40) và đang lên, nến xanh lấy lại, CMF cải thiện so 5 nến trước. Ứng viên bắt đáy khi lực giảm yếu dần — CHƯA xác nhận đảo chiều; chờ lấy lại kháng cự gần và R:R rõ.'}
] as const;
export type SmartId=typeof SMART_PRESETS[number]['id'];
/** A context filter describes a chart state and has no entry/exit contract. */
export type SmartContextId=typeof TECHNICAL_STATE_PRESETS[number]['id']|typeof CANDLE_STATE_PRESETS[number]['id']|typeof VSA_BEAR_RISK_ID;
export const SMART_CONTEXT=new Set<SmartId>([VSA_BEAR_RISK_ID,...[...TECHNICAL_STATE_PRESETS,...CANDLE_STATE_PRESETS].map(p=>p.id)]);
export const EXACT_SMART_PRESETS=SMART_PRESETS.filter(p=>!SMART_CONTEXT.has(p.id));
export const RESEARCH_ENTRY_IDS=new Set<SmartId>([...VSA_SEQUENCE_IDS,...VSA_CONFLUENCE_PRESETS.map(p=>p.id),...INDICATOR_ALPHA_PRESETS.map(p=>p.id),...ICHIMOKU_ALPHA_PRESETS.map(p=>p.id)]);
type VsaResearchId=typeof VSA_SEQUENCE_IDS[number]|VsaConfluenceId;
export const isVsaSequence=(id:SmartId):id is VsaResearchId=>VSA_SEQUENCE_IDS.some(key=>key===id)||isVsaConfluence(id);
export function vsaReadAt(p:FramePack,i:number,id:VsaResearchId){
 return isVsaConfluence(id)?vsaConfluence(p,i,id,j=>squeezeAt(p,j)):vsaSequence(p,i,id);
}

// Immutable FramePacks share these bounded-by-history calculations across filters and historical bars.
const bandCache=new WeakMap<FramePack,Map<number,{mid:number;upper:number;width:number}|null>>();
const squeezeCache=new WeakMap<FramePack,Map<number,boolean>>();
function bandAt(p:FramePack,j:number){let cache=bandCache.get(p);if(!cache){cache=new Map();bandCache.set(p,cache);}if(cache.has(j))return cache.get(j)!;const mid=p.ma[20][j];let out=null;if(mid!=null&&mid>0){let v=0;for(let k=j-19;k<=j;k++)v+=(p.candles[k].close-mid)**2;const sd=Math.sqrt(v/20);out={mid,upper:mid+2*sd,width:4*sd/mid};}cache.set(j,out);return out;}
function squeezeAt(p:FramePack,j:number){let cache=squeezeCache.get(p);if(!cache){cache=new Map();squeezeCache.set(p,cache);}if(cache.has(j))return cache.get(j)!;const now=bandAt(p,j);if(!now||j<139)return false;const widths=Array.from({length:120},(_,k)=>bandAt(p,j-120+k)!.width).sort((a,b)=>a-b),value=widths.filter(v=>v<=now.width).length/120<=.2&&now.width<=widths[60]*.75;cache.set(j,value);return value;}
export interface SmartEnvironment {rs20?:number|null;weeklyBull?:boolean;config?:IchiConfig&SmcSwingConfig;tolerance?:number}
export function smartRule(p:FramePack,i:number,id:SmartId,env:SmartEnvironment={}):RuleSignal{
 const b=p.candles[i],prev=p.candles[i-1],none:RuleSignal={ready:false,buy:false,sell:false,anchor:null,stop:null,reason:SMART_PRESETS.find(x=>x.id===id)!.note};if(!b||!prev)return none;
 if(id in BASE_FAMILIES)return ruleAt(p,i,BASE_FAMILIES[id as keyof typeof BASE_FAMILIES],env.config??{tenkanPeriod:9,kijunPeriod:17,spanBPeriod:26,displacement:26,smcSwingPct:p.smcSwingPct},env.tolerance??2);
 if(id==='QUIET_RANGE'||id==='QUIET_FIB')return quietMembership(p,i,id);
 if(id==='VSA_TEST')return supplyTest(p,i);
 if(isVsaSequence(id))return vsaReadAt(p,i,id);
 if(id===VSA_BEAR_RISK_ID){
  const read=vsaBearRisk(p,i);
  return {ready:read.ready,buy:read.warning,sell:false,anchor:read.rangeLow,stop:null,reason:read.reason};
 }
 if(isIndicatorAlpha(id))return indicatorAlpha(p,i,id,id==='BB_FLOW_BREAK'&&i>=144&&[1,2,3,4,5].some(age=>squeezeAt(p,i-age)));
 if(id==='RISING_BASE')return risingBaseMembership(p,i);
 if(id==='WYCKOFF_DRYUP')return dryupMembership(p.candles,i);
 const ma=(n:9|20|50|200,j=i)=>p.ma[n][j],near=(v:number|null|undefined)=>v!=null&&b.low>=v*.98&&b.low<=v*1.02&&b.close>=v&&b.close<=v*1.02;
 const green=b.close>b.open&&b.close>=prev.close,twoBelow=(arr:Array<number|null>)=>arr[i]!=null&&arr[i-1]!=null&&b.close<arr[i]!&&prev.close<arr[i-1]!;
 let detail='',divStop:number|null=null,oscillator:string|undefined;
 let ready=false,buy=false,sell=false,anchor:number|null=null;
 if(id==='MA_FAST'){ready=i>=22;anchor=[ma(9),ma(20)].filter(near).sort((a,b)=>Math.abs(b!-p.candles[i].close)-Math.abs(a!-p.candles[i].close)).at(-1)??null;buy=ma(9)!=null&&ma(20)!=null&&ma(9)!>=ma(20)!&&ma(20)!>ma(20,i-3)!&&anchor!=null&&green;sell=twoBelow(p.ma[9]);}
 if(id==='MA_SLOW'){ready=i>=204;anchor=near(ma(50))?ma(50):near(ma(200))?ma(200):null;buy=ready&&ma(50)!>ma(200)!&&ma(50)!>=ma(50,i-5)!&&ma(200)!>=ma(200,i-5)!&&anchor!=null&&green;sell=twoBelow(p.ma[50]);}
 const band=(j:number)=>bandAt(p,j),squeeze=(j:number)=>squeezeAt(p,j);
 if(id==='BB_WATCH'||id==='BB_BREAK'){ready=i>=144;const now=band(i),old=band(i-1);anchor=now?.mid??null;buy=id==='BB_WATCH'?squeeze(i):ready&&Array.from({length:5},(_,k)=>squeeze(i-1-k)).some(Boolean)&&now!=null&&old!=null&&b.close>now.upper&&now.width>old.width&&green;sell=twoBelow(p.ma[20]);}
 if(id==='ICHI_PULLBACK'){const tk=p.tenkan[i],kj=p.kijun[i];ready=p.cloudBot[i]!=null&&tk!=null&&kj!=null&&i>=5;anchor=tk;buy=ready&&b.close>p.cloudBot[i]!&&Array.from({length:5},(_,k)=>i-1-k).some(j=>p.kijun[j]!=null&&p.candles[j].close<p.kijun[j]!)&&p.tenkan[i-1]!=null&&prev.close<=p.tenkan[i-1]!&&b.close>tk!&&green;sell=twoBelow(p.kijun);}
 const flow=p.features.cmf20[i],loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):.5;
 if(id==='ICHI_RIDE'){const tk=p.tenkan[i],kj=p.kijun[i];ready=i>=5&&tk!=null&&kj!=null&&p.cloudBot[i]!=null;const hits=Array.from({length:5},(_,k)=>i-k).filter(j=>[p.tenkan[j],p.kijun[j]].some(v=>v!=null&&p.candles[j].close>=v*.995&&p.candles[j].close<=v*1.03)).length;anchor=tk;buy=ready&&tk!>=kj!&&tk!>=p.tenkan[i-3]!&&kj!>=p.kijun[i-3]!&&b.close>=tk!&&b.close<=tk!*1.05&&b.close>p.cloudBot[i]!&&hits>=4;sell=twoBelow(p.kijun);detail=`Bám đường ${hits}/5 nến; cách Tenkan ${tk!=null?((b.close/tk-1)*100).toFixed(1):'N/A'}%${tk!=null&&b.close>tk*1.03?' · đã giãn, tránh đuổi':''}; Tenkan ${tk?.toFixed(0)??'N/A'}, Kijun ${kj?.toFixed(0)??'N/A'}. Chờ retest giữ hoặc vượt đỉnh5 nến; không mua đuổi.`;}
 if(id==='DIV_WATCH'||id==='DIV_RECLAIM'){ready=i>=40;const bulls=activeDivergences(p.candles,p.divergences,i).filter(d=>d.kind==='bull_reg'&&d.bPrice<d.aPrice).sort((a,b)=>b.confirmedAt-a.confirmedAt);const div=bulls[0];oscillator=div?.indicator;anchor=div?.aPrice??null;divStop=div?div.bPrice*.98:null;const down=ma(20)!=null&&ma(20,i-5)!=null&&ma(20)!<ma(20,i-5)!;buy=!!div&&(id==='DIV_WATCH'?down:b.close>=div.aPrice&&green&&b.close>prev.high&&flow!=null&&flow>=0);sell=!!div&&b.close<div.bPrice*.98;detail=div?`${div.indicator} dương thường xác nhận ${i-div.confirmedAt} nến trước; đáy ${div.aPrice.toFixed(0)}→${div.bPrice.toFixed(0)}. ${id==='DIV_WATCH'?'Chờ lấy lại đáy trước và nến vượt đỉnh phản ứng.':'Đã lấy lại đáy trước, vượt đỉnh phiên trước; vẫn kiểm tra cản/R:R.'} Mất đáy mới−2% thì hủy.`:'Chưa có PK dương thường còn hiệu lực; không dùng pivot chưa xác nhận.';}
 if(id==='LEADER_REST'&&i<60)return none;
 if(id==='LEADER_REST'){ready=i>=60&&ma(50,i-5)!=null&&flow!=null;const recent=p.candles.slice(i-5,i+1),band6=Math.max(...recent.map(x=>x.close))/Math.min(...recent.map(x=>x.close))-1,vol5=p.candles.slice(i-4,i+1).reduce((a,x)=>a+x.volume,0)/5,vol20=p.features.volMa20[i];anchor=ma(20);buy=ready&&b.close>ma(50)!&&ma(50)!>ma(50,i-5)!&&b.close/p.candles[i-60].close-1>=.1&&band6<=.06&&recent.every(x=>x.close>=ma(20)!*.98)&&vol20!=null&&vol20>0&&vol5<=vol20*.85&&flow!>=0;sell=twoBelow(p.ma[20]);detail=`Biên đóng6 nến ${(band6*100).toFixed(1)}%; CMF ${flow?.toFixed(2)??'N/A'}. Chờ vượt đỉnh6 nến ${Math.max(...recent.map(x=>x.high)).toFixed(0)} kèm volume; chưa xác nhận leader so VNINDEX.`;}
 if(id==='BB_BASE'&&i<144)return none;
 if(id==='BB_BASE'){ready=i>=144&&flow!=null;anchor=ma(9);const hits=Array.from({length:6},(_,k)=>i-k).filter(j=>ma(9,j)!=null&&Math.abs(p.candles[j].close/ma(9,j)!-1)<=.02).length;buy=ready&&squeeze(i)&&hits>=5&&b.close>=ma(20)!&&flow!>0;sell=twoBelow(p.ma[9]);detail=`Bám MA9 ${hits}/6 nến; CMF ${flow?.toFixed(2)??'N/A'}. Chờ vượt đỉnh6 nến và giữ vùng sau retest.`;}
 if(id==='MA_FLOW'){ready=i>=55&&flow!=null;anchor=([ma(9),ma(20),ma(200)].filter(near) as number[]).sort((a,z)=>Math.abs(a-b.close)-Math.abs(z-b.close))[0]??null;buy=ready&&ma(50)!>ma(50,i-5)!&&anchor!=null&&green&&loc>=.55&&flow!>0;sell=twoBelow(p.ma[20]);detail=`Test MA ${anchor?.toFixed(0)??'N/A'}, CMF ${flow?.toFixed(2)??'N/A'}. Giữ vùng hỗ trợ; mất SL gốc thì vô hiệu, không bình quân xuống.`;}
 const maxHigh=(end:number,n:number)=>end>=n-1?Math.max(...p.candles.slice(end-n+1,end+1).map(x=>x.high)):null;
 const avgV=(at:number)=>at>=20?p.candles.slice(at-20,at).reduce((s,x)=>s+x.volume,0)/20:0;
 const rv=avgV(i)>0?b.volume/avgV(i):null,rsi=p.features.rsi14[i],trend=i>=55&&ma(20)!=null&&ma(50)!=null&&ma(20)!>ma(50)!&&ma(50,i-5)!=null&&ma(50)!>=ma(50,i-5)!;
 if(id==='DONCHIAN_RS'){const high=maxHigh(i-1,20),low10=i>=10?Math.min(...p.candles.slice(i-10,i).map(x=>x.low)):null;ready=i>=55&&env.rs20!=null&&rv!=null;anchor=high;buy=ready&&trend&&high!=null&&b.close>high&&prev.close<=high&&green&&loc>=.65&&rv!>=1.3&&env.rs20!>0;sell=twoBelow(p.ma[20])||(low10!=null&&b.close<low10);detail=`RS20 ${env.rs20?.toFixed(2)??'N/A'}%; RVOL trước20 ${rv?.toFixed(2)??'N/A'}; đỉnh20 trước ${high?.toFixed(0)??'N/A'}.` ;}
 if(id==='RSI_PULLBACK'){ready=i>=55&&rsi!=null&&flow!=null;anchor=ma(20);const reset=i>=5&&p.features.rsi14.slice(i-5,i).some(x=>x!=null&&x>=40&&x<=55);buy=ready&&trend&&reset&&p.features.rsi14[i-1]!=null&&p.features.rsi14[i-1]!<=50&&rsi!>50&&rsi!<=65&&near(anchor)&&green&&loc>=.55&&flow!>=0;sell=twoBelow(p.ma[20])||(rsi!=null&&rsi<40);}
 if(id==='MACD_TREND'){const m=p.features.macd[i],sig=p.features.macdSignal[i],mp=p.features.macd[i-1],sp=p.features.macdSignal[i-1];ready=i>=55&&m!=null&&sig!=null&&mp!=null&&sp!=null&&rsi!=null&&flow!=null;anchor=ma(20);buy=ready&&b.close>ma(50)!&&ma(50)!>=ma(50,i-5)!&&mp!<=sp!&&m!>sig!&&p.features.macdHist.slice(i-5,i).some(v=>v!=null&&v<0)&&rsi!>=50&&rsi!<=70&&flow!>=0;sell=twoBelow(p.ma[20])||(m!=null&&sig!=null&&mp!=null&&sp!=null&&mp>=sp&&m<sig);}
 if(id==='NR7_BREAK'){ready=i>=55&&rsi!=null&&rv!=null;anchor=prev.high;const ranges=p.candles.slice(i-7,i).map(x=>x.high-x.low),nr=i>=7&&prev.high>prev.low&&prev.high-prev.low<=Math.min(...ranges);buy=ready&&trend&&nr&&b.close>prev.high&&green&&rv!>=1.2&&rsi!>=50&&rsi!<=70;sell=twoBelow(p.ma[20]);}
 if(id==='SQUEEZE_RS'){const base=smartRule(p,i,'BB_BREAK');ready=base.ready&&env.rs20!=null&&rv!=null&&rsi!=null;anchor=base.anchor;buy=ready&&base.buy&&env.rs20!>0&&rv!>=1.3&&rsi!>=55&&rsi!<=75&&ma(20)!=null&&ma(50)!=null&&ma(20)!>ma(50)!;sell=base.sell;detail=`BB breakout + RS20 ${env.rs20?.toFixed(2)??'N/A'}%; RVOL ${rv?.toFixed(2)??'N/A'}.`;}
 if(id==='BREAK_RETEST'){ready=i>=55&&rv!=null;anchor=null;for(let k=Math.max(20,i-10);k<=i-2;k++){const high=maxHigh(k-1,20),v=avgV(k),x=p.candles[k];if(high!=null&&v>0&&x.close>high&&x.volume/v>=1.3&&p.candles[k-1].close<=high&&p.candles.slice(k+1,i+1).every(x=>x.close>=high*.98)&&b.low>=high*.98&&b.low<=high*1.02&&b.close>=high&&b.close<=high*1.03&&green&&rv!<.8&&b.volume>0){anchor=high;break;}}buy=ready&&anchor!=null;sell=twoBelow(p.ma[20]);}
 if(id==='W_TREND_D_TEST'){ready=p.frame==='D'&&i>=55&&env.weeklyBull!==undefined&&flow!=null;anchor=ma(20);buy=ready&&env.weeklyBull===true&&trend&&near(anchor)&&green&&loc>=.55&&flow!>=0;sell=twoBelow(p.ma[20]);detail=p.frame==='D'?'Tuần được lấy ở thời điểm đã khả dụng; ngày test MA20.':'Chỉ hỗ trợ tín hiệu D kết hợp xu hướng tuần; W không áp dụng.';}
 if(id==='VCP_TIGHTEN'){ready=i>=204&&flow!=null;const r5=p.candles.slice(i-4,i+1),r10=p.candles.slice(i-14,i-4);const range5=Math.max(...r5.map(x=>x.high))-Math.min(...r5.map(x=>x.low)),range10=r10.length?Math.max(...r10.map(x=>x.high))-Math.min(...r10.map(x=>x.low)):Infinity;const low5=Math.min(...r5.map(x=>x.low)),lowPrev=r10.length?Math.min(...r10.map(x=>x.low)):-Infinity;const vol5=p.candles.slice(i-4,i+1).reduce((a,x)=>a+x.volume,0)/5,vol20=p.features.volMa20[i],up=i>=60&&b.close/p.candles[i-60].close-1>=.25,high10=maxHigh(i-1,10);anchor=high10;buy=ready&&up&&ma(50)!=null&&ma(200)!=null&&ma(50)!>ma(200)!&&range10>0&&range5<range10*.7&&low5>lowPrev&&vol20!=null&&vol20>0&&vol5<=vol20*.85&&flow!>=-.05;sell=twoBelow(p.ma[20]);detail=`Nền co: biên5 ${range10>0?Math.round(range5/range10*100):'N/A'}% biên10 trước · Vol5/20 ${vol20?(vol5/vol20).toFixed(2):'N/A'}×, đáy nâng. Chờ vượt đỉnh10 ${high10?.toFixed(0)??'N/A'} với RVOL≥1.3; chưa hứa breakout.`;}
 if(id==='BOTTOM_REVERSAL'){ready=i>=55&&rsi!=null&&flow!=null;const high120=i>=120?Math.max(...p.candles.slice(i-120,i).map(x=>x.high)):null,deep=high120!=null&&b.close/high120-1<=-.2,below=ma(200)!=null&&b.close<ma(200)!,low10=Math.min(...p.candles.slice(i-10,i+1).map(x=>x.low)),reset=i>=10&&p.features.rsi14.slice(i-10,i).some(x=>x!=null&&x<=40),rsiUp=p.features.rsi14[i-3]!=null&&rsi!>p.features.rsi14[i-3]!,cmfUp=p.features.cmf20[i-5]!=null&&flow!>p.features.cmf20[i-5]!;anchor=low10;buy=ready&&(deep||below)&&reset&&rsiUp&&green&&cmfUp;sell=b.close<low10*.98;detail=`${below?'Dưới MA200':''}${deep?(below?' · ':'')+'giảm '+Math.round((1-b.close/high120!)*100)+'% từ đỉnh120':''}; RSI hồi từ quá bán & đang lên, CMF cải thiện. Lực giảm yếu dần — CHƯA xác nhận đảo chiều; chờ lấy lại kháng cự gần và R:R rõ.`;}
 return {...none,...(oscillator?{oscillator}:{}),reason:detail||none.reason,ready,buy:ready&&buy&&!sell,sell:ready&&sell,anchor,stop:anchor!=null?Math.min(divStop??Infinity,anchor*.98,b.close-(p.features.atr14[i]??b.close*.03)*1.5):null};
}
export type SmartFrame='D'|'W';
export const D_ONLY_SMART=new Set<SmartId>(['VSA_TEST','W_TREND_D_TEST','ACCUM_FVG_OB','VCP_TIGHTEN','BOTTOM_REVERSAL','QUIET_RANGE','QUIET_FIB',VSA_BEAR_RISK_ID,...VSA_SEQUENCE_IDS,...VSA_CONFLUENCE_PRESETS.map(p=>p.id),
 ...TECHNICAL_STATE_D_ONLY,...CANDLE_STATE_D_ONLY,...INDICATOR_ALPHA_PRESETS.map(p=>p.id),...ICHIMOKU_ALPHA_PRESETS.map(p=>p.id)]);
export const supportsSmartFrame=(id:SmartId,frame:SmartFrame)=>frame==='D'||!D_ONLY_SMART.has(id)&&!id.startsWith('DG_');
export const SMART_WATCH=new Set<SmartId>([...VSA_SEQUENCE_IDS,...VSA_CONFLUENCE_PRESETS.map(p=>p.id),'VSA_TEST','QUIET_RANGE','QUIET_FIB','ACCUM_FVG_OB','VCP_TIGHTEN','BOTTOM_REVERSAL','RISING_BASE','WYCKOFF_DRYUP','BB_WATCH','ICHI_RIDE','DIV_WATCH','LEADER_REST','BB_BASE']);
const cache=new WeakMap<Analysis,Partial<Record<SmartFrame,{clock:string;pack:FramePack}>>>();
function readDg(a:Analysis,id:SmartId){
 const tf=id.slice(-1),daily=a.feed.candles,b=daily.at(-1),prev=daily.at(-2),bars=tf==='D'?daily:closedFrameSeries(daily,tf).bars,ichi=computeTf(bars,a.technical.config),old=computeTf(bars.slice(0,-1),a.technical.config),lines=[{name:'DG65',v:ichi.dagger65,prev:old.dagger65},{name:'DG129',v:ichi.dagger129,prev:old.dagger129}];
 const hit=lines.filter(l=>l.v!=null&&l.prev!=null&&l.v>=l.prev*.995&&b&&prev&&b.low>=l.v*.975&&b.low<=l.v*1.025&&b.close>=l.v&&b.close<=l.v*1.025&&b.close>b.open&&b.close>=prev.close&&(b.high===b.low||((b.close-b.low)/(b.high-b.low))>=.55)).sort((x,y)=>Math.abs(x.v!-b!.close)-Math.abs(y.v!-b!.close))[0];
 const ready=lines.some(l=>l.v!=null&&l.prev!=null),date=bars.at(-1)?new Date(bars.at(-1)!.time*1000).toISOString().slice(0,10):'N/A';return {ready,buy:!!hit,sell:false,anchor:hit?.v??null,stop:hit?.v?hit.v*.975:null,asOf:date,stage:'TRIGGER',next:'Test DG đã giữ bằng nến D; chờ engine cấp ticket và R:R, không đuổi xa đường.',reason:`DG ${tf} · ${date}${tf==='D'?'':' · kỳ đã đóng'}: ${hit?hit.name+' '+hit.v!.toFixed(0)+' · giá trong2.5%, đóng phục hồi / lấy lại đường.':'Chưa có test giữ hợp lệ hoặc thiếu lịch sử; không giảm chu kỳ DG.'}`};
}
const dgCache=new WeakMap<Analysis,Map<string,ReturnType<typeof readDg>>>();
export function smartRead(a:Analysis,id:SmartId,frame:SmartFrame='D'){
 if(a.smartSnapshot?.reads[frame][id]&&a.smartSnapshot.basis===smartInputStamp(a.feed.candles))return a.smartSnapshot.reads[frame][id];
 if(SMART_CONTEXT.has(id)||ICHIMOKU_ALPHA_PRESETS.some(p=>p.id===id)||isVsaSequence(id)||isIndicatorAlpha(id))return {
  ready:false,buy:false,sell:false,anchor:null,stop:null,asOf:'N/A',stage:SMART_CONTEXT.has(id)?'CONTEXT':'PREPARE',
  next:'Quét lại để đọc đúng bộ dữ liệu và khung đã chốt.',reason:'Cần kết quả phân tích với phiên bản rule hiện tại.'};
 if(id.startsWith('DG_')){const key=id+new Date(Date.now()+7*3600000).toISOString().slice(0,10)+String(new Date(Date.now()+7*3600000).getUTCHours()>=CLOSE_HOUR_ICT);let saved=dgCache.get(a);if(!saved){saved=new Map();dgCache.set(a,saved);}if(!saved.has(key))saved.set(key,readDg(a,id));return saved.get(key)!;}
 if(id==='ACCUM_FVG_OB'){
  const smc=a.row.smc,price=a.row.price;
  const ready=smc!=null&&smc.bias==='BULL'&&smc.fresh!=='SKIP';
  const inFvg=smc!=null&&smc.fvgLow!=null&&smc.fvgHigh!=null&&price>=smc.fvgLow*.98&&price<=smc.fvgHigh*1.02;
  const inOb=smc!=null&&smc.obLow!=null&&smc.obHigh!=null&&price>=smc.obLow*.98&&price<=smc.obHigh*1.02;
  const quiet=a.rvol!=null&&a.rvol<=0.85;
  const buy=ready&&(inFvg||inOb)&&quiet;
  const anchor=inFvg&&smc?.fvgLow!=null?smc.fvgLow:inOb&&smc?.obLow!=null?smc.obLow:null;
  const zone=inFvg?`FVG tăng ${smc!.fvgLow!.toFixed(0)}–${smc!.fvgHigh!.toFixed(0)}`:inOb?`OB tăng ${smc!.obLow!.toFixed(0)}–${smc!.obHigh!.toFixed(0)}`:'Chưa trong vùng FVG/OB';
  const date=a.feed.candles.at(-1)?new Date(a.feed.candles.at(-1)!.time*1000).toISOString().slice(0,10):'N/A';
  const rvolTxt=a.rvol!=null?a.rvol.toFixed(2):'N/A';
  const detail=ready
   ?`${zone} · bias ${smc!.bias} · RVOL ${rvolTxt}×${buy?' · đang tích lũy yên lặng trong vùng SMC.':!(inFvg||inOb)?' · giá chưa trong vùng FVG/OB tăng.':' · RVOL còn cao, chờ áp lực bán hạ thêm.'}`
   :smc==null?'Chưa có dữ liệu SMC.':smc.bias!=='BULL'?`Bias SMC hiện tại ${smc.bias}, chờ chuyển sang BULL.`:'Lệnh SMC đã bị vô hiệu (fresh=SKIP).';
  return {ready,buy,sell:false,anchor,stop:anchor!=null?anchor*.98:null,asOf:date,stage:'PREPARE',
   next:buy?'Đang tích lũy trong vùng SMC; chờ RVOL≥1.2 và vượt biên trên FVG/OB.':'Chưa đủ điều kiện: cần bias BULL, giá trong FVG/OB tăng và RVOL≤0.85.',
   reason:`D · ${date}: ${detail}`};
 }
 const now=new Date(Date.now()+7*3600000),clock=now.toISOString().slice(0,10)+String(now.getUTCHours()>=CLOSE_HOUR_ICT);let frames=cache.get(a);if(!frames){frames={};cache.set(a,frames);}let entry=frames[frame];
 if(!entry||entry.clock!==clock){const bars=frame==='W'?closedFrameSeries(a.feed.candles,'W').bars:a.feed.candles;entry={clock,pack:prepareFrame(bars,frame,a.technical.config)};frames[frame]=entry;}
 const p=entry.pack,r=smartRule(p,p.candles.length-1,id),date=p.candles.at(-1)?new Date(p.candles.at(-1)!.time*1000).toISOString().slice(0,10):'N/A';
 return {...r,reason:`${frame} · ${date}${frame==='W'?' · tuần đã đóng':''}: ${r.reason}`,asOf:date,stage:SMART_WATCH.has(id)?'PREPARE':'TRIGGER',next:SMART_WATCH.has(id)?'Đang chuẩn bị, chờ nến kích hoạt; chưa mua chỉ vì lọc trúng.':'Có kích hoạt kỹ thuật; chỉ mở mua nếu ticket hiện hành cho phép.'};
}
export type SmartTiming='all'|'new'|'recent';
export function smartMatches(a:Analysis,id:SmartId,frame:SmartFrame='D',timing:SmartTiming='all'){if(a.row.status!=='OK'||a.row.sessionLagDays<0||a.row.sessionLagDays>3||!(a.feed.candles.at(-1)!.volume>0))return false;const r=smartRead(a,id,frame);if(SMART_CONTEXT.has(id))return supportsSmartFrame(id,frame)&&r.buy;if(!SMART_WATCH.has(id)||'trigger' in r&&r.trigger){const t=(r as Partial<SmartReadResult>).timing;if(timing!=='all'&&(!t||!(timing==='new'?t.newSignal:t.episodeAge!=null&&t.episodeAge<3)))return false;}return (r.buy||'trigger' in r&&r.trigger===true)&&(id.startsWith('DG_')||frame==='D'||r.anchor==null||a.row.price>=r.anchor*.98);}

export const smartClock=()=>{const now=new Date(Date.now()+7*3600000);return now.toISOString().slice(0,10)+String(now.getUTCHours()>=CLOSE_HOUR_ICT);};

export function smartInputStamp(c:Candle[]){const b=c.at(-1);return [c.length,c[0]?.time,b?.time,b?.open,b?.high,b?.low,b?.close,b?.volume].join(':');}
