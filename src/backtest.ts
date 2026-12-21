import {fillPrice,firstTouch,lockedSide,type Exchange} from './quant/fills';
import {tradingCosts} from './trading-costs';
import {closedFrameSeries} from './hold/technical.mjs';
import {EXIT_VERSION,validateExitPlan,exitContext,exitAt,exitOscillators,partialQuantity,exitDescription} from './exit-engine';
import type {ExitPlan,ExitIdentity} from './exit-engine';
import {smcSwingPercent} from './quant/smc-config';
import {rankedComparisons} from './backtest-ranking';
const DEFAULT_EXIT_SETTINGS={tenkanPeriod:9,kijunPeriod:17,spanBPeriod:26,displacement:26};
import {adaptiveExitReads} from './adaptive-exits';
import {addCalendarMonths} from './hold/hold-utils.mjs';
import type {Candle} from './quant/types';
import type {Frame} from './technical';
import type {Settings} from './model';
import {prepareFrame,ruleAt,FAMILIES} from './research';
import type {Family,RuleSignal} from './research';
import {vnDateFromUnix} from './quant/dates';

export interface BacktestConfig {exchange?:Exchange;exitPlan?:ExitPlan;stopPolicy?:'FIXED'|'SIGNAL';exitPolicy?:'LEGACY'|'ADAPTIVE';minHoldBars?:number;extendTrend?:boolean;holdMonths?:number;family:Family;frame:Frame;start:string;end:string;capital:number;riskPct:number;maxPositionPct:number;buyFee:number;sellFee:number;sellTax:number;slippage:number;stopPct:number;takeProfitPct:number;trailingPct:number;maxHold:number;minSellSessions:number;cashSettlementSessions:number;participationPct:number;minTrades:number;splitPct:number}
export function backtestDefaults(s:Settings):BacktestConfig {return {family:'MA',frame:'D',start:'',end:'',capital:s.capital,riskPct:s.risk,maxPositionPct:s.maxPosition,buyFee:s.buyFee,sellFee:s.sellFee,sellTax:s.sellTax,slippage:s.slippage,stopPct:6,takeProfitPct:15,trailingPct:8,maxHold:120,minSellSessions:3,cashSettlementSessions:2,participationPct:5,minTrades:20,splitPct:70};}
/** User-selected Backtest Lab UI defaults; Strategy Lab keeps its exact-rule defaults. */
export function backtestLabDefaults(s:Settings):BacktestConfig{return {...backtestDefaults(s),exitPolicy:'ADAPTIVE',minHoldBars:5,extendTrend:true,riskPct:1,maxPositionPct:20,stopPct:4,takeProfitPct:12,trailingPct:0,maxHold:25,buyFee:.15,sellFee:.15,sellTax:.1,slippage:.1,minSellSessions:3,cashSettlementSessions:2,participationPct:5,minTrades:20,splitPct:70};}
export interface Trade {positionId?:string;exitSignalTime?:number;exitDetail?:string;partial?:boolean;signalTime:number;entryTime:number;exitTime:number;entryIndex:number;exitIndex:number;entry:number;exit:number;shares:number;grossPnl:number;fees:number;netPnl:number;returnPct:number;holdSessions:number;reason:string;stop:number;tp:number|null;maePct:number;mfePct:number}
export interface EquityPoint {time:number;equity:number;drawdown:number;benchmark:number;cash:number;shares:number}
export interface Metrics {trades:number;wins:number;winRate:number|null;wilsonLow:number|null;netReturnPct:number;cagr:number|null;maxDrawdownPct:number;profitFactor:number|null;expectancy:number|null;payoff:number|null;sharpe:number|null;sortino:number|null;exposurePct:number;avgHold:number|null;fees:number;endEquity:number;openPnl:number;benchmarkReturnPct:number;skipped:number;blockedBySettlement:number;worstTradePct:number|null;bestTradePct:number|null}
export interface SignalAudit {reasons?:string[];trigger?:string;signalTime:number;close:number;status:'QUEUED'|'WAIT_NEXT_SESSION'|'POSITION_OPEN'|'FILLED_OPEN'|'FILLED_CLOSED'|'SKIPPED';entryTime?:number;exitTime?:number}
export interface SetupAudit {time:number;close:number;kind:'SETUP'|'INELIGIBLE'|'GATE';reason:string}
export interface BacktestResult {preSignals?:SetupAudit[];exitVersion?:string;exitLegs?:Trade[];signalLog?:SignalAudit[];execution?:Record<string,number>;config:BacktestConfig;equity:EquityPoint[];trades:Trade[];metrics:Metrics;monthly:{month:string;returnPct:number}[];signalCount:number;warmupBars:number;frameBars:number;openPosition:{shares:number;entry:number;since:number;mark:number}|null;warnings:string[];firstTime:number;lastTime:number}
export interface Comparison {family:Family;result:BacktestResult;train:BacktestResult;test:BacktestResult;qualified:boolean;rank:number|null}
export interface BacktestRun {selected:BacktestResult;comparisons:Comparison[];splitDate:string;ruleDefinition:string;source:string;symbol:string;mode:string;runAt:string;indicatorConfig:{smcSwingPct?:number;tenkanPeriod:number;kijunPeriod:number;spanBPeriod:number;displacement:number;dgTolerance:number}}
export function validateBacktest(c:BacktestConfig){
 if(c.exchange!=null&&!['HOSE','HNX','UPCOM'].includes(c.exchange))throw Error('Sàn không hợp lệ.');
 validateExitPlan(c.exitPlan);
 if(c.stopPolicy!=null&&!['FIXED','SIGNAL'].includes(c.stopPolicy))throw Error('Stop policy không hợp lệ.');
 if(c.extendTrend!=null&&typeof c.extendTrend!=='boolean')throw Error('Gia hạn xu hướng cần boolean.');
 if(c.exitPolicy!=null&&!['LEGACY','ADAPTIVE'].includes(c.exitPolicy))throw Error('Chế độ thoát không hợp lệ.');if(c.minHoldBars!=null&&(!Number.isInteger(c.minHoldBars)||c.minHoldBars<0||c.minHoldBars>500))throw Error('Giữ tối thiểu cần0–500 nến khung tín hiệu.');
 if(c.holdMonths!=null&&![3,6,12,24].includes(c.holdMonths))throw Error('Hold horizon phải 3/6/12/24 tháng.');
 if(!FAMILIES.includes(c.family)||!['D','W','M'].includes(c.frame))throw Error('Chiến thuật/khung không hợp lệ.');
 const bounds:Record<string,[number,number]>={capital:[100000,1e14],riskPct:[.01,10],maxPositionPct:[1,100],buyFee:[0,5],sellFee:[0,5],sellTax:[0,5],slippage:[0,5],stopPct:[.1,80],takeProfitPct:[0,500],trailingPct:[0,80],maxHold:[1,3000],minSellSessions:[0,20],cashSettlementSessions:[0,20],participationPct:[.01,100],minTrades:[1,1000],splitPct:[50,90]};
 for(const [key,[lo,hi]] of Object.entries(bounds)){const v=c[key as keyof BacktestConfig];if(typeof v!=='number'||!Number.isFinite(v)||v<lo||v>hi)throw Error(`${key}: cần giá trị ${lo}–${hi}`);}
 for(const key of ['maxHold','minSellSessions','cashSettlementSessions','minTrades'] as const)if(!Number.isInteger(c[key]))throw Error(`${key} phải là số nguyên.`);
 for(const v of [c.start,c.end])if(v&&!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error('Ngày không hợp lệ.');for(const v of [c.start,c.end])if(v&&(!Number.isFinite(Date.parse(v+'T12:00:00Z'))||new Date(v+'T12:00:00Z').toISOString().slice(0,10)!==v))throw Error('Ngày không tồn tại.');if(c.start&&c.end&&c.start>=c.end)throw Error('Ngày kết thúc phải sau ngày bắt đầu.');
}
export function frameGroups(daily:Candle[],frame:Frame):{bars:Candle[];ends:number[]} {
 if(frame==='D')return {bars:daily,ends:daily.map((_,i)=>i)};
 const g=closedFrameSeries(daily,frame);return {bars:g.bars,ends:g.available};
}
const mean=(a:number[])=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const deviation=(a:number[])=>{const m=mean(a);return a.length>1?Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1)):0;};
export function wilsonLower(wins:number,n:number):number|null {if(!n)return null;const z=1.96,p=wins/n;return (p+z*z/(2*n)-z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n)))/(1+z*z/n)*100;}
export function summarize(trades:Trade[],equity:EquityPoint[],capital:number,skipped:number,blocked:number,openPnl:number):Metrics {
 const winners=trades.filter(t=>t.netPnl>0),losers=trades.filter(t=>t.netPnl<0),gains=winners.reduce((s,t)=>s+t.netPnl,0),loss=-losers.reduce((s,t)=>s+t.netPnl,0);
 const end=equity.at(-1)?.equity ?? capital,days=equity.length>1?(equity.at(-1)!.time-equity[0].time)/86400:0;
 const returns=equity.slice(1).map((p,i)=>p.equity/equity[i].equity-1),sd=deviation(returns),down=Math.sqrt(mean(returns.map(x=>Math.min(0,x)**2))),avg=mean(returns);
 return {trades:trades.length,wins:winners.length,winRate:trades.length?winners.length/trades.length*100:null,wilsonLow:wilsonLower(winners.length,trades.length),netReturnPct:(end/capital-1)*100,cagr:days>=365?(Math.pow(end/capital,365.25/days)-1)*100:null,maxDrawdownPct:Math.min(0,...equity.map(p=>p.drawdown)),profitFactor:loss>0?gains/loss:null,expectancy:trades.length?mean(trades.map(t=>t.netPnl)):null,payoff:winners.length&&losers.length?mean(winners.map(t=>t.netPnl))/-mean(losers.map(t=>t.netPnl)):null,sharpe:sd>0?avg/sd*Math.sqrt(252):null,sortino:down>0?avg/down*Math.sqrt(252):null,exposurePct:equity.length?equity.filter(p=>p.shares>0).length/equity.length*100:0,avgHold:trades.length?mean(trades.map(t=>t.holdSessions)):null,fees:trades.reduce((s,t)=>s+t.fees,0),endEquity:end,openPnl,benchmarkReturnPct:equity.length?(equity.at(-1)!.benchmark/capital-1)*100:0,skipped,blockedBySettlement:blocked,worstTradePct:trades.length?Math.min(...trades.map(t=>t.returnPct)):null,bestTradePct:trades.length?Math.max(...trades.map(t=>t.returnPct)):null};
}
/** Daily execution simulator. Higher-frame signals map to their availability close, fill next daily open. */
export function simulate(daily:Candle[],signals:Map<number,RuleSignal>,cfg:BacktestConfig,frameBars=0,indicatorSettings:Settings=DEFAULT_EXIT_SETTINGS as Settings,identity?:ExitIdentity,audit={full:false,clock:undefined as number|undefined}):BacktestResult {
 validateBacktest(cfg);
 const plan=cfg.exitPlan,managed=!!plan,exitId=identity??{family:cfg.family,frame:cfg.frame},exitCtx=plan?exitContext(daily,indicatorSettings,audit.clock):null,legs:Trade[]=[];let pendingDetail='',pendingTime:number|undefined;
 const adaptive=!managed&&cfg.exitPolicy==='ADAPTIVE',reads=adaptive?adaptiveExitReads(daily,cfg.frame,indicatorSettings):null;
 const valid=daily.every((c,i)=>[c.open,c.high,c.low,c.close,c.volume,c.time].every(Number.isFinite)&&c.low>0&&c.high>=Math.max(c.open,c.close)&&c.low<=Math.min(c.open,c.close)&&c.volume>=0&&(i===0||c.time>daily[i-1].time));
 if(!valid)throw Error('OHLCV phải hợp lệ, tăng dần và không trùng ngày.');
 const indices=daily.map((b,i)=>({date:vnDateFromUnix(b.time),i})).filter(x=>(!cfg.start||x.date>=cfg.start)&&(!cfg.end||x.date<=cfg.end)).map(x=>x.i);
 if(indices.length<2)throw Error('Khoảng thời gian cần ít nhất 2 phiên giá.');
 const begin=indices[0],finish=indices.at(-1)!;let cash=cfg.capital,peak=cfg.capital,skipped=0,blocked=0,signalCount=0;
 const signalLog:SignalAudit[]=[];const execution:Record<string,number>={};const observe=(key:string)=>{execution[key]=(execution[key]??0)+1;};
 let pendingReason='STRATEGY_EXIT';
 const age=(i:number,entry:number)=>cfg.frame==='D'?i-entry:reads?reads[i].frameIndex-reads[entry].frameIndex:i-entry;
 const minHold=cfg.minHoldBars??(cfg.frame==='D'?15:cfg.frame==='W'?10:3);
 let pendingBuy:{at:number;signalTime:number;stop:number|null;oscillator?:string}|null=null,pendingExit=false;
 let position:{stopDetail:string;stopTriggeredTime?:number;originalStop:number;originalShares:number;signalIndex:number;oscillators:string[];partialDone:boolean;legs:Trade[];entry:number;shares:number;index:number;time:number;signalTime:number;cost:number;buyFee:number;stop:number;tp:number|null;peak:number;mae:number;mfe:number;blockedExit:boolean}|null=null;
 const settlements:{at:number;cash:number}[]=[],trades:Trade[]=[],equity:EquityPoint[]=[];
 const {slip,buyFeeRate,sellFeeRate}=tradingCosts(cfg);
 let benchShares=0,benchCash=cfg.capital;const first=daily[begin];const benchEntry=fillPrice(first.open,"BUY",slip,cfg.exchange);benchShares=Math.floor(cfg.capital/(benchEntry*(1+buyFeeRate))/100)*100;benchCash-=benchShares*benchEntry*(1+buyFeeRate);
 const exit=(i:number,raw:number,reason:string,quantity?:number)=>{const p=position!,qty=quantity??p.shares,portion=qty/p.shares,fill=fillPrice(raw,"SELL",slip,cfg.exchange),value=fill*qty,fee=value*sellFeeRate,proceeds=value-fee,cost=p.cost*portion,allocatedBuyFee=p.buyFee*portion,pnl=proceeds-cost;
  const trade:Trade={signalTime:p.signalTime,entryTime:p.time,exitTime:daily[i].time,entryIndex:p.index,exitIndex:i,entry:p.entry,exit:fill,shares:qty,grossPnl:(fill-p.entry)*qty,fees:allocatedBuyFee+fee,netPnl:pnl,returnPct:pnl/cost*100,holdSessions:i-p.index,reason,stop:p.stop,tp:p.tp,maePct:Math.min(p.mae,(fill/p.entry-1)*100),mfePct:Math.max(p.mfe,(fill/p.entry-1)*100),...(managed?{positionId:String(p.time),exitSignalTime:pendingTime??(/STOP/.test(reason)?p.stopTriggeredTime??daily[i].time:undefined),exitDetail:pendingDetail||(/STOP/.test(reason)?p.stopDetail:reason),partial:qty<p.shares}:{})};
  if(!managed)trades.push(trade);else {legs.push(trade);p.legs.push(trade);}
  if(cfg.cashSettlementSessions===0)cash+=proceeds;else settlements.push({at:i+cfg.cashSettlementSessions,cash:proceeds});
  p.shares-=qty;p.cost-=cost;p.buyFee-=allocatedBuyFee;
  if(!p.shares){if(managed){const a=p.legs,totalCost=a.reduce((n,t)=>n+t.entry*t.shares+(t.fees-(t.exit*t.shares*sellFeeRate)),0),net=a.reduce((n,t)=>n+t.netPnl,0);trades.push({...trade,shares:p.originalShares,exit:a.reduce((n,t)=>n+t.exit*t.shares,0)/p.originalShares,grossPnl:a.reduce((n,t)=>n+t.grossPnl,0),fees:a.reduce((n,t)=>n+t.fees,0),netPnl:net,returnPct:net/totalCost*100,partial:false,exitDetail:(a.length>1?`${a.length} lần bán; giá thoát là bình quân CP. `:'')+(trade.exitDetail??'')});}position=null;pendingExit=false;pendingDetail='';pendingTime=undefined;}
 };

 for(let i=begin;i<=finish;i++){
  const b=daily[i];for(let j=settlements.length-1;j>=0;j--)if(settlements[j].at<=i){cash+=settlements[j].cash;settlements.splice(j,1);}
  const previous=daily[i-1]?.close??0;
  const sellLocked=lockedSide(b,previous,cfg.exchange,'SELL');
  if(position&&sellLocked)observe(b.volume>0?'LOCKED_FLOOR':'NO_SELL_VOLUME');
  if(position){const canSell=i-position.index>=cfg.minSellSessions&&!sellLocked;
   if((pendingExit||position.blockedExit||(((!managed||plan!.timeExit==='CAP')&&(cfg.holdMonths!=null?b.time>=addCalendarMonths(position.time,cfg.holdMonths):i-position.index>=cfg.maxHold))&&(!adaptive||age(i,position.index)>=minHold)&&!(adaptive&&cfg.extendTrend&&reads![Math.max(begin,i-1)].continueHold)))&&canSell)exit(i,b.open,position.blockedExit?'DEFERRED_STOP_OR_EXIT':pendingExit?pendingReason:'MAX_HOLD');
  }
  if(pendingBuy&&pendingBuy.at===i&&!position){
   const fill=fillPrice(b.open,'BUY',slip,cfg.exchange);
   const buyLocked=lockedSide(b,previous,cfg.exchange,'BUY');
   const stop=cfg.stopPolicy==='SIGNAL'&&pendingBuy.stop!=null?pendingBuy.stop:fill*(1-cfg.stopPct/100);
   // Fixed user-selected stop for apples-to-apples strategy comparison; not future pivots.
   const riskBudget=(cash+settlements.reduce((s,x)=>s+x.cash,0))*cfg.riskPct/100;
   const perShare=fill*(1+buyFeeRate)-fillPrice(stop,'SELL',slip,cfg.exchange)*(1-sellFeeRate);
   const shares=Math.floor(Math.min(cash/(fill*(1+buyFeeRate)),cfg.capital*cfg.maxPositionPct/100/(fill*(1+buyFeeRate)),riskBudget/perShare,(daily[i-1]?.volume ?? 0)*cfg.participationPct/100)/100)*100;
   if(shares>=100&&!buyLocked&&stop>0&&stop<fill){observe('BUY_FILLED');const fee=fill*shares*buyFeeRate,cost=fill*shares+fee;cash-=cost;position={stopDetail:`SL gốc ${stop.toFixed(0)}; không bảo đảm giá khớp khi gap/không bán được.`,originalStop:stop,originalShares:shares,signalIndex:i-1,oscillators:pendingBuy.oscillator?[pendingBuy.oscillator]:plan?exitOscillators(exitCtx!,i-1,exitId,plan):[],partialDone:false,legs:[],entry:fill,shares,index:i,time:b.time,signalTime:pendingBuy.signalTime,cost,buyFee:fee,stop,tp:!managed&&cfg.takeProfitPct>0?fill*(1+cfg.takeProfitPct/100):null,peak:fill,mae:0,mfe:0,blockedExit:false};}else {skipped++;
    const reasons:string[]=[];
    const reject=(key:string)=>{observe(key);reasons.push(key);};
    if(buyLocked)reject(b.volume<=0?'NO_TRADE_VOLUME':'LOCKED_CEILING');
    if(!(stop>0&&stop<fill))reject('GAP_OR_STOP_INVALID');
    if(cash/(fill*(1+buyFeeRate))<100){reject('CASH_LT_LOT');if(settlements.length)reject('CASH_UNSETTLED');}
    if(cfg.capital*cfg.maxPositionPct/100/(fill*(1+buyFeeRate))<100)reject('POSITION_LT_LOT');
    if(perShare>0&&riskBudget/perShare<100)reject('RISK_LT_LOT');
    if((daily[i-1]?.volume??0)*cfg.participationPct/100<100)reject('LIQUIDITY_LT_LOT');
    const queued=signalLog.at(-1);
    if(queued?.signalTime===pendingBuy.signalTime)queued.reasons=reasons;
   }
   pendingBuy=null;
  }
  if(position){
   const p=position,canSell=i-p.index>=cfg.minSellSessions&&!sellLocked;
   // Prior stop/target are checked before updating today's trailing stop. Ambiguous same-day stop+TP => stop first.
   const hit=firstTouch(b,p.stop,adaptive&&age(i,p.index)<minHold?null:p.tp);
   if(hit){
    if(hit.barrier==='SL'&&managed)position.stopTriggeredTime??=b.time;
    if(!canSell){
     if(i-p.index<cfg.minSellSessions&&!p.blockedExit)blocked++;
     p.blockedExit=true;
    }else if(hit.barrier==='SL')exit(i,hit.price,b.open<=p.stop?'GAP_STOP':'STOP_FIRST');
    else exit(i,hit.price,b.open>=hit.price?'GAP_TP_CONSERVATIVE':'TAKE_PROFIT');
   }
   if(position){position.mae=Math.min(position.mae,(b.low/position.entry-1)*100);position.mfe=Math.max(position.mfe,(b.high/position.entry-1)*100);position.peak=Math.max(position.peak,b.high);if(!managed&&cfg.trailingPct>0&&(!adaptive||age(i,position.index)>=minHold))position.stop=Math.max(position.stop,position.peak*(1-cfg.trailingPct/100));}
  }
  const signal=signals.get(i);
  if(signal?.ready&&signal.buy){signalLog.push({trigger:audit.full?signal.reason:undefined,signalTime:b.time,close:b.close,status:position?'POSITION_OPEN':i===finish?'WAIT_NEXT_SESSION':'QUEUED'});if(position)observe('BUY_WHILE_HELD');else if(i===finish)observe('NO_NEXT_OPEN');}
  if(signal?.ready){if(!managed&&signal.sell&&position&&(!adaptive||age(i,position.index)>=minHold)&&!(adaptive&&cfg.extendTrend&&reads![i].continueHold&&!reads![i].reason)){if(i-position.index<cfg.minSellSessions){if(!position.blockedExit)blocked++;position.blockedExit=true;}pendingExit=true;pendingReason='STRATEGY_EXIT';}else if(signal.buy&&!position&&!pendingBuy&&i<finish){pendingBuy={at:i+1,signalTime:b.time,stop:signal.stop,oscillator:signal.oscillator};signalCount++;observe('BUY_QUEUED');}}
  if(adaptive&&position&&age(i,position.index)>=minHold){const read=reads![i],hit=read.levels.filter(l=>l.value>position!.entry*1.005&&(daily[i-1]?.close??b.close)<l.value*.995&&b.high>=l.value*.995&&b.close<=l.value*1.005).sort((a,b)=>a.value-b.value)[0];const reason=read.reason??(hit?'ADAPTIVE_RESISTANCE '+hit.label:null);if(reason){pendingExit=true;pendingReason=reason;}}
  if(plan&&position){
   const p=position,canSell=i-p.index>=cfg.minSellSessions&&!sellLocked,target=p.entry+plan.partialR*(p.entry-p.originalStop),qty=partialQuantity(p.originalShares,p.shares,plan);
   if(!p.partialDone&&plan.partialPct>0&&qty&&b.high>=target){if(canSell){pendingDetail=`Chốt ${plan.partialPct}% vị thế gốc tại ${plan.partialR}R, R=entry−SL gốc; phần còn lại giữ theo ${plan.mode}.`;pendingTime=undefined;exit(i,target,'EXIT_PARTIAL_R',qty);p.partialDone=true;pendingDetail='';}else observe('PARTIAL_BLOCKED_SETTLEMENT');}
   if(position){const read=exitAt(exitCtx!,i,exitId,plan,{entry:p.entry,entryIndex:p.index,signalIndex:p.signalIndex,originalStop:p.originalStop,stop:p.stop,oscillators:p.oscillators},!!signal?.ready&&signal.sell);if(read.stop>p.stop)p.stopDetail=`Chandelier ATR(${plan.atrPeriod})×${plan.atrMultiple}, khung ${read.frame}, nâng lên ${read.stop.toFixed(0)} sau close ${read.knownAt}; áp dụng từ phiên sau, không hạ stop. SL gốc ${p.originalStop.toFixed(0)}.`;p.stop=read.stop;if(read.reason&&!pendingExit){pendingExit=true;pendingReason=read.reason;pendingDetail=read.detail;pendingTime=b.time;}}
  }
  const receivable=settlements.reduce((s,x)=>s+x.cash,0),mark=position?position.shares*b.close:0,netEquity=cash+receivable+mark;peak=Math.max(peak,netEquity);
  const benchmark=benchCash+benchShares*b.close;
  equity.push({time:b.time,equity:netEquity,drawdown:(netEquity/peak-1)*100,benchmark,cash,shares:position?.shares ?? 0});
 }
 const monthly:{month:string;returnPct:number}[]=[];let month='',base=cfg.capital,last=cfg.capital;
 for(const p of equity){const m=vnDateFromUnix(p.time).slice(0,7);if(month&&m!==month){monthly.push({month,returnPct:(last/base-1)*100});base=last;}month=m;last=p.equity;}if(month)monthly.push({month,returnPct:(last/base-1)*100});
 const openPnl=position?position.shares*daily[finish].close-position.cost:0;
 const metrics=summarize(trades,equity,cfg.capital,skipped,blocked,openPnl);
 if(position)metrics.fees+=position.buyFee+(managed?position.legs.reduce((n,t)=>n+t.fees,0):0);
 for(const row of signalLog){const trade=trades.find(t=>t.signalTime===row.signalTime);if(trade){row.status='FILLED_CLOSED';row.entryTime=trade.entryTime;row.exitTime=trade.exitTime;}else if(position&&position.signalTime===row.signalTime){row.status='FILLED_OPEN';row.entryTime=position.time;}else if(row.status==='QUEUED')row.status='SKIPPED';}
 return {...(managed?{exitVersion:EXIT_VERSION,exitLegs:legs}:{}),signalLog:audit.full?signalLog:signalLog.slice(-30),execution,config:cfg,equity,trades,metrics,monthly,signalCount,warmupBars:begin,frameBars,openPosition:position?{shares:position.shares,entry:position.entry,since:position.time,mark:daily[finish].close}:null,firstTime:daily[begin].time,lastTime:daily[finish].time,warnings:[cfg.exchange?'Bước giá và biên độ theo '+cfg.exchange:'Thiếu sàn, áp dụng bước giá HOSE và biên ±7%.',
 'Giá tham chiếu suy từ close hôm trước. Phiên sát biên có biên độ ≤ một bước giá có thể bị coi là kẹt. Rổ hiện tại thiếu mã đã hủy niêm yết.',
 ...(plan?[exitDescription(plan),'EXIT-1: stop từ close chỉ có hiệu lực phiên sau; thoát kỹ thuật ở open phiên sau, SL gốc luôn ưu tiên. Chốt một phần cần ít nhất100cp bán và100cp giữ; win rate theo vị thế đã đóng toàn bộ, không theo từng leg.']:[]),...(cfg.minSellSessions<3?['Mô hình cho bán sớm hơn mặc định 3 phiên: chỉ dùng phân tích độ nhạy, không khẳng định cổ phiếu thực tế đã về.']:[]),...(frameBars<50?['Ít nến trên khung chọn; các chỉ báo dài có thể thiếu warm-up.']:[]),...(metrics.trades<cfg.minTrades?[`Chỉ ${metrics.trades} lệnh đóng, mẫu nhỏ so với mốc ${cfg.minTrades}; vẫn xếp hạng, không coi là xác suất chắc chắn.`]:[]),'Dữ liệu giá điều chỉnh có thể thay đổi do corporate actions; chưa mô hình cổ tức tiền, thuế riêng từng tài khoản, độ sâu sổ lệnh hoặc intraday T+2.','Không ép đóng vị thế cuối kỳ; đường vốn đánh dấu theo close, thống kê win rate chỉ dùng lệnh đã đóng. Benchmark buy-and-hold cùng lô/phí mua, chưa thanh lý cuối kỳ.']};
}
export function backtest(daily:Candle[],cfg:BacktestConfig,s:Settings):BacktestResult {
 const groups=frameGroups(daily,cfg.frame),pack=prepareFrame(groups.bars,cfg.frame,s),signals=new Map<number,RuleSignal>();
 for(let i=0;i<groups.bars.length;i++)signals.set(groups.ends[i],ruleAt(pack,i,cfg.family,s,s.dgTolerance));
 return simulate(daily,signals,cfg,groups.bars.length,s);
}
export function runBacktest(daily:Candle[],cfg:BacktestConfig,s:Settings,compare:boolean,progress?:(done:number,total:number)=>void,families:Family[]=[...FAMILIES],fullAudit=false):BacktestRun {
 validateBacktest(cfg);const groups=frameGroups(daily,cfg.frame),pack=prepareFrame(groups.bars,cfg.frame,s),signalCache=new Map<Family,Map<number,RuleSignal>>();
 const evaluate=(config:BacktestConfig)=>{let signals=signalCache.get(config.family);if(!signals){signals=new Map(groups.bars.map((_,i)=>[groups.ends[i],ruleAt(pack,i,config.family,s,s.dgTolerance)]));signalCache.set(config.family,signals);}return simulate(daily,signals,config,groups.bars.length,s,undefined,{full:fullAudit,clock:undefined});};
 const selected=evaluate(cfg),comparisons:Comparison[]=[];
 const sample=daily.filter(b=>(!cfg.start||vnDateFromUnix(b.time)>=cfg.start)&&(!cfg.end||vnDateFromUnix(b.time)<=cfg.end));
 if(compare&&sample.length<120)throw Error('So sánh train/test cần ít nhất 120 phiên trong khoảng đã chọn.');
 const cut=Math.min(sample.length-1,Math.max(1,Math.floor(sample.length*cfg.splitPct/100))),splitDate=sample[cut]?vnDateFromUnix(sample[cut].time):'';
 if(compare)for(let i=0;i<families.length;i++){
  const family=families[i],result=family===cfg.family?selected:evaluate({...cfg,family});
  const train=evaluate({...cfg,family,end:vnDateFromUnix(sample[cut-1].time)}),test=evaluate({...cfg,family,start:splitDate});
  comparisons.push({family,result,train,test,qualified:train.metrics.trades>=cfg.minTrades&&train.metrics.expectancy!=null&&train.metrics.expectancy>0,rank:null});progress?.(i+1,families.length);
 }
 const sorted=rankedComparisons(comparisons);comparisons.splice(0,comparisons.length,...sorted);
 return {selected,comparisons,splitDate,ruleDefinition:ruleAt(pack,groups.bars.length-1,cfg.family,s,s.dgTolerance).reason,source:'',symbol:'',mode:'live',runAt:new Date().toISOString(),indicatorConfig:{smcSwingPct:smcSwingPercent(s),tenkanPeriod:s.tenkanPeriod,kijunPeriod:s.kijunPeriod,spanBPeriod:s.spanBPeriod,displacement:s.displacement,dgTolerance:s.dgTolerance}};
}
