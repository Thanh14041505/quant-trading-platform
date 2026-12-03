import type {Playbook} from './execution';
import type {SmartId} from './smart-filters';
export const STRATEGY_FAMILIES=['ICHIMOKU','MA','BB','SMC','DIVERGENCE','WYCKOFF','PRICE_VOLUME'] as const;
export type StrategyFamily=typeof STRATEGY_FAMILIES[number];
export interface StrategyProfile {strategyLeads?:string}
export const FAMILY_LABELS:Record<StrategyFamily,string>={ICHIMOKU:'Ichimoku / Dao Găm',MA:'MA',BB:'Bollinger',SMC:'SMC',DIVERGENCE:'Phân kỳ',WYCKOFF:'Wyckoff / nền đáy',PRICE_VOLUME:'Giá–volume / breakout'};
/** Cross-family rules are eligible for either lead, but count ONCE in confluence under
 * the first canonical family, never one synthetic vote per ingredient. */
export const SMART_FAMILIES:Record<SmartId,readonly StrategyFamily[]>={
 WYCKOFF_UPTHRUST_SOW:['WYCKOFF','PRICE_VOLUME'],
 VSA_BREAKOUT_RETEST:['PRICE_VOLUME','WYCKOFF'],
 VSA_EMA_RSI:['PRICE_VOLUME','MA'],
 VSA_CMF_MFI:['PRICE_VOLUME','WYCKOFF'],
 VSA_KIJUN_RETEST:['PRICE_VOLUME','ICHIMOKU'],
 VSA_BB_DRY:['PRICE_VOLUME','BB'],
 ICHI_TRIPLE_SWORD:['ICHIMOKU'],
 ICHI_CHIKOU_CLEAR:['ICHIMOKU','PRICE_VOLUME'],
 VSA_STOP_TEST_SOS:['PRICE_VOLUME','WYCKOFF'],
 VSA_PULLBACK_NS:['PRICE_VOLUME','MA'],
 WYCKOFF_SPRING_TEST:['WYCKOFF','PRICE_VOLUME'],
 ICHI_DOUBLE_KUMO:['ICHIMOKU','PRICE_VOLUME'],
 ICHI_ATTRACTION:['ICHIMOKU','PRICE_VOLUME'],
 VN_MOMENTUM_FLOW:['PRICE_VOLUME','MA'],
 MA_CROSS_RETEST:['MA'],
 BB_FLOW_BREAK:['BB','PRICE_VOLUME'],
 BB_MEAN_RECLAIM:['BB'],
 FLOW_DIVERGENCE_RECLAIM:['DIVERGENCE','MA'],
 KIJUN_NEAR:['ICHIMOKU'],
 DG_ZONE_D:['ICHIMOKU'],
 DG_ZONE_W:['ICHIMOKU'],
 DG_ZONE_M:['ICHIMOKU'],
 TENKAN_RISING_RIDE:['ICHIMOKU'],
 MA9_ABOVE_MA20:['MA'],
 MA_FAST_COIL:['MA'],
 PRICE_ABOVE_MA200:['MA'],
 MA_STACK:['MA'],
 MA1000_TOUCH:['MA'],
 MA2000_TOUCH:['MA'],
 EMA_TREND:['MA'],
 BB_SQUEEZE_LOW:['BB'],
 BB_SQUEEZE_HIGH:['BB'],
 CANDLE_BULL_CONTINUATION:['PRICE_VOLUME'],
 CANDLE_BULL_CONTINUATION_M:['PRICE_VOLUME'],
 CANDLE_BEAR_CONTINUATION:['PRICE_VOLUME'],
 CANDLE_BEAR_CONTINUATION_M:['PRICE_VOLUME'],
 CANDLE_BULL_REVERSAL:['PRICE_VOLUME'],
 CANDLE_BULL_REVERSAL_M:['PRICE_VOLUME'],
 CANDLE_BEAR_REVERSAL:['PRICE_VOLUME'],
 CANDLE_BEAR_REVERSAL_M:['PRICE_VOLUME'],

 VSA_TEST:['PRICE_VOLUME'],QUIET_RANGE:['WYCKOFF'],QUIET_FIB:['SMC'],BASE_MA:['MA'],BASE_BB:['BB'],BASE_ICHIMOKU:['ICHIMOKU'],BASE_RSI:['DIVERGENCE'],BASE_MACD:['DIVERGENCE'],BASE_MFI:['DIVERGENCE'],BASE_CMF:['DIVERGENCE'],BASE_WYCKOFF:['WYCKOFF'],BASE_SMC:['SMC'],BASE_CONFLUENCE:['ICHIMOKU','MA','PRICE_VOLUME'],RISING_BASE:['MA','BB'],WYCKOFF_DRYUP:['WYCKOFF'],DG_D:['ICHIMOKU'],DG_W:['ICHIMOKU'],DG_M:['ICHIMOKU'],ICHI_RIDE:['ICHIMOKU'],DIV_WATCH:['DIVERGENCE'],DIV_RECLAIM:['DIVERGENCE'],LEADER_REST:['MA'],BB_BASE:['BB','MA'],MA_FLOW:['MA'],MA_FAST:['MA'],MA_SLOW:['MA'],BB_WATCH:['BB'],BB_BREAK:['BB'],ICHI_PULLBACK:['ICHIMOKU'],DONCHIAN_RS:['PRICE_VOLUME'],RSI_PULLBACK:['MA'],BREAK_RETEST:['PRICE_VOLUME'],MACD_TREND:['MA'],NR7_BREAK:['PRICE_VOLUME'],SQUEEZE_RS:['BB'],W_TREND_D_TEST:['MA'],ACCUM_FVG_OB:['SMC'],VCP_TIGHTEN:['PRICE_VOLUME','MA'],BOTTOM_REVERSAL:['DIVERGENCE','PRICE_VOLUME'],
};
export function leadFamilies(s?:StrategyProfile):StrategyFamily[]{
 const raw=s?.strategyLeads??'all';if(raw==='all')return [...STRATEGY_FAMILIES];
 const list=raw.split(',');if(!list.length||new Set(list).size!==list.length||list.some(x=>!STRATEGY_FAMILIES.includes(x as StrategyFamily)))throw Error('Chọn ít nhất một họ chiến thuật chủ đạo hợp lệ.');
 return STRATEGY_FAMILIES.filter(f=>list.includes(f));
}
export const allLeading=(s?:StrategyProfile)=>(s?.strategyLeads??'all')==='all'||leadFamilies(s).length===STRATEGY_FAMILIES.length;
export const profileLabel=(s?:StrategyProfile)=>allLeading(s)?'Tất cả chủ đạo':leadFamilies(s).map(f=>FAMILY_LABELS[f]).join(' + ');
export function playbookFamilies(p:Pick<Playbook,'id'|'ruleId'>):readonly StrategyFamily[]{
 if(p.ruleId&&p.ruleId in SMART_FAMILIES)return SMART_FAMILIES[p.ruleId as SmartId];
 if(p.id.startsWith('RULE_TRIGGER:'))return SMART_FAMILIES[p.id.slice(13) as SmartId]??['PRICE_VOLUME'];
 if(p.id==='TREND_CONTINUATION')return ['MA','PRICE_VOLUME'];
 return p.id==='DG_RETEST'||p.id==='ICHI_RETEST'?['ICHIMOKU']:p.id==='MA_RETEST'?['MA']:p.id==='MA_BB'?['BB','MA']:p.id==='REVERSAL'?['SMC','DIVERGENCE']:p.id==='RELIEF'?['DIVERGENCE','PRICE_VOLUME']:p.id==='PULLBACK'?['MA','PRICE_VOLUME']:['PRICE_VOLUME'];
}
export const familyIsLead=(families:readonly StrategyFamily[],s?:StrategyProfile)=>allLeading(s)||families.some(f=>leadFamilies(s).includes(f));
export const playbookIsLead=(p:Pick<Playbook,'id'|'ruleId'>,s?:StrategyProfile)=>allLeading(s)||familyIsLead(playbookFamilies(p),s);
export const referenceOnly=(f:StrategyFamily,s?:StrategyProfile)=>!allLeading(s)&&!leadFamilies(s).includes(f);
