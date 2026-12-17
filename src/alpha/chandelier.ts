import type {Candle} from '../quant/types';
import {rmaSeries} from '../quant/math';
import {vnDateFromUnix as day} from '../quant/dates';
import {closedDaily} from '../money-flow/pack';
import {tradingCosts,type TransactionCosts} from '../trading-costs';
import {fillPrice,type Exchange} from '../quant/fills';
import {manageConfig} from './manage';

export function breakEvenQuote(cost:number,s:TransactionCosts,board:Exchange){
 const {sellFeeRate,slip}=tradingCosts(s);
 // Giá bán tối thiểu sau thuế phải bù được giá vốn thực trả, kể cả bước giá.
 return fillPrice(fillPrice(cost/(1-sellFeeRate),'BUY',0,board)/(1-slip),'BUY',0,board);
}

export function chandelierStop(bars:Candle[],entryIndex:number,originalStop:number,period:number,multiple:number,
 clock:number,position?:{cost:number;settings:TransactionCosts;board:Exchange}){
 const c=closedDaily(bars.filter(b=>day(b.time)<=day(clock/1000)),clock);
 if(entryIndex<0||entryIndex>=c.length||period<1||multiple<=0)return null;
 const ranges=c.map((b,i)=>Math.max(b.high-b.low,i?Math.abs(b.high-c[i-1].close):0,i?Math.abs(b.low-c[i-1].close):0));
 const atr=rmaSeries(ranges,period);
 const {slip,sellFeeRate}=position?tradingCosts(position.settings):{slip:0,sellFeeRate:0};
 const proceeds=(v:number)=>fillPrice(v,'SELL',slip,position?.board)*(1-sellFeeRate);
 const risk=position?position.cost-proceeds(originalStop):0;
 let stop=originalStop,peak=0,hit:string|null=null;
 for(let i=entryIndex;i<c.length;i++){
  const b=c[i];
  if(i>entryIndex&&b.low<=stop)hit??=day(b.time);
  peak=Math.max(peak,b.high);
  if(atr[i]!=null)stop=Math.max(stop,peak-multiple*atr[i]!);
  if(position&&risk>0&&proceeds(b.close)>=position.cost+manageConfig.breakEvenAfterR*risk)
   stop=Math.max(stop,breakEvenQuote(position.cost,position.settings,position.board));
 }
 return {stop:position?Math.max(originalStop,fillPrice(stop,'SELL',0,position.board)):stop,
  knownOn:day(c.at(-1)!.time),hit};
}
