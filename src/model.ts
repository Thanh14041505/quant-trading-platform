import type {ResearchPolicy} from './decision/research-policy';
import {vsaLimit} from './quant/smart-money';
import {buildMarketContext,type MarketContext} from './market-context';
import {methodFit} from './method-fit';
import {allLeading,profileLabel,referenceOnly} from './strategy-profile';
import {priceVolumeAt} from './price-volume';
import type {PvRead} from './price-volume';
import {DEFAULT_SMC_SWING_PCT,smcSwingPercent} from './quant/smc-config';
import {strengthScore} from './strength';
import type {StrengthScore} from './strength';
import {buildTurns} from './turns';
import type {TurnPack} from './turns';
import {confirmedPivots} from './quant/pivots';
import type {Pivot} from './quant/pivots';
export {confirmedPivots} from './quant/pivots';
export type {Pivot} from './quant/pivots';
import {buildSmartSnapshot} from './strategy-lab/rules';
import type {SmartSnapshot} from './strategy-lab/rules';
import {buildFlowPack,closedDaily} from './money-flow/pack';
import type {FlowPack} from './money-flow/pack';
import {accumulationRead} from './accumulation';
import {shortBaseRead, type ShortBaseRead} from './short-base';
import type {AccumulationRead} from './accumulation';
import {buildResearch} from './research';
import {readWyckoffPhase,type WyckoffPhaseRead} from './strategy-lab/wyckoff-phase';
import type {Research} from './research';
import type {TargetZone} from './trade-structure';
import {bearishDivergenceVeto, buildPlaybooks, selectPlaybook, makeLongTicket, netRewardRisk, sanitizeStrategyLong, sanitizeSmcLong, DECISIONS } from './execution';
import type { BuyGate, DecisionCode, Playbook } from './execution';
import type { Candle, StockScanRow, TradeSetupType, ScanConfig } from './quant/types';
import { scanSymbol } from './quant/engine';
import { buildContext } from './quant/context';
import { DEFAULT_CONFIG, DEFAULT_WATCHLIST } from './quant/config';
import {calendarLagDays,vnDateFromUnix} from './quant/dates';
import {DEFAULT_COSTS} from './trading-costs';
import {LIQUIDITY,liquidity20} from './liquidity';
import { detectRegime } from './quant/regime';
import { computeIchimoku } from './quant/ichimoku';
import { buildTechnicalMap } from './technical';
import type { TechnicalMap } from './technical';
import { detectVsa } from './quant/smart-money';
import { demoSeries } from './quant/demo-data';
export const SETUPS: Record<TradeSetupType,string> = {PULLBACK_UPTREND:'Pullback xu hướng tăng',UPTREND_BREAKOUT_CONTINUATION:'Breakout tiếp diễn',DOWNTREND_RELIEF_RALLY:'Hồi trong xu hướng giảm',MAJOR_REVERSAL:'Đảo chiều khung lớn',NONE:'Chưa có setup'};
export interface Settings {alphaExitMa9?:boolean;alphaDivUnified?:boolean;alphaExposure?:boolean;alphaTurn?:boolean;alphaHold?:boolean;alphaGap?:boolean;alphaBlueSky?:boolean;alphaRunner?:boolean;alphaSector?:boolean;alphaFlow?:boolean;alphaRank?:boolean;alphaTrend?:boolean;setupPricing?:'SETUP-1';
 pricingProfiles?:Partial<Record<import('./entry-pricing').PlanKind,Partial<import('./entry-pricing').Profile>>>;
 autoBoards?:Record<string,import('./quant/fills').Exchange>;
 planMode?:import("./entry-pricing").PlanMode;defaultExchange?:import("./quant/fills").Exchange;boardOverrides?:string;targetPolicy?:'CONSERVATIVE'|'CONTEXTUAL'; watchlist:string; smcSwingPct:number;strategyLeads:string; bars:400|800|1000|2000|3000;tenkanPeriod:number;kijunPeriod:number;spanBPeriod:number;displacement:number;dgTolerance:number; minValue:number; minVol:number; minPrice:number; minRR:number; capital:number; risk:number; maxPosition:number; buyFee:number; sellFee:number; sellTax:number; slippage:number; allowCountertrend:boolean; allowEarlyProbe:boolean; probeMinRR:number; minProfitPct:number }
export const defaults:Settings={alphaExitMa9:false,alphaDivUnified:false,alphaExposure:false,alphaTurn:false,alphaHold:false,alphaGap:false,alphaBlueSky:false,alphaRunner:false,alphaSector:false,alphaFlow:false,alphaRank:false,alphaTrend:false,pricingProfiles:{},autoBoards:{},planMode:"BALANCED",defaultExchange:"HOSE",boardOverrides:"",targetPolicy:'CONTEXTUAL',watchlist:DEFAULT_WATCHLIST.join(', '),smcSwingPct:DEFAULT_SMC_SWING_PCT,strategyLeads:'all',bars:3000,tenkanPeriod:9,kijunPeriod:17,spanBPeriod:26,displacement:26,dgTolerance:2,minValue:LIQUIDITY.scan/1e6,minVol:50000,minPrice:5000,minRR:1.3,capital:100000000,risk:1,maxPosition:20,...DEFAULT_COSTS,allowCountertrend:false,allowEarlyProbe:true,probeMinRR:1,minProfitPct:3};
export interface Feed {priceBasis?:'INDEX_RAW'|'RAW_OHLC'|'ADJUSTED_OHLC'|'UNVERIFIED';unit?:'VND'|'INDEX_POINTS';jumps?:string[]; candles:Candle[];source:string;fetchedAt:number;sessionDate:string;cached:boolean;fallbackReason?:string|null;frequency?:string;activity?:{source:string;fetchedAt:number;rows:{date:string;time?:string;rawCloseVnd?:number|null;matchedVolume:number|null;matchedValue:number|null;putThroughVolume:number|null;putThroughValue:number|null}[]} }
export interface Ticket {
 gapSample?:import('./alpha/gap-risk').Gap;
 gapRisk?:import('./alpha/gap-risk').Gap&{stressPrice:number;p95Pct:number;reduction:number};managed?:import('./alpha/manage').ManagedPlan;pricing?:import("./entry-pricing").Pricing;planId?:string;planSession?:string;validUntilSession?:string;validForBars?:number;ageBars?:number;projectionSource?:string;low:number;high:number;entry:number;sl:number;tp1:number;tp2:number|null;rr:number;rrWorst:number;rrNow:number|null;netRR:number;targetSource:string;invalidation:string;entrySource:string;shares:number;position:number;loss:number;netRRNow:number|null;maxBuyPrice:number;riskMultiplier:number;requiredRR?:number;blockingResistance?:TargetZone;stopDistancePct?:number;stopAtr?:number|null;tp2Projected?:boolean;tp1Zone?:TargetZone;tp2Zone?:TargetZone;tp2Conditional?:boolean;obstacles?:TargetZone[];minProfitPct?:number;minMove?:number;maxProfitBuyPrice?:number;stopSource?:string;blueSky?:boolean;state:'IN_ZONE'|'WAIT_RETEST'|'WAIT_BREAKOUT'|'INVALIDATED'|'TARGET_PASSED'}
export interface PriceBasis {provisional:boolean;needsRefresh:boolean;lastClosedSession:string|null;benchmarkSession:string|null;benchmarkNeedsRefresh:boolean}
export interface Analysis {bearVeto?:boolean;trendMatrix?:import('./alpha/trend-matrix').TrendMatrixRead;liquidity?:ReturnType<typeof liquidity20>;scanGates?:BuyGate[];priceBasis?:PriceBasis;marketContext?:MarketContext;analysisSettingsKey?:string;methodFit?:ReturnType<typeof methodFit>;methodVariants?:Playbook[];strategyProfile?:string;priceVolume?:PvRead;strength?:StrengthScore;turns?:TurnPack;wyckoffPhase?:WyckoffPhaseRead;smartSnapshot?:SmartSnapshot;moneyFlow:FlowPack;accumulation:AccumulationRead;shortBase?:ShortBaseRead;row:StockScanRow;feed:Feed;pivots:Pivot[];ticket:Ticket|null;trend:string;flow:string;cmf:number|null;rvol:number|null;rsi:number|null;ichi:string;divergence:string;limit?:'CEILING'|'FLOOR'|null;vsa:string;score:number;action:string;warnings:string[];setup:TradeSetupType;hasBenchmark:boolean;weeklyBars:number;monthlyBars:number;decision:DecisionCode;reason:string;playbooks:Playbook[];primaryId:string|null;smcDivergence:boolean;technical:TechnicalMap;research:Research;exitGuide:string[];gateIssues:string[];historicalPlan:string|null;}
export function parseWatchlist(text:string) { const values=[...new Set(text.toUpperCase().split(/[\s,;]+/).filter(Boolean))]; if(!values.length || values.length>1000 || values.some(x=>!/^[A-Z][A-Z0-9]{1,7}$/.test(x))) throw Error('Nhập 1–1.000 mã hợp lệ, ngăn bằng dấu phẩy hoặc xuống dòng.');const stocks=values.filter(x=>!['VNINDEX','VN30'].includes(x));if(!stocks.length)throw Error('Danh sách cần ít nhất một mã cổ phiếu.');return stocks; }
export const netRR=netRewardRisk;
// Public compatibility helper; production entry anchors are supplied by each playbook.
export function structuralTicket(c:Candle[],p:Pivot[],setup:TradeSetupType,smc:StockScanRow['smc'],atr:number,s:Settings):Ticket|null {
 const price=c.at(-1)!.close,buffer=Math.max(atr*.25,price*.003);
 const support=p.filter(x=>x.kind==='L'&&x.price<price&&x.i>=c.length-100).at(-1);
 let low:number,high:number,sl:number,entrySource:string;
 if(setup==='NONE')return null;
 if(setup==='MAJOR_REVERSAL'&&smc?.entryLow&&smc.entryHigh&&smc.swingLow){low=smc.entryLow;high=smc.entryHigh;sl=Math.min(low,smc.swingLow)-buffer;entrySource='SMC OTE / swing lớn';}
 else if(setup==='UPTREND_BREAKOUT_CONTINUATION'){const anchor=Math.max(...c.slice(-21,-1).map(x=>x.high));low=anchor-buffer*.3;high=anchor+buffer;sl=(support?.price ?? Math.min(...c.slice(-10,-1).map(x=>x.low)))-buffer;entrySource='Đỉnh 20 phiên trước';}
 else {if(!support)return null;low=support.price;high=low+buffer*2;sl=low-buffer;entrySource='Swing low xác nhận';}
 return makeLongTicket({low,high,sl,entrySource,targets:p.filter(x=>x.kind==='H'&&x.i>=c.length-250).map(x=>x.price),targetSource:'Swing high đã xác nhận',riskMultiplier:setup==='MAJOR_REVERSAL'||setup==='DOWNTREND_RELIEF_RALLY'?.5:1},price,s);
}
// Dùng chung các cổng dữ liệu và cấu trúc giá với kiểm định từng quy tắc.
export function prepareAnalysis(symbol:string,feed:Feed,benchmark:Feed|undefined,s:Settings,demo:boolean,clock:number){
 const cfg:ScanConfig={...DEFAULT_CONFIG,costs:s,smcSwingPct:smcSwingPercent(s),lookbackBars:s.bars,minPriceVnd:s.minPrice,minAvgValue20d:s.minValue*1e6,minAvgVol20d:s.minVol,hardGate:true,capital:s.capital,riskPerTrade:s.risk/100,maxPositionPct:s.maxPosition/100,minRrSwing:s.minRR,minTpPct:0};
 const c=feed.candles,availableAt=Math.min(clock,feed.fetchedAt);
 const benchmarkAt=benchmark?Math.min(clock,benchmark.fetchedAt):availableAt;
 const daily=closedDaily(c,availableAt),bm=benchmark?closedDaily(benchmark.candles,benchmarkAt):[];
 const provisional=daily.length<c.length;
 const priceBasis:PriceBasis={
  provisional,
  needsRefresh:provisional&&closedDaily(c,clock)===c,
  lastClosedSession:daily.length?vnDateFromUnix(daily.at(-1)!.time):null,
  benchmarkSession:benchmark?.sessionDate??null,
  benchmarkNeedsRefresh:!!benchmark&&bm.length<benchmark.candles.length&&closedDaily(benchmark.candles,clock)===benchmark.candles,
 };
 const regime=detectRegime(benchmark?.candles ?? []);
 const ctx=buildContext(symbol,c,benchmark?.candles ?? null,regime.regime,regime.score,cfg,daily);
 const liquidity=liquidity20(feed,c,clock);
 ctx.snap.avgValue20d=liquidity.avgValue20;
 ctx.ichi=computeIchimoku(c,s);
 ctx.vsa=detectVsa(ctx.features,c.length-1,20);
 const row=scanSymbol(symbol,c,benchmark?.candles ?? null,regime,cfg,demo,ctx);
 row.sessionLagDays=calendarLagDays(feed.sessionDate,vnDateFromUnix(clock/1000));
 const pivots=confirmedPivots(c);
 const dataBlockers:string[]=[],scanGates:BuyGate[]=[];
 const blockScan=(id:BuyGate['id'],detail:string)=>{dataBlockers.push(detail);scanGates.push({id,detail});};
 if(row.status!=='OK'){
  dataBlockers.push(row.filterReason ?? 'Lịch sử / giá / thanh khoản chưa đủ.');
  for(const code of (row.filterReason||'').split('+')){
   if(code==='LOW_LIQUIDITY')scanGates.push({id:'liquidity',ruleId:'MIN_VALUE20',actual:ctx.snap.avgValue20d??undefined,threshold:s.minValue*1e6,unit:'VND',detail:`GTGD bình quân 20 phiên ${((ctx.snap.avgValue20d ?? 0)/1e9).toFixed(2)} tỷ · cần ≥ ${s.minValue/1000} tỷ VNĐ/phiên.`});
   else if(code==='LOW_PRICE')scanGates.push({id:'priceFloor',ruleId:'MIN_PRICE',actual:row.price,threshold:s.minPrice,unit:'VND',detail:`Giá dưới ngưỡng lọc ${s.minPrice.toLocaleString('vi-VN')} VNĐ.`});
   else scanGates.push({id:'data',ruleId:code==='INSUFFICIENT_HISTORY'?'MIN_HISTORY':'INVALID_PRICE_HISTORY',actual:c.length,threshold:cfg.minHistoryRows,unit:'bars',detail:code==='INSUFFICIENT_HISTORY'?`Thiếu lịch sử: ${c.length}/${cfg.minHistoryRows} nến.`:'Lịch sử hoặc giá không hợp lệ.'});
  }
 }
 if((ctx.snap.avgVol20d ?? 0)<s.minVol){
  dataBlockers.push('Khối lượng trung bình 20D dưới ngưỡng.');
  // A truncated price history cannot establish a separate liquidity failure.
  if(c.length>=20)scanGates.push({id:'liquidity',ruleId:'MIN_VOLUME20',actual:ctx.snap.avgVol20d??undefined,threshold:s.minVol,unit:'shares',detail:`Khối lượng bình quân 20 phiên ${Math.round(ctx.snap.avgVol20d ?? 0).toLocaleString('vi-VN')} · cần ≥ ${s.minVol.toLocaleString('vi-VN')} cp/phiên.`});
  row.status='FILTERED';row.filterReason='LOW_AVG_VOLUME';
 }
 if(row.sessionLagDays>3 || (benchmark && feed.sessionDate<benchmark.sessionDate))blockScan('data','Phiên dữ liệu cũ hơn benchmark hoặc quá 3 ngày lịch. Kiểm tra lịch nghỉ và nguồn dữ liệu.');
 if(benchmark&&feed.sessionDate>benchmark.sessionDate)blockScan('data','VNINDEX cũ hơn phiên giá của mã. Cần tải lại VNINDEX cùng phiên.');
 if(priceBasis.needsRefresh)blockScan('data','Snapshot của mã được tải trước 16:00. Cần quét lại để có nến chốt phiên trước khi xét mua.');
 if(priceBasis.benchmarkNeedsRefresh)blockScan('data','Snapshot VNINDEX được tải trước 16:00. Cần tải lại chỉ số sau khi chốt phiên.');
 if(!benchmark || regime.regime==='UNKNOWN')blockScan('data','Thiếu VNINDEX hoặc lịch sử chỉ số chưa đủ: regime và RS chưa được xác nhận.');
 const technical=buildTechnicalMap(c,s,s.dgTolerance,availableAt);
 return {c,availableAt,benchmarkAt,daily,bm,regime,priceBasis,ctx,liquidity,row,pivots,dataBlockers,scanGates,technical};
}
export function analyze(symbol:string,feed:Feed,benchmark:Feed|undefined,s:Settings,demo=false,detail=true,clock=Date.now(),researchView=false,experiment?:ResearchPolicy):Analysis {
 const {c,availableAt,benchmarkAt,daily,bm,regime,priceBasis,ctx,liquidity,row,pivots,dataBlockers,scanGates,technical}=prepareAnalysis(symbol,feed,benchmark,s,demo,clock);
 let smartSnapshot:SmartSnapshot|undefined;
 const research=buildResearch(c,s,detail,packs=>{smartSnapshot=buildSmartSnapshot(c,benchmark?.candles??[],s,packs,availableAt,benchmarkAt);},availableAt,symbol);
 const methodVariants:Playbook[]|undefined=researchView?[]:undefined;
 const playbooks=buildPlaybooks(ctx,pivots,s,dataBlockers,technical,smartSnapshot,availableAt,methodVariants,experiment),primary=selectPlaybook(playbooks,s);
 const decision:DecisionCode=dataBlockers.length?'BLOCKED':primary?.decision ?? 'WAIT_SETUP';
 const reason=dataBlockers.length?dataBlockers.join(' '):primary?.reason ?? (allLeading(s)?`Chưa có điểm vào theo rule hiện tại; không đồng nghĩa xu hướng xấu. Mốc phiên ${feed.sessionDate}: ${playbooks.find(p=>p.id==='BREAKOUT')?.trigger ?? ''} Hoặc chờ test MA9 ${technical.bands.D.ma9?.toFixed(0)??'N/A'} / MA20 ${technical.bands.D.ma20?.toFixed(0)??'N/A'} và nến xác nhận. Mốc các rule động có thể đổi mỗi phiên; Replay có thể ghim kế hoạch để đối chiếu.`:'Chưa có setup của họ chủ đạo '+profileLabel(s)+'; các kế hoạch tham khảo vẫn hiển thị riêng.');
 const historicalPlan=primary?.decision==='EXTENDED'?'Kế hoạch quanh vùng vào cũ đã hết hiệu lực. Các mức entry/TP cũ bị loại khỏi chart mua mới.':null;
 const ticket=primary?.decision==='EXTENDED'?null:primary?.ticket ?? null,setup=primary?.setup ?? 'NONE';
 const strength=strengthScore(c,benchmark?.candles??[],{stockAt:availableAt,benchmarkAt,feed,clock,features:ctx.features});
 const warnings=[...new Set([...dataBlockers,...(primary?.blockers ?? [])])];
 const limit=vsaLimit(ctx.features,c.length-1);
 if(limit)warnings.push('Nến sát biên '+(limit==='CEILING'?'trần':'sàn')+' ước tính. Không gán nhãn VSA.');
 if(ctx.vsa==='DISTRIBUTION')warnings.push('VSA cảnh báo áp lực bán. Một nến chưa đủ để chặn mua.');
 if(liquidity.valueBasis==='ESTIMATED')warnings.push('GTGD20 ước lượng theo giá đóng cửa × khối lượng do thiếu chuỗi khớp lệnh đồng bộ.');
 if(feed.priceBasis==='RAW_OHLC'||feed.priceBasis==='UNVERIFIED')warnings.push('Cơ sở giá '+(feed.priceBasis==='RAW_OHLC'?'thô':'chưa xác minh điều chỉnh')+'. Kiểm tra quyền cổ đông trước khi dùng lịch sử.');
 if(feed.jumps?.length)warnings.push('Biến động trên 20% giữa hai giá đóng cửa liên tiếp. Kiểm tra quyền hoặc nguồn giá tại '+feed.jumps.slice(-4).join(', ')+'.');
 if(ctx.ichi.m.cloudTop==null)warnings.push(`Ichimoku M1 chưa đủ ${s.spanBPeriod+s.displacement} tháng (${ctx.ichi.m.bars}); không coi là xác nhận mây tháng.`);
 if(ctx.divergence.confirmed&&ctx.divergence.kind.startsWith('bear'))warnings.push('Có phân kỳ âm Composite: đối chiếu tuổi tín hiệu, phản ứng giá, CMF và MA9; không dùng một cảnh báo đơn lẻ thay toàn bộ chiến thuật.');
 if(technical.missing.length)warnings.push(technical.missing.join(' · '));
 if(feed.candles.length<s.bars)warnings.push(`Nguồn trả ${feed.candles.length}/${s.bars} nến yêu cầu; không bù dữ liệu còn thiếu.`);
 if(ticket&&ticket.targetSource.includes('DỰ PHÓNG'))warnings.push('TP là measured move dự phóng từ nền; chưa có kháng cự được xác nhận phía trên.');
 row.smc=sanitizeSmcLong(row.smc,s);
 if(row.smc?.tp1!=null&&row.smc.tp1<=row.price){row.smc={...row.smc,entryLow:null,entryHigh:null,sl:null,tp1:null,tp2:null,rr:null,thesis:'SMC: ticket cũ đã qua TP; chỉ dùng bản đồ cấu trúc và chờ setup mới.'};}
 row.strategies=row.strategies.map(strategy=>sanitizeStrategyLong(strategy,row.price,s));
 const gateIssues=playbooks.filter(p=>p.candidate).map(p=>`${p.name}: ${p.decision} · ${p.reason}`);
 const exitGuide=[...(technical.bands.D.maLoss?[referenceOnly('MA',s)?'Tham khảo MA: hai close mất MA9; đối chiếu luận điểm chủ đạo và SL gốc, không tự thay kế hoạch bằng MA.':'Đã có 2 phiên đóng dưới SMA9: nếu đang nắm giữ, ưu tiên giảm/thoát phần T+ khi có thể bán.']:[]),...(technical.strongResistance?[`Giá đang sát dưới ${technical.strongResistance.label} (${technical.strongResistance.value.toFixed(0)} VNĐ): chốt bớt khi yếu, chỉ giữ tiếp sau vượt và retest.`]:[]),...technical.dgBroken.map(tf=>`Giá đã dưới vùng Dao Găm ${tf} quá dung sai: không mua bắt đáy vào đường đã gãy.`)];
 const action=(demo?'DEMO · ':'')+(primary?.probeKind==='EARLY_SUPPORT'?'THĂM DÒ · HỖ TRỢ':DECISIONS[decision]);
 const plan=ticket?.pricing&&!ticket.pricing.zone?null:ticket;
 const entry=plan?.pricing?.zone?.high??plan?.entry??null,rr=plan?.pricing?.atCap?.netRR??plan?.rr??null;
 if(row.tradePlan){Object.assign(row.tradePlan,{setupType:setup,summary:`${primary?.name ?? 'Chờ setup'} — ${action}`,decision:decision==='BUY_NOW'?'BUY':decision==='PROBE'?'COUNTERTREND_PROBE':decision==='BLOCKED'?'NO_TRADE':'WATCH',hardVetoes:(primary?.blockers ?? dataBlockers).map(message=>({code:'EXECUTION_GATE',source:'TPLUS_LAB',severity:'HARD_VETO',message})),ticketSource:ticket?primary?.id:null,rejectedTickets:playbooks.filter(p=>p.candidate&&p!==primary).length,entry,sl:plan?.sl??null,tp1:plan?.tp1??null,tp2:plan?.tp2??null,rr});}
 row.entry=entry;row.sl=plan?.sl??null;row.tp1=plan?.tp1??null;row.tp2=plan?.tp2??null;row.rr=rr;
 row.positionSize=ticket?.position ?? null;row.lotShares=ticket?.shares ?? null;
 const aligned=bm.length>=200 && daily.length>0 && vnDateFromUnix(daily.at(-1)!.time)===vnDateFromUnix(bm.at(-1)!.time);
 const closedRegime=aligned?(bm===benchmark?.candles?regime.regime:detectRegime(bm).regime):'UNKNOWN';
 const marketContext=buildMarketContext(daily,availableAt,closedRegime,strength.relative,smcSwingPercent(s)/100);
 const wyckoffPhase=!feed.frequency||/^(?:D1?|1D)$/i.test(feed.frequency)?readWyckoffPhase(c,availableAt):undefined;
 return {bearVeto:bearishDivergenceVeto(ctx.divergence,ctx.snap.cmf20,technical.bands.D.maLoss,s),liquidity,scanGates,priceBasis,marketContext,methodFit:methodFit(playbooks,s,marketContext),...(methodVariants?.length?{methodVariants}:{}),strategyProfile:s.strategyLeads??'all',priceVolume:priceVolumeAt(c,daily.length-1,ctx.features),strength,turns:buildTurns(c,availableAt,s),wyckoffPhase,smartSnapshot,moneyFlow:buildFlowPack(c,benchmark?.candles??[],ctx.features,availableAt,benchmarkAt),accumulation:accumulationRead(daily,daily===c?ctx.smc:undefined,s),shortBase:shortBaseRead(daily),row,feed,pivots:detail?pivots:[],ticket,trend:ctx.snap.trendLong,flow:ctx.snap.cmf20==null?'Chưa có CMF':ctx.snap.cmf20>.05?'CMF dương · proxy':ctx.snap.cmf20<-.05?'CMF âm · proxy':'CMF trung tính',cmf:ctx.snap.cmf20,rvol:ctx.snap.volumeRatio,rsi:ctx.snap.rsi14,ichi:ctx.ichi.label,divergence:ctx.divergence.label,limit,vsa:ctx.vsa,score:strength.score ?? 0,action,warnings,setup,hasBenchmark:!!benchmark,weeklyBars:ctx.ichi.w.bars,monthlyBars:ctx.ichi.m.bars,decision,reason,playbooks,primaryId:primary?.id ?? null,technical,research,exitGuide,gateIssues,historicalPlan,smcDivergence:ctx.smc.fresh==='BUY'&&ctx.divergence.confirmed&&ctx.divergence.kind==='bull_reg'};
}
export function demoFeeds(symbols:string[],bars=1000,now=Date.now()):Record<string,Feed> {return Object.fromEntries(['VNINDEX',...symbols].map(symbol=>{const candles=demoSeries(symbol,bars,now);return [symbol,{candles,source:'DEMO tổng hợp',cached:false,fetchedAt:now,sessionDate:new Date(candles.at(-1)!.time*1000).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'})}]}));}
export const price=(n:number|null|undefined)=>n==null?'—':(n/1000).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export const fmt=(n:number|null|undefined,d=1)=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
