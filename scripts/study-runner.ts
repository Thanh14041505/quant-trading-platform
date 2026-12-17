import {manageConfig} from '../src/alpha/manage';
import {cache,config} from './study-cache';
import {defaultOptions,eventsAt} from '../src/validation/study';
import {defaults} from '../src/model';
import {sessionIndex,vnDateFromUnix as day} from '../src/quant/dates';
import {fillPrice,lockedSide} from '../src/quant/fills';
import {tradingCosts} from '../src/trading-costs';
import {exitAt,exitContext,exitOscillators,exitPlanDefaults} from '../src/exit-engine';
import {settleTicket,type ForwardSignal} from '../src/signal-events/forward';
import {quantile} from '../src/signal-events/path';
import {writeFileSync} from 'node:fs';
const {feeds,dates,symbols,settings}=cache();
if(!dates.length||!symbols.length)throw Error('Thiếu cache xác minh, giữ nguyên bảng tham số.');
const input={feeds,settings:{...defaults,minValue:settings.minValue/1e6},sectors:{},options:defaultOptions};
const plan=exitPlanDefaults();
function runner(t:ForwardSignal){
 const bars=feeds[t.symbol].candles;
 const signalIndex=sessionIndex(bars,t.session),entryIndex=signalIndex+1;
 const origin=dates.indexOf(t.session);
 if(signalIndex<0||!bars[entryIndex]||day(bars[entryIndex].time)!==dates[origin+1])return;
 const probe=settleTicket(t,[bars[entryIndex]],1);
 if(probe.state==='NO_FILL'||probe.state==='MISSING')return;
 const {slip,buyFeeRate,sellFeeRate}=tradingCosts(t.costs);
 const entry=fillPrice(bars[entryIndex].open,'BUY',slip,t.exchange),cost=entry*(1+buyFeeRate);
 const proceeds=(v:number)=>fillPrice(v,'SELL',slip,t.exchange)*(1-sellFeeRate);
 const ctx=exitContext(bars,defaults),id={frame:'D' as const,smartId:t.playbook.startsWith('RULE_TRIGGER:')?t.playbook.slice(13):undefined};
 const state={entry,signalIndex,entryIndex,stop:t.stop,originalStop:t.stop,oscillators:exitOscillators(ctx,signalIndex,id,plan)};
 let pending=false;
 for(let i=entryIndex;i<bars.length;i++){
  const b=bars[i],age=i-entryIndex;
  if(day(b.time)!==dates[origin+1+age])return;
  const stop=b.low<=state.stop;
  if((pending||stop)&&age>=t.minSellSessions&&!lockedSide(b,bars[i-1].close,t.exchange,'SELL')){
   const sale=proceeds(pending?b.open:Math.min(b.open,state.stop));
   return (sale-cost)/(cost-proceeds(t.stop));
  }
  const read=exitAt(ctx,i,id,plan,state);
  pending||=stop||!!read.reason;state.stop=read.stop;
 }
}
const values:Record<string,number[]>={};
let issued=0;
for(let i=config.minBars-1;i<dates.length-1;i+=settings.stride){
 const event=eventsAt(input,dates.slice(0,i+1),dates[i],undefined,tickets=>{
  for(const t of tickets){
   if(!t.limits||t.limits.kind==='PROBE')continue;
   issued++;
   const result=runner(t);
   if(result!=null)(values[t.limits.kind]??=[]).push(result);
  }
 });
 console.log(dates[i],issued,event.eligible,event.regime);
}
const params=Object.fromEntries(Object.entries(values).map(([kind,x])=>[kind,{n:x.length,p25:quantile(x,manageConfig.percentile)}]));
const report={asOf:dates.at(-1),symbols,settings,plan,issued,params};
writeFileSync('docs/runner-study.json',JSON.stringify(report,null,2)+'\n');
console.log(params);

writeFileSync('src/alpha/manage-params.ts',[
 "import type {PlanKind} from '../entry-pricing';",
 "// Sinh từ study:runner để không đặt R bằng tay. Chỉ dùng sau ngày chốt.",
 "export const asOf='"+report.asOf+"';",
 "export const params:Partial<Record<PlanKind,{n:number;p25:number|null}>>="+JSON.stringify(params,null,2)+";",
 ""
].join('\n'));
