import type {SmartId} from '../smart-filters';
import type {TechnicalEvent} from './types';

export const METHOD_NAMES={
 ICHIMOKU:'Ichimoku / Dao Găm',BB:'Bollinger Bands (BB)',MA:'Đường trung bình (MA)',
 SMC:'SMC / Fibonacci',WYCKOFF:'Wyckoff',VSA:'VSA',DIVERGENCE:'Phân kỳ',
 RSI:'RSI',MACD:'MACD',MFI:'MFI',CMF:'CMF',RS:'Sức mạnh tương đối (RS)',
 PRICE_VOLUME:'Giá và khối lượng',CANDLE:'Mẫu nến',LEVEL:'Hỗ trợ / kháng cự'
} as const;
export type Method=keyof typeof METHOD_NAMES;
export type MethodFilter=Method|'all';

// This index describes setup and confirmation conditions. Exit-only indicators
// and generic execution gates do not add a method to the comparison menu.
const smart:Record<SmartId,readonly Method[]>={
 WYCKOFF_UPTHRUST_SOW:['WYCKOFF','VSA','PRICE_VOLUME','LEVEL'],
 VSA_BREAKOUT_RETEST:['VSA','WYCKOFF','PRICE_VOLUME','LEVEL'],
 VSA_EMA_RSI:['VSA','MA','RSI','PRICE_VOLUME'],
 VSA_CMF_MFI:['VSA','CMF','MFI','PRICE_VOLUME'],
 VSA_KIJUN_RETEST:['VSA','ICHIMOKU','PRICE_VOLUME'],
 VSA_BB_DRY:['VSA','BB','PRICE_VOLUME'],
 ICHI_TRIPLE_SWORD:['ICHIMOKU','LEVEL'],
 ICHI_CHIKOU_CLEAR:['ICHIMOKU','PRICE_VOLUME','LEVEL'],
 VSA_STOP_TEST_SOS:['VSA','WYCKOFF','PRICE_VOLUME','LEVEL'],
 VSA_PULLBACK_NS:['VSA','MA','PRICE_VOLUME','LEVEL'],
 WYCKOFF_SPRING_TEST:['WYCKOFF','VSA','PRICE_VOLUME','LEVEL'],
 ICHI_DOUBLE_KUMO:['ICHIMOKU','PRICE_VOLUME'],
 ICHI_ATTRACTION:['ICHIMOKU','LEVEL','PRICE_VOLUME'],
 VN_MOMENTUM_FLOW:['MA','CMF','MFI','RSI','MACD','PRICE_VOLUME'],
 MA_CROSS_RETEST:['MA','RSI','MACD','PRICE_VOLUME'],
 BB_FLOW_BREAK:['BB','CMF','MFI','RSI','MACD','PRICE_VOLUME'],
 BB_MEAN_RECLAIM:['BB','MA','RSI','MFI','CMF'],
 FLOW_DIVERGENCE_RECLAIM:['CMF','MFI','DIVERGENCE','MA','RSI','MACD','PRICE_VOLUME'],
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
 CANDLE_BULL_CONTINUATION:['CANDLE'],
 CANDLE_BULL_CONTINUATION_M:['CANDLE'],
 CANDLE_BEAR_CONTINUATION:['CANDLE'],
 CANDLE_BEAR_CONTINUATION_M:['CANDLE'],
 CANDLE_BULL_REVERSAL:['CANDLE'],
 CANDLE_BULL_REVERSAL_M:['CANDLE'],
 CANDLE_BEAR_REVERSAL:['CANDLE'],
 CANDLE_BEAR_REVERSAL_M:['CANDLE'],

 BASE_MA:['MA'],BASE_BB:['BB','PRICE_VOLUME'],BASE_ICHIMOKU:['ICHIMOKU','CMF'],
 BASE_RSI:['DIVERGENCE','RSI'],BASE_MACD:['DIVERGENCE','MACD'],BASE_MFI:['DIVERGENCE','MFI'],BASE_CMF:['DIVERGENCE','CMF'],
 BASE_SMC:['SMC'],BASE_WYCKOFF:['WYCKOFF','PRICE_VOLUME'],BASE_CONFLUENCE:['MA','ICHIMOKU','CMF'],
 QUIET_RANGE:['WYCKOFF','MA','PRICE_VOLUME'],QUIET_FIB:['SMC','MA','PRICE_VOLUME'],RISING_BASE:['MA','PRICE_VOLUME'],
 WYCKOFF_DRYUP:['WYCKOFF','PRICE_VOLUME'],VSA_TEST:['VSA','PRICE_VOLUME','LEVEL'],
 DG_D:['ICHIMOKU'],DG_W:['ICHIMOKU'],DG_M:['ICHIMOKU'],ICHI_RIDE:['ICHIMOKU'],ICHI_PULLBACK:['ICHIMOKU'],
 DIV_WATCH:['DIVERGENCE','MA'],DIV_RECLAIM:['DIVERGENCE','CMF'],LEADER_REST:['MA','CMF','PRICE_VOLUME'],
 BB_BASE:['BB','MA','CMF'],MA_FLOW:['MA','CMF'],MA_FAST:['MA'],MA_SLOW:['MA'],BB_WATCH:['BB'],BB_BREAK:['BB'],
 DONCHIAN_RS:['RS','MA','PRICE_VOLUME'],RSI_PULLBACK:['MA','RSI','CMF'],BREAK_RETEST:['PRICE_VOLUME','LEVEL'],
 MACD_TREND:['MA','MACD','RSI','CMF'],NR7_BREAK:['MA','RSI','PRICE_VOLUME'],
 SQUEEZE_RS:['BB','RS','PRICE_VOLUME','RSI','MA'],W_TREND_D_TEST:['MA','CMF'],ACCUM_FVG_OB:['SMC','PRICE_VOLUME'],
 VCP_TIGHTEN:['PRICE_VOLUME','MA'],BOTTOM_REVERSAL:['DIVERGENCE','RSI','CMF','PRICE_VOLUME']
};
const advanced:Record<string,readonly Method[]>={
 MA_BASE:['MA'],MA_LOSS:['MA'],NEAR_RESISTANCE:['LEVEL','ICHIMOKU','MA'],
 SMC_LONG:['SMC'],SMC_DIV:['SMC','DIVERGENCE'],DISCOUNT:['SMC']
};
export function methodsForSmart(id:SmartId):readonly Method[]{return smart[id]??[];}
type EventIdentity=Pick<TechnicalEvent,'origin'|'ruleId'>;
export function eventMethods(e:EventIdentity):readonly Method[]{
 if(e.origin==='SMART')return smart[e.ruleId as SmartId]??[];
 if(/^(ICHI|DG|DG_BREAK)_[DWM]$/.test(e.ruleId))return ['ICHIMOKU'];
 if(/^BB_[DWM]$/.test(e.ruleId))return ['BB'];
 const div=/^DIV_(RSI|MACD|MFI|CMF)_(bull|bear)_(reg|hid)$/.exec(e.ruleId);
 if(div)return ['DIVERGENCE',div[1] as Method];
 return advanced[e.ruleId]??[];
}
export function matchesMethod(e:EventIdentity,method:MethodFilter){
 return method==='all'||eventMethods(e).includes(method);
}
