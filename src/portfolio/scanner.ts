import {applyExposure} from '../alpha/position-limit';
import {boardFor} from '../entry-pricing';
import type {Analysis,Feed,Settings} from '../model';
import {ticketEntry} from '../execution';
import {recommendationTicket,type TplusExecution} from '../recommend/engine';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {segments,partition} from '../validation/statistics';
import {portfolioDefaults,simulatePortfolio,validatePortfolio,type PortfolioSignal,type PortfolioSeries,
 type FrozenEntry,type PortfolioOptions,type Scenario} from './engine';

export interface ScannerOptions {
 source:'SCANNER'|'TPLUS';includeProbes:boolean;maxPositions:number;maxTotalRiskPct:number;
 maxSectorPct:number;maxHold:number;gapCapPct:number;participationPct:number;maxCorrelation:number;
}
export const scannerDefaults:ScannerOptions={source:'SCANNER',includeProbes:true,maxPositions:5,maxTotalRiskPct:4,
 maxSectorPct:40,maxHold:20,gapCapPct:3,participationPct:1,maxCorrelation:.8};
export function accountOptions(s:Settings,o:ScannerOptions){
 const {source,includeProbes,maxPositions,maxTotalRiskPct,maxSectorPct,maxHold,gapCapPct,participationPct,maxCorrelation}=o;
 if(!['SCANNER','TPLUS'].includes(source)||typeof includeProbes!=='boolean')throw Error('Sai chế độ Scanner.');
 const config={...portfolioDefaults(s),maxPositions,maxTotalRiskPct,maxSectorPct,maxHold,gapCapPct,participationPct,maxCorrelation};
 validatePortfolio(config);
 return config;
}

export interface ScanDecision {
 symbol:string;day:string;scanner:string;focus:string;status:string;reason:string;strategy:string;
 priority:number;stop:number|null;ticket?:FrozenEntry;sell:boolean;
}
// Freeze the actionable plan at close. Never construct a ticket from the following open.
export function freezeDecision(a:Analysis,execution:TplusExecution|undefined,o:ScannerOptions,s:Settings):ScanDecision{
 const f=a.feed,probe=o.source==='TPLUS'?execution?.status==='PROBE':a.decision==='PROBE';
 // Scanner có ticket riêng, có thể khác nguồn cấu trúc được T+ chọn.
 const limit=execution?.exposure;
 const scaled=o.source==='SCANNER'&&s.alphaExposure&&a.ticket&&['BUY_NOW','PROBE'].includes(a.decision)
   ?applyExposure(a.ticket,limit?.level??0,limit?.leader??false):null;
 const t=o.source==='TPLUS'?recommendationTicket(a,execution):scaled?.ticket??a.ticket;
 const structure=o.source==='TPLUS'&&execution?.source==='STRUCTURE';
 const p=a.playbooks.find(x=>x.id===a.primaryId);
 const strategy=structure?execution.structure?.formation.name??'STRUCTURE':p?.ruleId??a.primaryId??'—';
 const status=o.source==='SCANNER'?(scaled?.reason?'WAIT':a.decision):execution?.status??'WAIT';
 const valid=a.row.status==='OK'&&!a.scanGates?.length&&f.candles.at(-1)!.volume>0&&!a.priceBasis?.provisional;
 const r:ScanDecision={symbol:a.row.symbol,day:f.sessionDate,scanner:a.decision,focus:execution?.status??'WAIT',status,
  strategy,priority:Number.isFinite(a.score)?a.score:0,reason:'',stop:null,sell:valid&&['SELL','EXIT'].includes(a.row.consensus.signal)};
 if(!valid||!['BUY_NOW','READY','PROBE'].includes(status)||o.source==='TPLUS'&&execution?.excluded){
  r.reason=scaled?.reason??(o.source==='TPLUS'&&execution?.gates?.length?execution.gates.map(g=>g.detail).join(' · '):a.reason);
  return r;
 }
 if(probe&&!o.includeProbes){r.reason='Tắt thăm dò';return r;}
 const zone=ticketEntry(t);
 if(!zone||!t||!Number.isFinite(t.shares)||t.shares<100||
    t.validUntilSession&&t.validUntilSession<=f.sessionDate){
  r.reason='Thiếu vùng vào hợp lệ, hết hạn hoặc chưa đủ một lô';return r;
 }
 r.stop=t.sl;
 r.ticket={...zone,...(t.pricing?{limits:t.pricing.rules,atr:t.minMove,tp2:t.tp2Zone&&!t.tp2Projected&&!t.tp2Conditional?t.tp2Zone.low:undefined}:{}),tp1:t.tp1,shares:t.shares,decision:probe?'PROBE':'BUY_NOW',
  riskMultiplier:Math.min(probe?.5:1,t.riskMultiplier??1),requiredRR:t.requiredRR??s.minRR,strategy,regime:a.row.regime};
 return r;
}

export function runAccounts(feeds:Record<string,Feed>,dates:string[],decisions:ScanDecision[],s:Settings,
 o:ScannerOptions,sectors:Record<string,string>,exchanges:PortfolioOptions['exchanges']={}){
 const options=accountOptions(s,o);
 const calendar=closedDaily(feeds.VNINDEX.candles,feeds.VNINDEX.fetchedAt);
 const series:PortfolioSeries[]=Object.keys(feeds).filter(x=>x!=='VNINDEX').sort().map(symbol=>({
  symbol,candles:closedDaily(feeds[symbol].candles,feeds[symbol].fetchedAt),sector:sectors[symbol]||'CHƯA PHÂN NGÀNH',
  exchange:exchanges[symbol]??(s.planMode==='CLASSIC'?undefined:boardFor(s,symbol)),signals:new Map<string,PortfolioSignal>()}));
 const bySymbol=new Map(series.map(x=>[x.symbol,x]));
 const counts:Record<string,number>={};
 for(const d of decisions){
  counts[d.status]=(counts[d.status]??0)+1;
  if(!d.ticket&&!d.sell)continue;
  if(bySymbol.get(d.symbol)!.signals.has(d.day))throw Error('Trùng tín hiệu '+d.symbol+' '+d.day);
  bySymbol.get(d.symbol)!.signals.set(d.day,{ready:true,buy:!!d.ticket,sell:d.sell,reason:d.strategy,anchor:null,
   stop:d.stop,priority:d.priority,ticket:d.ticket});
 }
 if(dates.length<10||dates.some((d,i)=>d!==day(calendar[calendar.length-dates.length+i].time)))
  throw Error('Danh mục cần lịch VNINDEX liên tục.');
 const run=(range:'all'|typeof segments[number],scenario:Scenario)=>{
  const window=dates.filter((_,i)=>range==='all'||partition(i,dates.length)===range);
  const start=window[0],end=window.at(-1)!;
  const result=simulatePortfolio(series,calendar,s,{...options,start,end,sectors,exchanges,scenario});
  const {id:unused,...limits}=result.options;
  const orders=result.orders??[],fills=orders.filter(x=>x.shares>0);
  const open=new Set(result.open.map(x=>x.symbol));
  const pnls=new Map<string,number>();
  for(const t of result.trades){
   const key=t.symbol+'@'+t.entryDate;
   pnls.set(key,(pnls.get(key)??0)+t.netPnl);
  }
  for(const symbol of open){
   const last=fills.filter(x=>x.symbol===symbol).at(-1)!;
   pnls.delete(symbol+'@'+last.date);
  }
  const last=result.equity.at(-1)!;
  const winRate=pnls.size?100*[...pnls.values()].filter(n=>n>0).length/pnls.size:null;
  return {range,scenario,limits,orders,open:result.open,trades:result.trades,skipped:result.skipped,equity:result.equity,
   pending:decisions.filter(x=>x.day===end&&x.ticket).length,fills:fills.length,closed:pnls.size,winRate,
   fees:result.fees,net:result.netReturnPct,drawdown:result.maxDrawdownPct,
   benchmark:100*(last.benchmark/s.capital-1),missingSectors:result.unknownSector,missingExchanges:result.unknownExchange};
 };
 const ranges=['all',...segments] as const;
 return {options:o,counts,decisions,accounts:ranges.flatMap(r=>[run(r,'BASE'),run(r,'CONSERVATIVE')])};
}
export type ScannerReport=ReturnType<typeof runAccounts>;
