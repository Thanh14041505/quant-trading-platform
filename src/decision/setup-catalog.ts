import {SMART_PRESETS,SMART_CONTEXT,SMART_WATCH,type SmartId} from '../smart-filters';
import {SMART_FAMILIES} from '../strategy-profile';

// Chỉ mục trình bày. Giữ nguyên mã, vai trò và họ do bộ lọc gốc cung cấp.
const groups=new Map<string,string>();
for(const [label,ids] of [
 ['Phá nền / tiếp diễn','BREAKOUT TREND_CONTINUATION CONT-1 DONCHIAN_RS BB_BREAK NR7_BREAK SQUEEZE_RS BB_FLOW_BREAK VN_MOMENTUM_FLOW ICHI_DOUBLE_KUMO ICHI_TRIPLE_SWORD ICHI_CHIKOU_CLEAR'],
 ['Hồi kiểm định','PULLBACK DG_RETEST MA_RETEST MA_BB ICHI_RETEST BREAK_RETEST DG_D DG_W DG_M MA_FLOW MA_FAST MA_SLOW RSI_PULLBACK MACD_TREND W_TREND_D_TEST ICHI_PULLBACK MA_CROSS_RETEST ICHI_ATTRACTION VSA_BREAKOUT_RETEST VSA_KIJUN_RETEST VSA_PULLBACK_NS'],
 ['Đảo chiều','RELIEF REVERSAL DIV_RECLAIM DIV_WATCH FLOW_DIVERGENCE_RECLAIM BOTTOM_REVERSAL BB_MEAN_RECLAIM VSA_STOP_TEST_SOS WYCKOFF_SPRING_TEST'],
 ['Tích lũy / chuẩn bị','QUIET_RANGE QUIET_FIB ACCUM_FVG_OB VCP_TIGHTEN RISING_BASE WYCKOFF_DRYUP BB_WATCH BB_BASE ICHI_RIDE LEADER_REST VSA_TEST VSA_EMA_RSI VSA_CMF_MFI VSA_BB_DRY BASE_MA BASE_BB BASE_ICHIMOKU BASE_RSI BASE_MACD BASE_MFI BASE_CMF BASE_WYCKOFF BASE_SMC BASE_CONFLUENCE']
])for(const id of ids.split(' '))groups.set(id,label);
const presets=new Map<string,SmartId>(SMART_PRESETS.map(p=>[p.id,p.id]));
export function describeSetup(raw:string,source='SCANNER',frame='D',variant=''){
 const id=raw.replace(/^RULE_TRIGGER:/,''),smart=presets.get(id);
 const group=groups.get(id)??null;
 const role=source==='STRUCTURE'?'STRUCTURE':smart&&SMART_CONTEXT.has(smart)?'CONTEXT':
  smart&&SMART_WATCH.has(smart)?'WATCH':group?'SETUP':'UNKNOWN';
 return {id:raw,source,frame,variant,group,role,families:smart?SMART_FAMILIES[smart]:[],version:'DISPLAY-1'};
}
export function uniqueEvents<T extends {symbol:string;id:string;frame:string;variant:string;knownAt:string;source?:string}>(rows:T[]){
 const seen=new Set<string>();
 return rows.filter(r=>{
  const key=JSON.stringify([r.symbol,r.id,r.frame,r.variant,r.knownAt,r.source]);
  if(seen.has(key))return false;
  seen.add(key);return true;
 });
}
