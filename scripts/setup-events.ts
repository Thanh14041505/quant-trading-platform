import {setupStudyConfig as config} from '../src/validation/setup-config';
import {defaults,prepareAnalysis,type Feed,type Settings} from '../src/model';
import {setupPricingGroups} from '../src/entry-pricing';
import {buildPlaybooks,type DailyTriggers,type Playbook} from '../src/execution';
import {createRuleContext,smartExecutionAt,historicalEligible} from '../src/strategy-lab/rules';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {replayClock} from '../src/replay/engine';
import {scoreForward,type ForwardSignal,type Outcome} from '../src/signal-events/forward';
import {unitRisk} from '../src/signal-events/path';
import type {studyUniverse} from './study-universe';

export const horizon=config.horizon;
export const setupIds=Object.values(setupPricingGroups).flat().filter(id=>id!=='BASE');
export const studySettings:Settings={...defaults,allowCountertrend:config.allowCountertrend,
 strategyLeads:config.strategyLeads};
export type Result={decision:string;outcome?:Outcome;r?:number;rr?:number;exposure?:number};
export type SetupEvent={id:string;symbol:string;date:string;index:number;legacy:Result;trial:Result};
type Data=Pick<ReturnType<typeof studyUniverse>,'feeds'|'dates'|'exchanges'>;

// Chỉ đọc kết quả tương lai sau khi cố định ticket.
function measure(p:Playbook|undefined,symbol:string,date:string,clock:number,close:number,
 feeds:Record<string,Feed>,regime:string,vsa:string):Result{
 const t=p?.ticket,zone=t?.pricing?.zone,decision=p?.decision??'NO_PLAN';
 if(!p||!t||!zone||!t.pricing||!(p.decision==='BUY_NOW'||p.decision==='PROBE'))return {decision};
 const {buyFee,sellFee,sellTax,slippage}=studySettings;
 const ticket:ForwardSignal={symbol,id:p.id+'/'+symbol+'/'+date,session:date,observedAt:clock,knownAt:clock,
  source:'SCANNER',status:decision==='PROBE'?'PROBE':'READY',provider:feeds[symbol].source,score:p.score,
  playbook:p.id,vsa,regime,close,...zone,stop:t.sl,target:t.tp1,limits:t.pricing.rules,atr:t.minMove,shares:t.shares,
  exchange:t.pricing.rules.board,minSellSessions:config.minSellSessions,costs:{buyFee,sellFee,sellTax,slippage}};
 const outcome=scoreForward(ticket,feeds,horizon);
 if(outcome.state!=='CLOSED')return {decision,outcome};
 const risk=unitRisk(ticket,outcome.entry);
 return {decision,outcome,r:outcome.netPct/risk.pct,rr:risk.netR(t.tp1),
  exposure:t.shares*outcome.entry*(1+buyFee/100)/studySettings.capital};
}

export function setupEvents({feeds,dates,exchanges}:Data,symbol:string):SetupEvent[]{
 const f=feeds[symbol],c=f.candles,bm=feeds.VNINDEX,events:SetupEvent[]=[];
 const calendar=new Map(dates.map((d,i)=>[d,i]));
 const s={...studySettings,defaultExchange:exchanges[symbol]};
 const trial={...s,setupPricing:config.pricing};
 // Như Strategy Lab, từng quy tắc chỉ đọc chỉ số đã có tại phiên i.
 const rules=createRuleContext(c,bm.candles,s,undefined,replayClock(dates.at(-1)!));
 for(let i=config.history-1;i<c.length;i++){
  const date=day(c[i].time),index=calendar.get(date)!;
  if(index+horizon>=dates.length||!historicalEligible(c,i,s))continue;
  const ids=setupIds.filter(id=>smartExecutionAt(rules,i,id,'D').buy);
  if(!ids.length)continue;
  const clock=replayClock(date),close=c[i].close;
  const cut=(feed:Feed,end:number):Feed=>({source:feed.source,unit:feed.unit,priceBasis:feed.priceBasis,
   cached:true,frequency:'D1',sessionDate:date,fetchedAt:clock,candles:feed.candles.slice(0,end+1)});
  const stock=cut(f,i),market=cut(bm,index);
  // Xác nhận lại trên chuỗi cắt tại ngày phát tín hiệu trước khi định giá.
  const prefix=createRuleContext(stock.candles,market.candles,s,undefined,clock);
  const D:DailyTriggers={};
  for(const id of ids){
   const hit=smartExecutionAt(prefix,i,id,'D');
   if(hit.buy)D[id]={...hit,trigger:true,knownAt:date,next:''};
  }
  if(!Object.keys(D).length)continue;
  const {ctx,pivots,dataBlockers,technical}=prepareAnalysis(symbol,stock,market,s,false,clock);
  const plans=(settings:Settings)=>buildPlaybooks(ctx,pivots,settings,dataBlockers,technical,{reads:{D}},clock);
  const a=plans(s),b=plans(trial);
  for(const id of ids){
   if(!D[id])continue;
   const score=(plans:Playbook[])=>measure(plans.find(p=>p.id==='RULE_TRIGGER:'+id),symbol,date,clock,close,feeds,ctx.regime,ctx.vsa);
   events.push({id,symbol,date,index,legacy:score(a),trial:score(b)});
  }
 }
 return events;
}
