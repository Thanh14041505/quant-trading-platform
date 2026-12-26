import {scoreForward,type ExitExperiment,type ForwardSignal} from './forward';
import type {Feed} from '../model';
import type {Candle} from '../quant/types';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex,vnDateFromUnix as day} from '../quant/dates';

export const EXIT_HOLDS=[3,5,10,20] as const;
export const EXIT_NAMES={fixed:'TP1 cố định',atr:'Dời theo 3 ATR14',ma:'Đóng dưới MA20'} as const;
type ExitRule=keyof typeof EXIT_NAMES;

export function exitDates(bars:readonly Candle[],signal:number,after:number){
 const ma=new Set<string>(),atr=new Set<string>();
 let peak=-Infinity,threshold=-Infinity;
 for(let i=signal+1;i<bars.length&&i<=signal+after;i++){
  const bar=bars[i],date=day(bar.time);
  if(i>=19&&bar.close<bars.slice(i-19,i+1).reduce((sum,c)=>sum+c.close,0)/20)ma.add(date);
  if(bar.close<threshold)atr.add(date);
  peak=Math.max(peak,bar.close);
  if(i>=14){
   const range=bars.slice(i-13,i+1).reduce((sum,b,j)=>{
    const previous=bars[i-14+j].close;
    return sum+Math.max(b.high-b.low,Math.abs(b.high-previous),Math.abs(b.low-previous));
   },0)/14;
   threshold=Math.max(threshold,peak-3*range);
  }
 }
 return {ma,atr};
}

export function compareExitHorizons(records:readonly ForwardSignal[],feeds:Record<string,Feed>,hold:number){
 const sums:Record<ExitRule,number>={fixed:0,atr:0,ma:0};
 const delays:Record<ExitRule,number>={fixed:0,atr:0,ma:0};
 let paired=0,missing=0,noFill=0;
 for(const ticket of records){
  const feed=feeds[ticket.symbol];
  const bars=feed?closedDaily(feed.candles,feed.fetchedAt):[];
  const signal=sessionIndex(bars,ticket.session);
  if(signal<19){missing++;continue;}
  // Phiên vào là T. Mỗi cách dùng cùng thời gian nắm giữ và giá vào của sổ Forward.
  const horizon=hold+1;
  const fixed=scoreForward(ticket,feeds,horizon);
  if(fixed.state==='NO_FILL'){noFill++;continue;}
  if(fixed.state!=='CLOSED'){missing++;continue;}
  const dates=exitDates(bars,signal,horizon);
  const study=(rule:'ma'|'atr')=>{
   const experiment:ExitExperiment={exitAfterClose:dates[rule],disableTakeProfit:true};
   return scoreForward(ticket,feeds,horizon,Infinity,'OPEN',experiment);
  };
  const atr=study('atr'),ma=study('ma');
  if(atr.state!=='CLOSED'||ma.state!=='CLOSED'){missing++;continue;}
  paired++;
  const complete={fixed,atr,ma};
  for(const rule of ['fixed','atr','ma'] as const){
   sums[rule]+=complete[rule].netPct;
   delays[rule]+=Number(complete[rule].deferred);
  }
 }
 return {paired,missing,noFill,rows:(Object.keys(EXIT_NAMES) as ExitRule[]).map(rule=>({
  rule,net:paired?sums[rule]/paired:null,delayed:delays[rule],
  vsFixed:paired?(sums[rule]-sums.fixed)/paired:null,
 }))};
}
