import {advanceTrail,nextLeg,type Trail} from '../position-policy';
import {meetsLimits,type Limits} from '../entry-pricing';
import {fillPrice,firstTouch,lockedSide} from '../quant/fills';
import {tradingCosts,longTradeEconomics} from '../trading-costs';
import {validateExitPlan,exitContext,exitAt,exitOscillators,partialQuantity,exitDescription,EXIT_VERSION} from '../exit-engine';
import type {ExitPlan} from '../exit-engine';
import {smcSwingPercent} from '../quant/smc-config';
import type {Candle} from '../quant/types';
import type {RuleSignal} from '../research';
import {EXACT_SMART_PRESETS} from '../smart-filters';
import type {SmartId} from '../smart-filters';
import type {Feed,Settings} from '../model';
import {createRuleContext,smartExecutionAt,historicalEligible,rsAt} from '../strategy-lab/rules';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {reserveResearchOrders,type ResearchExecution,type ResearchOrder} from './research-reservations';
import {MIN_SELL_SESSIONS} from './settlement';
export type Scenario='BASE'|'CONSERVATIVE';
export interface PortfolioOptions {exitPlan?:ExitPlan;id:SmartId;start:string;end:string;capital:number;riskPct:number;maxTotalRiskPct:number;maxPositionPct:number;maxSectorPct:number;maxPositions:number;participationPct:number;stopPct:number;maxHold:number;minSellSessions:number;cashSettlementSessions:number;gapCapPct:number;scenario:Scenario;maxCorrelation:number;exchanges:Record<string,'HOSE'|'HNX'|'UPCOM'>;sectors:Record<string,string>}
export function portfolioDefaults(s:Settings):PortfolioOptions{return {id:'BREAK_RETEST',start:'',end:'',capital:s.capital,riskPct:s.risk,maxTotalRiskPct:4,maxPositionPct:s.maxPosition,maxSectorPct:40,maxPositions:5,participationPct:1,stopPct:6,maxHold:20,minSellSessions:MIN_SELL_SESSIONS,cashSettlementSessions:2,gapCapPct:3,scenario:'CONSERVATIVE',maxCorrelation:.8,exchanges:{},sectors:{}};}
export interface FrozenEntry {
 limits?:Limits;atr?:number;tp2?:number;expiresOn?:string;stressStop?:number;
 low:number;high:number;tp1:number;shares:number;riskMultiplier:number;requiredRR:number;
 decision:'BUY_NOW'|'PROBE';strategy:string;regime:string;
}
export interface OrderAudit {
 symbol:string;signal:string;date:string;ticket:FrozenEntry;stop:number;price:number|null;
 priority:number;intended:number;shares:number;fill:number|null;reason:string;
}
export interface PortfolioSignal extends RuleSignal {priority:number;ticket?:FrozenEntry;decisionId?:string}
export interface PortfolioSeries {symbol:string;candles:Candle[];signals:Map<string,PortfolioSignal>;sector:string;exchange?:'HOSE'|'HNX'|'UPCOM'}
export interface PortfolioTrade {positionId?:string;partial?:boolean;exitDetail?:string;exitSignalDate?:string;symbol:string;signal:string;entryDate:string;exitDate:string;entry:number;exit:number;shares:number;netPnl:number;returnPct:number;reason:string;mfePct:number;maePct:number}
interface ResearchAudit {
 reservations:ResearchOrder[];
 days:{date:string;gross:number;reservedCash:number;turnover:number;risk:number;maxSymbol:number;maxSector:number;missingMarks:string[]}[];
 censored:string[];
}
export interface PortfolioResult {research?:ResearchAudit;orders?:OrderAudit[];exitVersion?:string;completedPositions?:number;smcSwingPct?:number;options:PortfolioOptions;equity:{date:string;equity:number;cash:number;unsettled:number;positions:number;drawdown:number;benchmark:number}[];trades:PortfolioTrade[];open:{symbol:string;shares:number;entry:number;mark:number}[];skipped:Record<string,number>;netReturnPct:number;maxDrawdownPct:number;winRate:number|null;fees:number;closedTrades:number;notes:string[];unknownExchange:string[];unknownSector:string[];errors:Record<string,string>}
export function validatePortfolio(o:PortfolioOptions){validateExitPlan(o.exitPlan);if(!EXACT_SMART_PRESETS.some(p=>p.id===o.id))throw Error('Chiến thuật không hợp lệ.');for(const [key,lo,hi] of [['capital',100000,1e14],['riskPct',.01,10],['maxTotalRiskPct',.01,30],['maxPositionPct',1,100],['maxSectorPct',1,100],['maxPositions',1,30],['participationPct',.01,10],['stopPct',.1,50],['maxHold',3,500],['minSellSessions',3,20],['cashSettlementSessions',0,10],['gapCapPct',0,20],['maxCorrelation',.1,1]] as const){if(!Number.isFinite(o[key])||o[key]<lo||o[key]>hi)throw Error(key+': ngoài phạm vi.');}for(const key of ['maxPositions','maxHold','minSellSessions','cashSettlementSessions'] as const)if(!Number.isInteger(o[key]))throw Error(key+': cần số nguyên.');if(!['BASE','CONSERVATIVE'].includes(o.scenario))throw Error('Scenario không hợp lệ.');if(o.start&&!/^\d{4}-\d{2}-\d{2}$/.test(o.start)||o.end&&!/^\d{4}-\d{2}-\d{2}$/.test(o.end)||o.start&&o.end&&o.start>=o.end)throw Error('Ngày không hợp lệ.');}
export function preparePortfolioSeries(symbol:string,feed:Feed,benchmark:Feed,s:Settings,o:PortfolioOptions):PortfolioSeries {
 const c=closedDaily(feed.candles,feed.fetchedAt),bm=closedDaily(benchmark.candles,benchmark.fetchedAt),ctx=createRuleContext(c,bm,s),signals=new Map<string,PortfolioSignal>();
 for(let i=249;i<c.length;i++){const r=smartExecutionAt(ctx,i,o.id,'D');if(r.buy||r.sell)signals.set(day(c[i].time),{...r,buy:r.buy&&historicalEligible(c,i,s),priority:rsAt(ctx.d,i,ctx.dayBench,20)??-Infinity});}
 return {symbol,candles:c,signals,sector:o.sectors[symbol]||'CHƯA PHÂN NGÀNH',exchange:o.exchanges[symbol]};
}
function correlation(a:Candle[],b:Candle[],before:string){const aa=a.filter(x=>day(x.time)<before).slice(-61),bb=new Map(b.filter(x=>day(x.time)<before).map(x=>[day(x.time),x.close]));if(aa.length<61||aa.some(x=>!bb.has(day(x.time))))return null;const x=aa.slice(1).map((v,i)=>v.close/aa[i].close-1),y=aa.slice(1).map((v,i)=>bb.get(day(v.time))!/bb.get(day(aa[i].time))!-1),mx=x.reduce((a,b)=>a+b)/60,my=y.reduce((a,b)=>a+b)/60;let xy=0,xx=0,yy=0;for(let i=0;i<60;i++){xy+=(x[i]-mx)*(y[i]-my);xx+=(x[i]-mx)**2;yy+=(y[i]-my)**2;}return xx>0&&yy>0?xy/Math.sqrt(xx*yy):null;}
export function lockedBar(b:Candle,previousClose:number,exchange:PortfolioSeries['exchange'],side:'BUY'|'SELL',scenario:Scenario){return lockedSide(b,previousClose,exchange,side)
 || (scenario!=='BASE'&&Math.abs(b.high-b.low)<=Math.max(.01,b.close*1e-7));
}
/** One cash account, deterministic signal ranking known at prior close, no margin. */
import {transferBoard} from '../quant/hnx-transfer';
export function simulatePortfolio(series:PortfolioSeries[],benchmark:Candle[],s:Settings,o:PortfolioOptions,onProgress?:(done:number,total:number)=>void,research?:ResearchExecution):PortfolioResult {
 validatePortfolio(o);if(!series.length||series.length>400)throw Error('Cần1–400 chuỗi giá.');if(new Set(series.map(x=>x.symbol)).size!==series.length)throw Error('Trùng mã.');
 for(const x of series)if(!x.candles.every((b,i)=>[b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)&&b.low>0&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close)&&b.volume>=0&&(i===0||day(b.time)>day(x.candles[i-1].time))))throw Error(x.symbol+': OHLCV không hợp lệ.');
 const calendar=benchmark.filter(b=>(!o.start||day(b.time)>=o.start)&&(!o.end||day(b.time)<=o.end));if(calendar.length<2)throw Error('Cần ít nhất2 phiên VNINDEX trong khoảng.');
 const maps=new Map(series.map(x=>[x.symbol,new Map(x.candles.map((b,i)=>[day(b.time),{b,i}]))])),bySymbol=new Map(series.map(x=>[x.symbol,x]));
 const plan=o.exitPlan,context=(symbol:string)=>exitContext(bySymbol.get(symbol)!.candles,s);
 type Position={trail?:Trail;ticket?:FrozenEntry;originalShares:number;originalStop:number;signalIndex:number;entryIndex:number;oscillators:string[];partialSold:number;exitDetail?:string;exitSignalDate?:string;symbol:string;shares:number;entry:number;cost:number;stop:number;signal:string;entryDate:string;at:number;mark:number;mfe:number;mae:number;exitPending:boolean;exitReason:string};
 const orders:OrderAudit[]=[];
 const researchAudit:ResearchAudit|undefined=research?{reservations:[],days:[],censored:[]}:undefined;
 const censored=new Set<string>();
 let reservations=new Map<string,ResearchOrder>();
 const positions=new Map<string,Position>(),settlements:{at:number;value:number}[]=[],trades:PortfolioTrade[]=[],equity:PortfolioResult['equity']=[],skipped:Record<string,number>={};let cash=o.capital,peak=o.capital,fees=0;
 const skip=(why:string)=>{skipped[why]=(skipped[why]??0)+1;};
 const costs=tradingCosts(s,o.scenario==='CONSERVATIVE'?2:1),{slip,buyFeeRate:bf,sellFeeRate:sf}=costs;
 let benchmarkEquity=o.capital,benchmarkShares=0;const bEntry=calendar[0].open*(1+slip);benchmarkShares=Math.floor(o.capital/(bEntry*(1+bf))/100)*100;const benchmarkCash=o.capital-benchmarkShares*bEntry*(1+bf);
 const currentEquity=()=>cash+settlements.reduce((a,x)=>a+x.value,0)+[...positions.values()].reduce((a,p)=>a+p.mark*p.shares,0);
 for(let at=0;at<calendar.length;at++){
  const board=(item:PortfolioSeries)=>transferBoard(item.symbol,date)??item.exchange;
  const date=day(calendar[at].time),previous=at>0?day(calendar[at-1].time):null;
  for(let j=settlements.length-1;j>=0;j--)if(settlements[j].at<=at){cash+=settlements[j].value;settlements.splice(j,1);}
  const capacityUsed=new Map<string,number>();
  const flagged=(symbol:string)=>research?.jumps.get(symbol)?.has(date)??false;
  let turnover=0;
  // Freeze allocation budgets at the open BEFORE any fill outcome using today's high/low/volume.
  // Freed room from today's exits or unfilled orders is not recycled until the next session.
  for(const p of positions.values()){
   if(flagged(p.symbol))censored.add(p.symbol);
   const hit=maps.get(p.symbol)!.get(date);
   if(hit&&!censored.has(p.symbol))p.mark=hit.b.open;
  }
  const allocationEquity=currentEquity(),allocationHoldings=[...positions.values()].map(p=>({...p}));
  let allocationCash=cash,allocationRisk=allocationHoldings.reduce((a,p)=>a+Math.max(0,p.cost-fillPrice(p.stop,'SELL',slip,board(bySymbol.get(p.symbol)!))*p.shares*(1-sf)),0),allocationSlots=positions.size;
  let allocationGross=research?allocationHoldings.reduce((n,p)=>n+p.mark*p.shares,0):0;
  const allocationSectors=new Map<string,number>();for(const p of allocationHoldings){const sector=bySymbol.get(p.symbol)!.sector;allocationSectors.set(sector,(allocationSectors.get(sector)??0)+p.mark*p.shares);}
  const allocationSymbols=allocationHoldings.map(p=>p.symbol);

  for(const p of [...positions.values()]){
   if(censored.has(p.symbol)){skip('Vị thế bị kiểm duyệt vì gián đoạn cơ sở giá');continue;}
   const x=bySymbol.get(p.symbol)!,hit=maps.get(p.symbol)!.get(date),age=at-p.at;
   if(!p.exitPending&&!plan&&previous&&x.signals.get(previous)?.sell){p.exitPending=true;p.exitReason='RULE_EXIT';}
   if(!p.exitPending&&(!plan||plan.timeExit==='CAP')&&age>=Math.min(o.maxHold,p.ticket?.limits?.holdBars||Infinity)){p.exitPending=true;p.exitReason='MAX_HOLD';}
   if(!hit){
    skip(p.exitPending?'Thiếu nến khi chờ bán, chuyển lệnh sang phiên sau':'Thiếu giá vị thế, giữ giá đánh dấu gần nhất');
    continue;
   }
   const {b,i}=hit,prev=x.candles[i-1];
   const leg=p.trail&&p.ticket?nextLeg(p.originalShares,p.originalShares-p.shares,p.ticket.tp1,p.ticket.tp2,p.ticket.limits):undefined;
   const active=leg===undefined?p.ticket?.tp1:leg&&(!p.ticket||leg.label==='TP1'||prev?.close>=p.ticket.tp1)?leg.target:null;
   const touch=firstTouch(b,p.stop,age>=o.minSellSessions?active??null:null);
   const stopHit=touch?.barrier==='SL',openExit=p.exitPending;
   if(stopHit&&!openExit){p.exitPending=true;p.exitReason='STOP';if(plan){p.exitDetail=`Chạm stop đang có hiệu lực ${p.stop.toFixed(0)}; SL gốc ${p.originalStop.toFixed(0)}. Mức nâng ATR nếu có được tính ở close phiên trước.`;p.exitSignalDate=date;}}
    // T+ can delay a protective exit. A profit limit is active only once sellable.
    const targetHit=!p.exitPending&&touch?.barrier==='TP1';
    const desired=plan?partialQuantity(p.originalShares,p.originalShares,plan):0,target=p.entry+(plan?.partialR??0)*(p.entry-p.originalStop),partialHit=!!plan&&!openExit&&!stopHit&&desired>p.partialSold&&b.high>=target;
   if(p.exitPending||partialHit||targetHit){
    if(age<o.minSellSessions){skip('Chưa được bán theo giả định T+');}
    else if(lockedBar(b,prev?.close??0,board(x),'SELL',o.scenario)){skip('Không giả định khớp bán trong phiên khóa / một giá');}
    else {const cap=Math.floor(Math.min((prev?.volume??0),b.volume)*o.participationPct/100/100)*100,qty=Math.min(partialHit?desired-p.partialSold:targetHit&&leg?leg.quantity:p.shares,cap);if(qty<100){skip('Thanh khoản không đủ một lô bán');}else{
     const raw=partialHit?target:openExit?b.open:touch!.price,fill=fillPrice(raw,'SELL',slip,board(x)),cost=p.cost*qty/p.shares,proceeds=fill*qty*(1-sf),pnl=proceeds-cost;
     turnover+=fill*qty;
     fees+=fill*qty*sf;trades.push({symbol:p.symbol,signal:p.signal,entryDate:p.entryDate,exitDate:date,entry:p.entry,exit:fill,shares:qty,netPnl:pnl,returnPct:pnl/cost*100,reason:targetHit?leg?.label??'TP1':partialHit?'EXIT_PARTIAL_R':p.exitReason,...(plan?{positionId:p.symbol+':'+p.entryDate,partial:partialHit,exitDetail:partialHit?`Chốt ${plan.partialPct}% vị thế gốc tại ${plan.partialR}R; giữ phần còn lại.`:p.exitDetail,exitSignalDate:p.exitSignalDate}:{}),mfePct:p.mfe,maePct:Math.min(p.mae,(fill/p.entry-1)*100)});
     if(o.cashSettlementSessions===0)cash+=proceeds;else settlements.push({at:at+o.cashSettlementSessions,value:proceeds});p.shares-=qty;p.cost-=cost;if(partialHit)p.partialSold+=qty;capacityUsed.set(p.symbol,qty);if(p.shares===0)positions.delete(p.symbol);else if(!partialHit&&!targetHit)skip('Bán một phần; phần còn lại chờ phiên sau');
    }}
   }

  }
  if(previous){const candidates=research
    ?[...reservations.values()].map(r=>({x:bySymbol.get(r.symbol)!,signal:bySymbol.get(r.symbol)!.signals.get(previous),reservation:r}))
    :series.map(x=>({x,signal:x.signals.get(previous),reservation:undefined})).filter(v=>v.signal?.buy).sort((a,b)=>b.signal!.priority-a.signal!.priority||a.x.symbol.localeCompare(b.x.symbol));
   for(const {x,signal,reservation} of candidates){
    const t=signal!.ticket;
    const order:OrderAudit|undefined=t?{symbol:x.symbol,signal:previous,date,ticket:t,stop:signal!.stop!,
     price:maps.get(x.symbol)!.get(date)?.b.open??null,priority:signal!.priority,intended:reservation?.shares??0,shares:0,fill:null,reason:''}:undefined;
    if(order)orders.push(order);
    const reject=(reason:string)=>{if(order)order.reason=reason;skip(reason);};
    if(reservation&&(flagged(x.symbol)||t?.expiresOn&&date>t.expiresOn)){reject('Gián đoạn cơ sở giá hoặc hết hạn ticket');continue;}
    if(allocationSymbols.includes(x.symbol)){if(order)reject('Đã có vị thế ở đầu phiên');continue;}
    if(allocationSlots>=o.maxPositions){reject('Đủ số vị thế');continue;}const hit=maps.get(x.symbol)!.get(date);if(!hit){reject('Thiếu phiên thực hiện; tín hiệu hết hạn');continue;}const {b,i}=hit,prev=x.candles[i-1];
    if(!prev||day(prev.time)!==previous){reject('Thiếu phiên liền trước');continue;}
    if(t&&(b.open<t.low||b.open>t.high)){reject('Mở cửa ngoài vùng ticket');continue;}
    if(b.open>prev.close*(1+o.gapCapPct/100)){reject('Gap vượt mức cho phép; không đuổi');continue;}
    const fill=fillPrice(b.open,'BUY',slip,board(x)),stop=signal!.stop??fill*(1-o.stopPct/100);if(!(stop>0&&stop<fill)){reject('Gap dưới SL / SL không hợp lệ');continue;}
    if(reservation&&t&&fill>t.high){reject('Giá sau bước giá và trượt giá vượt trần ticket');continue;}
    if(reservation&&fill*(1+bf)*reservation.shares>reservation.cash+1e-6){reject('Tiền giữ chỗ không đủ');continue;}
    if(t){
     const economics=longTradeEconomics(fill,fillPrice(stop,'SELL',slip,board(x)),fillPrice(t.tp1,'SELL',slip,board(x)),{...s,slippage:0});
     const rr=economics?.netRR;
     if(t.limits&&!meetsLimits(economics,fill,stop,t.atr??0,t.limits)){reject('Giá khớp vi phạm giới hạn R:R, lãi ròng hoặc SL');continue;}
     if(!(rr!=null&&rr+1e-10>=t.requiredRR)){reject('R:R ròng tại giá mở không đủ');continue;}
    }
    if(allocationSymbols.some(symbol=>{const corr=correlation(x.candles,bySymbol.get(symbol)!.candles,date);return corr!=null&&corr>o.maxCorrelation;})){reject('Tương quan60 phiên vượt ngưỡng');continue;}
    const riskStop=reservation?Math.min(stop,t?.stressStop??stop):stop;
    const eq=allocationEquity,unitCost=fill*(1+bf),unitRisk=unitCost-fillPrice(riskStop,'SELL',slip,board(x))*(1-sf),sectorValue=allocationSectors.get(x.sector)??0,riskRoom=Math.max(0,eq*o.maxTotalRiskPct/100-allocationRisk);
    const grossPct=research?.grossByDate.get(previous)??0;
    // Existing holdings can gap after the close reservation. Recheck rooms on
    // opening marks without enlarging the reservation or using any sale proceeds.
    const intended=reservation
     ?Math.floor(Math.min(reservation.shares,prev.volume*o.participationPct/100,allocationCash/unitCost,
      (eq*grossPct/100-allocationGross)/fill,eq*o.maxPositionPct/100/fill,(eq*o.maxSectorPct/100-sectorValue)/fill,
      eq*o.riskPct/100*(t?.riskMultiplier??1)/unitRisk,riskRoom/unitRisk)/100)*100
     :Math.floor(Math.min(allocationCash/unitCost,eq*o.maxPositionPct/100/unitCost,Math.max(0,eq*o.maxSectorPct/100-sectorValue)/unitCost,eq*o.riskPct/100*(t?.riskMultiplier??1)/unitRisk,t?.shares??Infinity,riskRoom/unitRisk,prev.volume*o.participationPct/100)/100)*100;
    if(order)order.intended=reservation?Math.max(0,intended):intended;
    if(intended<100){reject(reservation?'Giá mở cửa giảm room tiền, gross, rủi ro, ngành hoặc thanh khoản':'Thiếu vốn / room rủi ro / room ngành / thanh khoản');continue;}
    const notional=intended*fill;
    allocationCash-=intended*unitCost;allocationRisk+=intended*unitRisk;allocationSlots++;
    allocationGross+=notional;
    allocationSectors.set(x.sector,sectorValue+(reservation?notional:intended*unitCost));allocationSymbols.push(x.symbol);
    // Fill constraints may use the completed session, but cannot release budget for another decision at that same open.
    if(lockedBar(b,prev.close,board(x),'BUY',o.scenario)){reject('Không giả định khớp mua trong phiên khóa / một giá');continue;}
    const shares=Math.min(intended,Math.max(0,Math.floor((b.volume*o.participationPct/100-(capacityUsed.get(x.symbol)??0))/100)*100));
    if(shares<100){reject('Thiếu vốn / room rủi ro / room ngành / thanh khoản');continue;}
    if(order){order.fill=fill;order.shares=shares;order.reason=shares<(reservation?.shares??intended)?'Khớp một phần':'Đã khớp';}
    turnover+=fill*shares;
    const fee=fill*shares*bf,cost=fill*shares+fee;fees+=fee;cash-=cost;positions.set(x.symbol,{ticket:t,
     trail:!plan&&t?.limits?.tp1Pct&&t.atr?{atr:t.atr,peak:0,stop}:undefined,originalShares:shares,originalStop:stop,signalIndex:i-1,entryIndex:i,oscillators:signal!.oscillator?[signal!.oscillator]:plan?exitOscillators(context(x.symbol),i-1,{smartId:o.id,frame:'D'},plan):[],partialSold:0,symbol:x.symbol,shares,entry:fill,cost,stop,signal:previous,entryDate:date,at,mark:b.close,mfe:Math.max(0,(b.high/fill-1)*100),mae:Math.min(0,(b.low/fill-1)*100),exitPending:b.low<=stop,exitReason:'STOP'});
   }
  }
  for(const p of positions.values()){const hit=maps.get(p.symbol)!.get(date);if(hit&&!censored.has(p.symbol)){if(p.trail){
    const prior=bySymbol.get(p.symbol)!.candles[hit.i-1]?.close??p.entry;
    p.trail=advanceTrail(p.trail,hit.b,prior,p.shares<p.originalShares,p.ticket?.limits);
    p.stop=p.trail.stop;
   }
   p.mark=hit.b.close;p.mfe=Math.max(p.mfe,(hit.b.high/p.entry-1)*100);p.mae=Math.min(p.mae,(hit.b.low/p.entry-1)*100);if(plan){const ctx=context(p.symbol),r=exitAt(ctx,hit.i,{smartId:o.id,frame:'D'},plan,{entry:p.entry,entryIndex:p.entryIndex,signalIndex:p.signalIndex,originalStop:p.originalStop,stop:p.stop,oscillators:p.oscillators},!!bySymbol.get(p.symbol)!.signals.get(date)?.sell);p.stop=r.stop;if(r.reason&&!p.exitPending){p.exitPending=true;p.exitReason=r.reason;p.exitDetail=r.detail;p.exitSignalDate=date;}}}}
  const value=currentEquity();
  if(research&&researchAudit){
   const unavailable=(symbol:string)=>flagged(symbol)||censored.has(symbol)||!maps.get(symbol)?.has(date);
   const holdings=[...positions.values()];
   const {orders:remaining,exposure}=reserveResearchOrders(date,series,holdings,cash,value,research.grossByDate.get(date)??null,o,costs,unavailable,research.exclusions);
   reservations=new Map(remaining.filter(r=>r.shares>0).map(r=>[r.symbol,r]));
   researchAudit.reservations.push(...remaining);
   researchAudit.days.push({date,...exposure,
    reservedCash:remaining.reduce((n,r)=>n+r.cash,0),turnover,missingMarks:holdings.map(p=>p.symbol).filter(unavailable)});
  }
  peak=Math.max(peak,value);benchmarkEquity=benchmarkCash+benchmarkShares*calendar[at].close;equity.push({date,equity:value,cash,unsettled:settlements.reduce((a,x)=>a+x.value,0),positions:positions.size,drawdown:(value/peak-1)*100,benchmark:benchmarkEquity});onProgress?.(at+1,calendar.length);
 }
 const grouped=new Map<string,PortfolioTrade[]>();if(plan)for(const t of trades){const k=t.positionId!;grouped.set(k,[...(grouped.get(k)??[]),t]);}const completed=[...grouped].filter(([k])=>![...positions.values()].some(p=>p.symbol+':'+p.entryDate===k)).map(([,rows])=>rows.reduce((n,t)=>n+t.netPnl,0));
 if(researchAudit)researchAudit.censored=[...censored].sort();
 return {...(researchAudit?{research:researchAudit}:{}),...(orders.length?{orders}:{}),...(plan?{exitVersion:EXIT_VERSION,completedPositions:completed.length}:{}),smcSwingPct:smcSwingPercent(s),options:o,equity,trades,open:[...positions.values()].map(({symbol,shares,entry,mark})=>({symbol,shares,entry,mark})),skipped,netReturnPct:((equity.at(-1)?.equity??o.capital)/o.capital-1)*100,maxDrawdownPct:Math.min(0,...equity.map(x=>x.drawdown)),winRate:plan?(completed.length?completed.filter(v=>v>0).length/completed.length*100:null):trades.length?trades.filter(t=>t.netPnl>0).length/trades.length*100:null,fees,closedTrades:trades.length,notes:[...(plan?[exitDescription(plan),'EXIT-1: win rate gộp các leg theo vị thế đã đóng toàn bộ; bảng lệnh vẫn giữ từng lần bán. Cấu hình cũ tiếp tục tính theo lần bán.']:[]),research?'Giữ vốn tại close theo READY trước PROBE, sau đó theo mã. Chỉ xét khớp phiên VNINDEX tiếp theo.':'Room vốn/rủi ro/ngành/số vị thế đóng băng tại open trước kết quả khớp; room từ lệnh hôm nay không tái sử dụng tới phiên sau.', research?'Một tài khoản nghiên cứu độc lập, dùng giá điều chỉnh.':'Một tài khoản dùng chung cash; không margin. Tín hiệu tại close → open phiên VNINDEX kế, xếp theo RS20 đã biết ở close.','Thanh toán theo số phiên nguyên là xấp xỉ thận trọng, không mô phỏng giờ cổ phiếu/tiền về trong ngày.','Biên độ từ OHLCV/close trước chỉ là xấp xỉ kịch bản; ngày điều chỉnh quyền hoặc quy định riêng có thể khác. Không kết luận đây là giá trần/sàn chính thức.', 'CONSERVATIVE: slippage gấp2; phiên một giá/khóa theo biên độ là không khớp. Không biết thứ tự hàng đợi, không gán xác suất khớp.','Giá hiện có có thể điều chỉnh hồi tố; không có universe hủy niêm yết. Benchmark buy–hold VNINDEX chỉ là đối chứng lý thuyết.',plan?'Win rate EXIT-1 theo vị thế đã đóng hết, gộp PnL các lần bán; equity gồm unrealized và tiền chờ về.':'Win rate tính theo các lần bán, bán từng phần có thể tạo nhiều dòng cùng một vị thế. Equity gồm unrealized và tiền chờ về.','Các cap vốn/rủi ro/ngành được kiểm tra tại thời điểm đặt lệnh mô phỏng; giá biến động có thể làm tỷ trọng sau đó vượt cap. Nhãn ngành/sàn hiện tại không phải dữ liệu point-in-time.'],unknownExchange:series.filter(x=>!x.exchange).map(x=>x.symbol),unknownSector:series.filter(x=>x.sector==='CHƯA PHÂN NGÀNH').map(x=>x.symbol),errors:{}};
}
