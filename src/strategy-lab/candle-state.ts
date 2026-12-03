import {candlePatternsAt,type CandlePatternGroup} from '../quant/candle-patterns';
import type {Candle} from '../quant/types';
import type {RuleSignal} from '../research';

const states=[
  ['BULL_CONTINUATION','Tiếp diễn tăng'],['BEAR_CONTINUATION','Tiếp diễn giảm'],
  ['BULL_REVERSAL','Đảo chiều tăng'],['BEAR_REVERSAL','Đảo chiều giảm'],
] as const;
export const CANDLE_STATE_PRESETS=states.flatMap(([group,label])=>[
  {id:`CANDLE_${group}` as const,group,month:false,name:`Nến · ${label}`,note:'Mẫu đã xác nhận tại nến chốt của khung D hoặc W được chọn.'},
  {id:`CANDLE_${group}_M` as const,group,month:true,name:`Nến M · ${label}`,note:'Đọc mẫu trên nến tháng đã khả dụng gần nhất. Đặt khung Scanner là D.'},
]);
export type CandleStateId=typeof CANDLE_STATE_PRESETS[number]['id'];
export const CANDLE_STATE_D_ONLY=CANDLE_STATE_PRESETS.filter(x=>x.month).map(x=>x.id);
const byId=new Map<string,{group:CandlePatternGroup;month:boolean}>(CANDLE_STATE_PRESETS.map(p=>[p.id,p]));
export const isCandleState=(id:string):id is CandleStateId=>byId.has(id);
export const isMonthlyCandleState=(id: CandleStateId)=>byId.get(id)?.month===true;

export function candleState(bars:Candle[],i:number,id:CandleStateId):RuleSignal {
  const def=byId.get(id)!;
  const hit=candlePatternsAt(bars,i).find(p=>p.group===def.group);
  return {ready:i>=7,buy:!!hit,sell:false,anchor:null,stop:null,
    reason:hit?`${hit.label} đã xác nhận ở nến cuối của cấu trúc.`:'Chưa có mẫu khớp trên nến đã chốt gần nhất.'};
}
