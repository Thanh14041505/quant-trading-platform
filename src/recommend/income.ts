import type {Candle} from '../quant/types';
import type {HoldEvidence,Pick} from './engine';

export interface Income {
  yieldPct:number;
  cash12:number;
  regular:boolean;
  warning:boolean;
  coverage?:string;
}

export function holdStructure(bars:Candle[],broken:boolean){
  const year=bars.slice(-252);
  if(year.length!==252||year.some(b=>!(b.high>=b.close&&b.close>=b.low&&b.low>0)))return;
  const low=Math.min(...year.map(b=>b.low)),high=Math.max(...year.map(b=>b.high));
  if(!(high>low))return;
  const floor=(xs:Candle[])=>Math.min(...xs.map(b=>b.low));
  return {position:100*(year.at(-1)!.close-low)/(high-low),
    holding:!broken&&floor(year.slice(-20))>=floor(year.slice(-40,-20))};
}

export function incomePlan(technical:Pick,e:HoldEvidence,zone:Pick['buyZone']){
  const {income}=e,structure=technical.holdStructure;
  const position=structure?'Vị thế '+structure.position.toFixed(0)+'% biên 252 phiên · '+
    (structure.holding?'giữ đáy 20 phiên':'đáy thấp hơn hoặc gãy nền'):'Thiếu biên 252 phiên';
  const cash=income?'Tiền mặt 12 tháng '+Math.round(income.cash12).toLocaleString('vi-VN')+' đ/CP · '+
    income.yieldPct.toFixed(2)+'% · '+(income.regular?'đều 3 năm':'chưa đều 3 năm'):'Thiếu tỷ suất tiền mặt cùng phiên';
  const eligible=!!(zone&&e.quality&&e.ratio>0&&e.ratio<=1&&technical.price>=zone[0]&&technical.price<=zone[1]&&
    structure?.holding&&structure.position<=60&&income?.regular&&!income.warning&&income.yieldPct>=4&&income.yieldPct<10);
  const caution=income&&(income.yieldPct>=10||income.warning)?'Kiểm tra quyền bất thường hoặc dữ liệu mâu thuẫn.':'';
  return {eligible,detail:[position,cash,income?.coverage,caution].filter(Boolean).join(' · ')};
}
