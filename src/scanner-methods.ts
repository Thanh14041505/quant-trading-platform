import {METHOD_NAMES,type Method} from './signal-events/methods';
import {VIEWS} from './views';

export const SCANNER_METHODS = [
  'VSA','WYCKOFF','PRICE_VOLUME','CMF','ICHIMOKU','MA','BB','SMC','CANDLE','DIVERGENCE','LEVEL','RS','RSI','MACD','MFI','PLAN',
] as const satisfies readonly (Method|'PLAN')[];
export type ScannerMethod = typeof SCANNER_METHODS[number] | 'all';
export type ChartView = typeof VIEWS[number];

export const scannerMethodName = (method:ScannerMethod) => method==='all'?'Mọi phương pháp':method==='PLAN'?'Kế hoạch & rủi ro':METHOD_NAMES[method];

const viewMethods:Partial<Record<ChartView['id'],readonly ScannerMethod[]>>={
  turnLow:['SMC','LEVEL'],turnHigh:['SMC','LEVEL'],turnLowToday:['SMC','LEVEL'],turnHighToday:['SMC','LEVEL'],
  smc:['SMC'],smcdiv:['SMC','DIVERGENCE'],rr:['PLAN'],extended:['PLAN'],blocked:['PLAN'],
  ichiD:['ICHIMOKU'],ichiW:['ICHIMOKU'],ichiM:['ICHIMOKU'],dgD:['ICHIMOKU'],dgW:['ICHIMOKU'],dgM:['ICHIMOKU'],
  dgRisk:['PLAN','ICHIMOKU','LEVEL'],maBase:['MA'],maLoss:['PLAN','MA'],bbD:['BB'],bbW:['BB'],bbM:['BB'],
  divEarlyD:['DIVERGENCE'],bullD:['DIVERGENCE'],bullW:['DIVERGENCE'],bullM:['DIVERGENCE'],discount:['SMC'],
};

export const isLegacySupportView = (id:string) => /^(ichi|dg)[DWM]$/.test(id);

export function scannerChartViews(method:ScannerMethod) {
  return VIEWS.filter(view=>{
    const families=viewMethods[view.id];
    return families&&(method==='all'||families.includes(method));
  });
}
