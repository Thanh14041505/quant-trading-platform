import type {Feed,Settings,Ticket} from '../model';
import {ticketEntry} from '../execution';
import {usable} from '../desk/forward-window';
import {settingsKey} from '../desk/settings-key';
import {closedDaily} from '../money-flow/pack';
import {replayClock} from '../replay/engine';
import {historicalFeed} from '../validation/study';
import {vnDateFromUnix as day,sessionIndex} from '../quant/dates';
import {fillPrice,type Exchange} from '../quant/fills';
import {portfolioDefaults,simulatePortfolio,type PortfolioResult,type PortfolioSeries,type PortfolioSignal} from '../portfolio/engine';
import {freezeEntry} from '../portfolio/frozen-entry';
import {COST_VERSION,tradingCosts} from '../trading-costs';
import {fingerprint} from './snapshot';
import {decisionFunnel} from './record';
import {studyPolicy,type PolicyInput} from './policy-study';
import {version} from '../../package.json';

export interface PolicyRange {
 from:string; to:string; capital:number;
 economics:'SIGNALS_ONLY'|'ADJUSTED_RECONSTRUCTED';
}
export interface PolicyArchive {
 feeds:Record<string,Feed>;
 scope?:readonly string[];
 meta?:{scope?:readonly string[]};
 exchanges?:Record<string,Exchange>;
 membership?:PolicyInput['membership'];
 observedAt?:string;
 catalogSource?:string;
}
export interface PolicySeriesInput {
 comparison?:'OPPORTUNITIES';
 archive:PolicyArchive; settings:Settings; range:PolicyRange;
}
const boards=['HOSE','HNX','UPCOM'];
const date=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
const mean=(values:number[])=>values.length?sum(values)/values.length:null;

function archivedBars(feed:Feed|undefined){
 if(!feed||!feed.source||/demo/i.test(feed.source)||!Number.isFinite(feed.fetchedAt)||feed.fetchedAt<=0||!Array.isArray(feed.candles))return null;
 const observed=day(feed.fetchedAt/1000);
 if(!feed.candles.length||feed.candles.some((b,i)=>!b||!day(b.time)||!usable(b)||day(b.time)>observed||
    i>0&&day(b.time)<=day(feed.candles[i-1].time))||day(feed.candles.at(-1)!.time)!==feed.sessionDate)return null;
 return closedDaily(feed.candles,feed.fetchedAt);
}

interface TicketProjection {
 decisionId:string; setup:string|null;
 rawTicket:ReturnType<typeof ticketGeometry>; finalTicket:ReturnType<typeof ticketGeometry>;
 candidates:number; group:string; order?:PortfolioSignal;
 confirmed?:{setup:string;source:'SCANNER'|'STRUCTURE';signalOn:string|null;confirmedOn:string}[];
}
function ticketGeometry(t:Ticket|null){
 return t?{low:t.low,high:t.high,entry:t.entry,maxBuyPrice:t.maxBuyPrice,sl:t.sl,tp1:t.tp1,tp2:t.tp2,shares:t.shares,
  netRR:t.netRR,requiredRR:t.requiredRR??null,validUntilSession:t.validUntilSession??null,state:t.state}:null;
}
type DailyPolicy=ReturnType<typeof studyPolicy>;
type Variant=DailyPolicy['variants'][number];
export interface ReplaySession {
 date:string;coverage:number;reason:string|null;
 marketRegime:string|null;regime:DailyPolicy['regime'];revision:DailyPolicy['snapshot']|null;comparisons:DailyPolicy['comparisons'];
 variants:(Omit<Variant,'rows'>&{funnel:ReturnType<typeof decisionFunnel>;rows:(Variant['rows'][number]&TicketProjection)[]})[];
}
interface Checkpoint {
 completed:ReadonlyMap<string,ReplaySession>;
 save:(session:ReplaySession)=>void;
}

function summarizeAccount(p:PortfolioResult,settings:Settings){
 const audit=p.research!;
 const fills=p.orders?.filter(o=>o.shares>0)??[];
 const pending=audit.reservations.filter(r=>r.date===p.equity.at(-1)!.date&&r.shares>0);
 const {slip,buyFeeRate,sellFeeRate}=tradingCosts(settings,p.options.scenario==='CONSERVATIVE'?2:1);
 const legs=new Map<string,typeof p.trades>();
 for(const trade of p.trades){
  const key=trade.symbol+'/'+trade.entryDate;
  const list=legs.get(key)??[];
  list.push(trade);legs.set(key,list);
 }
 const closed=fills.flatMap(fill=>{
  const exits=legs.get(fill.symbol+'/'+fill.date)??[];
  if(sum(exits.map(t=>t.shares))!==fill.shares)return [];
  const risk=(fill.fill!*(1+buyFeeRate)-fillPrice(fill.stop,'SELL',slip,p.options.exchanges[fill.symbol])*(1-sellFeeRate))*fill.shares;
  const pnl=sum(exits.map(t=>t.netPnl));
  return [{symbol:fill.symbol,entryOn:fill.date,knownOn:exits.at(-1)!.exitDate,pnl,netR:risk>0?pnl/risk:null}];
 });
 const curve=p.equity.map((point,i)=>{
  const {benchmark:unused,...row}=point;
  const {missingMarks,...a}=audit.days[i];
  return {...row,...a,missingMarks,equity:missingMarks.length?null:row.equity,drawdown:missingMarks.length?null:row.drawdown};
 });
 const navComplete=curve.every(d=>d.equity!==null);
 const daily=navComplete?curve.map((d,i)=>d.equity!/(curve[i-1]?.equity??p.options.capital)-1):[];
 const dailyMean=mean(daily);
 const losing=-sum(closed.filter(v=>v.pnl<0).map(v=>v.pnl));
 const calendar=new Map(curve.map(({date},i)=>[date,i]));
 return {options:p.options,reservations:audit.reservations,orders:p.orders??[],closed,open:p.open,trades:p.trades,pending,curve,
  skipped:p.skipped,censored:audit.censored,navComplete,
  metrics:{allocated:audit.reservations.filter(r=>r.shares>0).length,submitted:p.orders?.length??0,filled:fills.length,closed:closed.length,
   noFillDays:curve.filter(d=>!fills.some(f=>f.date===d.date)).length,fees:p.fees,
   netPnl:navComplete?p.equity.at(-1)!.equity-p.options.capital:null,netReturnPct:navComplete?p.netReturnPct:null,
   dailyVolatilityPct:dailyMean!==null&&daily.length>1?100*Math.sqrt(sum(daily.map(r=>(r-dailyMean)**2))/(daily.length-1)):null,
   maxDrawdownPct:navComplete?p.maxDrawdownPct:null,turnoverVnd:sum(curve.map(d=>d.turnover)),
   meanGrossPct:navComplete?mean(curve.map(d=>100*d.gross/d.equity!)):null,
   meanAvailableCashPct:navComplete?mean(curve.map(d=>100*(d.cash-d.reservedCash)/d.equity!)):null,
   meanOpenRiskPct:navComplete?mean(curve.map(d=>100*d.risk/d.equity!)):null,
   peakSymbolPct:navComplete?Math.max(...curve.map(d=>100*d.maxSymbol/d.equity!)):null,
   peakSectorPct:navComplete?Math.max(...curve.map(d=>100*d.maxSector/d.equity!)):null,
   winRatePct:closed.length?100*closed.filter(t=>t.pnl>0).length/closed.length:null,
   expectancyNetR:mean(closed.flatMap(t=>t.netR===null?[]:[t.netR])),
   meanHoldingSessions:mean(closed.map(t=>calendar.get(t.knownOn)!-calendar.get(t.entryOn)!)),
   profitFactor:losing>0?sum(closed.filter(v=>v.pnl>0).map(v=>v.pnl))/losing:null}};
}

export function studyPolicySeries(input:PolicySeriesInput,onProgress?:(done:number,total:number)=>void,checkpoint?:Checkpoint,
 onAnalyze?:(date:string,name:string,done:number,total:number)=>void){
 const opportunity=input.comparison==='OPPORTUNITIES';
 if(opportunity&&checkpoint)throw Error('Đối chiếu cơ hội không dùng lại checkpoint của chính sách khác.');
 const reference=opportunity?'CURRENT':'A_BASELINE';
 const {archive,range:{from,to,capital,economics}}=input;
 if(!date(from)||!date(to)||from>to||(!opportunity&&from===to))throw Error('Cần khoảng ngày phiên hợp lệ.');
 if(!Number.isFinite(capital)||capital<100000||capital>1e14)throw Error('Cần nhập vốn mô phỏng từ 100.000 VNĐ.');
 if(!['SIGNALS_ONLY','ADJUSTED_RECONSTRUCTED'].includes(economics))throw Error('Cơ sở mô phỏng không hợp lệ.');
 const settings={...input.settings,capital};
 const {feeds}=archive;
 if(!feeds||typeof feeds!=='object'||Array.isArray(feeds))throw Error('Export cần trường feeds theo mã.');
 const requested=archive.scope??archive.meta?.scope??Object.keys(feeds);
 if(!Array.isArray(requested)||requested.some(s=>typeof s!=='string'))throw Error('Danh sách mã export không hợp lệ.');
 const scope=[...new Set(requested)].filter(s=>s!=='VNINDEX'&&s!=='VN30').sort();
 if(!scope.length||scope.length>400||scope.some(s=>!/^[A-Z][A-Z0-9]{1,7}$/.test(s)))throw Error('Cần danh sách từ 1 đến 400 mã hợp lệ.');
 if(['VNINDEX',...scope].some(s=>/demo/i.test(feeds[s]?.source??'')))throw Error('Không kiểm định danh mục trên dữ liệu Demo.');
 const benchmark=archivedBars(feeds.VNINDEX);
 if(!benchmark)throw Error('Thiếu lịch VNINDEX hợp lệ, tăng theo ngày và không trùng.');
 const calendar=benchmark.filter(b=>day(b.time)>=from&&day(b.time)<=to);
 if(!calendar.length)throw Error('Chưa có phiên VNINDEX đã đóng.');
 if(!opportunity&&calendar.length<2)throw Error('Cần ít nhất hai phiên VNINDEX đã đóng trong khoảng.');
 const days=calendar.map(b=>day(b.time));
 const bars=new Map([['VNINDEX',benchmark],...scope.map(s=>[s,archivedBars(feeds[s])] as const)]);
 const exchanges=Object.fromEntries(scope.flatMap(s=>{
  const board=archive.exchanges?.[s];return board&&boards.includes(board)?[[s,board]]:[];
 })) as Record<string,Exchange>;
 const membership=Object.fromEntries(scope.flatMap(s=>{
  const m=archive.membership?.[s];return m?.id&&m.name?[[s,{id:m.id,name:m.name}]]:[];
 })) as PolicyInput['membership'];
 const sectors=Object.fromEntries(Object.entries(membership).map(([s,m])=>[s,m!.id]));
 const exclusions=new Map<string,string>(),jumps=new Map<string,ReadonlySet<string>>();
 for(const s of scope){
  const f=feeds[s];
  if(!bars.get(s)?.length)exclusions.set(s,'Thiếu chuỗi OHLCV hợp lệ');
  else if(f.priceBasis!=='ADJUSTED_OHLC'||f.unit!=='VND'||f.frequency!=='D1')exclusions.set(s,'Thiếu OHLCV điều chỉnh D1 và đơn vị VND');
  else if(!exchanges[s]||!sectors[s])exclusions.set(s,'Thiếu sàn/ngành trong catalog đã quan sát');
  jumps.set(s,new Set(f?.jumps??[]));
 }
 const benchmarkVerified=feeds.VNINDEX.priceBasis==='INDEX_RAW'&&feeds.VNINDEX.unit==='INDEX_POINTS'&&feeds.VNINDEX.frequency==='D1';
 const canSimulate=days.length>1&&economics==='ADJUSTED_RECONSTRUCTED'&&benchmarkVerified&&exclusions.size<scope.length;
 const portfolioOptions={...portfolioDefaults(settings),capital,start:days[0],end:days.at(-1)!,exchanges,sectors};
 const grossByDate=new Map<string,number|null>();
 const sessions:ReplaySession[]=[];
 for(const [i,on] of days.entries()){
  const saved=checkpoint?.completed.get(on);
  if(saved){
   if(saved.date!==on||!Array.isArray(saved.variants)||saved.variants.some(v=>v.rows.length!==scope.length||
    v.rows.some((row,j)=>row.symbol!==scope[j])))throw Error('Checkpoint không khớp lịch phiên hoặc rổ mã.');
   grossByDate.set(on,saved.regime?.level??null);
   sessions.push(saved);
   onProgress?.(i+1,days.length);
   continue;
  }
  let marketRegime:string|null=null;
  const ticketDetails=new Map<string,{funnel:ReturnType<typeof decisionFunnel>;rows:TicketProjection[]}>();
  const clock=replayClock(on);
  const prefixes:Record<string,Feed>={};
  for(const s of ['VNINDEX',...scope]){
   if(!bars.get(s)?.length)continue;
   const prefix=historicalFeed(feeds[s],on,settings.bars);
   if(prefix)prefixes[s]=prefix;
  }
  const coverage=scope.filter(s=>prefixes[s]).length;
  const report=prefixes.VNINDEX&&coverage?studyPolicy({comparison:input.comparison,feeds:prefixes,scope,settings,clock,membership:opportunity?membership:{},participants:[],mode:'live'},
   undefined,(name,run,regime)=>{
    if(name==='CURRENT')marketRegime=regime;
    const summary=run.records.map((r):TicketProjection=>{
     const selected=r.candidates.find(c=>c.id===r.selectedId),t=r.finalTicket;
     const decisionId=fingerprint([opportunity?'opportunity-1':'policy-series-1',name,r.id]);
     const zone=ticketEntry(t),ready=r.finalStatus==='READY',probe=r.finalStatus==='PROBE';
     let order:PortfolioSignal|undefined;
     if(canSimulate&&t&&zone&&(ready||probe)&&Number.isFinite(t.shares)&&t.shares>=100){
      const strategy=selected?.setupId??r.source??'Chưa rõ setup';
      const ticket={...freezeEntry(t,zone,probe,settings,strategy,regime),
       expiresOn:t.validUntilSession,stressStop:t.gapRisk?.stressPrice};
      order={ready:true,buy:true,sell:false,reason:strategy,anchor:null,stop:t.sl,ticket,priority:ready?1:0,decisionId};
     }
     const confirmed=r.candidates.flatMap(c=>{
      const confirmedOn=c.confirmedAt??(c.source==='SCANNER'&&c.triggerOk?c.signalAt:null);
      return c.triggerOk&&confirmedOn===on?[{setup:c.setupId,source:c.source,signalOn:c.signalAt,confirmedOn}]:[];
     });
     return {decisionId,setup:selected?.setupId??null,rawTicket:ticketGeometry(r.rawTicket),finalTicket:ticketGeometry(t),
      candidates:r.candidates.length,group:r.group,...(order?{order}:{}),confirmed};
    });
    // Store only the research projection, with variant-scoped IDs.
    ticketDetails.set(name,{funnel:decisionFunnel(run.records),rows:summary});
   },onAnalyze?(name,done,total)=>onAnalyze(on,name,done,total):undefined):null;
  grossByDate.set(on,report?.regime?.level??null);
  const session:ReplaySession={date:on,coverage,reason:report?null:prefixes.VNINDEX?'Không có mã đủ lịch sử cùng phiên':'Thiếu 250 phiên VNINDEX',
   marketRegime,regime:report?.regime??null,revision:report?.snapshot??null,comparisons:report?.comparisons??[],
   variants:report?.variants.map(v=>{
    const detail=ticketDetails.get(v.name)!;
    return {...v,funnel:detail.funnel,rows:v.rows.map((r,j)=>({...r,...detail.rows[j]}))};
   })??[]};
  sessions.push(session);
  checkpoint?.save(session);
  onProgress?.(i+1,days.length);
 }

 const variants=(sessions.find(s=>s.variants.length)?.variants??[]).map(({name})=>{
  const daily=sessions.flatMap(s=>s.variants.filter(v=>v.name===name).map(v=>({date:s.date,variant:v})));
  const perSession=daily.map(s=>s.variant);
  const series=canSimulate?new Map<string,PortfolioSeries>(scope.map(symbol=>[symbol,{symbol,candles:bars.get(symbol)??[],
   exchange:exchanges[symbol],sector:sectors[symbol]??'',signals:new Map()}])):null;
  if(series)for(const {date,variant} of daily)for(const row of variant.rows){
   if(row.order)series.get(row.symbol)!.signals.set(date,row.order);
  }
  return {name,ready:sum(perSession.map(v=>v.ready)),probe:sum(perSession.map(v=>v.probe)),
   zeroTicketDays:perSession.filter(v=>v.ready+v.probe===0).length,observedDays:perSession.length,
   accounts:series?(opportunity?[false]:[false,true]).map(grossCap=>{
    const levels=grossCap?grossByDate:new Map(days.map(d=>[d,100]));
    return {grossCap,...summarizeAccount(simulatePortfolio([...series.values()],calendar,settings,
     portfolioOptions,undefined,{grossByDate:levels,exclusions,jumps}),settings)};
   }):[]};
 });
 const benchmarkMembers=scope.filter(s=>feeds[s]?.priceBasis==='ADJUSTED_OHLC'&&feeds[s]?.unit==='VND'&&!!bars.get(s)?.length);
 let basket=benchmarkMembers.length?1:null;
 const benchmarkCurve=calendar.map((b,i)=>{
  const returns=i?benchmarkMembers.flatMap(s=>{
   const history=bars.get(s)!;
   const at=sessionIndex(history,days[i]),before=sessionIndex(history,days[i-1]);
   const now=history[at],prev=history[before];
   return now&&prev&&now.volume>0&&prev.volume>0&&!jumps.get(s)?.has(days[i])?[now.close/prev.close-1]:[];
  }):[];
  const avg=mean(returns);
  if(i)basket=basket!==null&&avg!==null?basket*(1+avg):null;
  return {date:days[i],indexPriceReturnPct:benchmarkVerified?100*(b.close/calendar[0].close-1):null,
   equalWeightPct:basket===null?null:100*(basket-1),equalWeightDailyPct:avg===null?null:100*avg,matchedSymbols:i?returns.length:null};
 });
 const baseline=variants.find(v=>v.name===reference);
 const comparisons=variants.flatMap(v=>v.accounts.map(a=>{
  const prior=baseline?.accounts.find(x=>x.grossCap===a.grossCap);
  const pair=a.curve.map((point,i)=>{
   const reference=prior?.curve[i];
   const comparable=point.equity!==null&&reference?.date===point.date&&reference.equity!==null;
   const prev=i?a.curve[i-1].equity:a.options.capital;
   const benchmark=i?prior?.curve[i-1].equity:prior?.options.capital;
   const dailyDifferencePct=comparable&&prev&&benchmark?100*(point.equity!/prev-reference.equity!/benchmark):null;
   return {date:point.date,navDifference:comparable?point.equity!-reference.equity!:null,dailyDifferencePct};
  });
  return {name:v.name,grossCap:a.grossCap,reference,pairedNav:pair,
   matchedDays:pair.filter(d=>d.navDifference!==null).length,
   finalNavDifference:a.navComplete&&prior?.navComplete?pair.at(-1)?.navDifference??null:null};
 }));
 const limits=[
  'Dùng prefix giá đã xuất tại cutoff 15:15 ICT. Hoạt động giao dịch theo tác nhân và membership lịch sử chưa xác minh.',
  'Chỉ phân bổ khi khai báo mô hình giá điều chỉnh D1/VND và có sàn/ngành quan sát. Sàn/ngành catalog hiện tại có thể khác lịch sử.',
  'Giá điều chỉnh, bước giá, biên độ và thanh khoản chỉ là mô hình. Không cộng thêm cổ tức. Thiếu dữ liệu khớp lệnh, hủy niêm yết và corporate action đầy đủ.',
  'Tín hiệu chốt phiên giữ vốn tại close. Chỉ xét open phiên VNINDEX kế tiếp, T+3 tối thiểu để bán, tiền bán T+2 theo lịch phiên, không thanh lý cuối kỳ.',
  'VNINDEX là chỉ số giá. Rổ đều trọng số dùng các mã giá điều chỉnh có cặp phiên liền nhau, tái cân bằng lý thuyết mỗi phiên trước phí.',
 ];
 const observations=Object.fromEntries(['VNINDEX',...scope].map(s=>{
  const f=feeds[s];const history=bars.get(s);
  return [s,{fetchedAt:f?.fetchedAt??null,source:f?.source??null,basis:f?.priceBasis??null,unit:f?.unit??null,
   first:history?.length?day(history[0].time):null,last:history?.length?day(history.at(-1)!.time):null,bars:history?.length??0}];
 }));
 return {schema:1,kind:'RECONSTRUCTED_POLICY_PORTFOLIO' as const,
  id:fingerprint([opportunity?'opportunity-1':'policy-series-1',input.range,settingsKey(settings),sessions.map(s=>s.revision?.runId),observations,exchanges,sectors]),
  manifest:{version,range:input.range,settings,settingsKey:settingsKey(settings),scope,calendar:days,
   observedAt:archive.observedAt??null,catalogSource:archive.catalogSource??null,observations,exchanges,sectors,
   execution:portfolioOptions,costVersion:COST_VERSION,signalCutoffICT:'15:15',membershipVersion:null,corporateActionVersion:null,limits},
  blockedEconomics:canSimulate?null:economics==='SIGNALS_ONLY'?'Chỉ đối chứng quyền cấp vé theo cấu hình đã chọn.':'Thiếu xác minh cơ sở giá VNINDEX hoặc giá/sàn/ngành của rổ.',
  executionExclusions:Object.fromEntries(exclusions),sessions,benchmarkCurve,variants,comparisons};
}

export type PolicySeriesReport=ReturnType<typeof studyPolicySeries>;
