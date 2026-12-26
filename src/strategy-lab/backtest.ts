import {exitDescription} from '../exit-engine';
import {smcSwingPercent} from '../quant/smc-config';
import {strategyDiagnosis} from './diagnosis';
import {dissect,regimeTimeline} from '../desk/engine';
import type {Candle} from '../quant/types';
import type {Feed,Settings} from '../model';
import {simulate,validateBacktest,backtestDefaults} from '../backtest';
import type {Metrics,Trade,BacktestConfig} from '../backtest';
import {vnDateFromUnix as day} from '../quant/dates';
import {closedDaily} from '../money-flow/pack';
import {EXACT_SMART_PRESETS,SMART_WATCH,D_ONLY_SMART} from '../smart-filters';
import type {SmartId,SmartFrame} from '../smart-filters';
import type {RuleSignal} from '../research';
import {createRuleContext,smartExecutionAt,ruleMembershipAt,eligibilityIssue,STRATEGY_VERSION,rsAt} from './rules';
const regimeMemo=new WeakMap<Feed,{bars:number;map:Map<string,string>}>();
export type Period='full'|'train'|'test'
export interface StrategyOptions {clock?:number;splitOn?:string;sampleMode?:'EXPLORE'|'SPLIT';gateVariant?:'BASE'|'CMF'|'RS'|'CMF_RS';config:BacktestConfig;ids:SmartId[];frame:SmartFrame;minTestTrades:number;folds:number;stressCosts:boolean}
export function strategyDefaults(s:Settings):StrategyOptions{return {config:{...backtestDefaults(s),family:'CONFLUENCE',exitPolicy:'LEGACY',stopPolicy:'SIGNAL',maxHold:20,takeProfitPct:0,trailingPct:0,minSellSessions:3},ids:['MA_FAST'],frame:'D',minTestTrades:20,folds:3,stressCosts:true};}
export interface Segment {exitLegs?:import('../backtest').Trade[];lastClose?:number;signalLog?:import('../backtest').SignalAudit[];openPosition?:import('../backtest').BacktestResult['openPosition'];breakdown?:ReturnType<typeof strategyDiagnosis>;diagnostics?:ReturnType<typeof dissect>;regimes?:{regime:string;diagnostics:ReturnType<typeof dissect>}[];metrics:Metrics;meanTradePct:number|null;trades:Trade[];first:string;last:string}
export interface StrategyResult {sampleMode?:'EXPLORE'|'SPLIT';symbol:string;id:SmartId;frame:SmartFrame;version:string;source:string;session:string;fetchedAt:number;bars:number;first:string;last:string;splitDate:string;setupBars:number;triggerBars:number;train:Segment;test:Segment;full:Segment;folds:Segment[];costStress:Segment|null;sampleEnough:boolean;positiveFolds:number;nonemptyFolds:number;currentMatch:boolean;currentTrigger:boolean;ablation?:ReturnType<typeof runAblation>;notes:string[]}
export function validateOptions(o:StrategyOptions){if(o.sampleMode!=null&&!['EXPLORE','SPLIT'].includes(o.sampleMode))throw Error('Chế độ mẫu không hợp lệ.');if(o.gateVariant&&!['BASE','CMF','RS','CMF_RS'].includes(o.gateVariant))throw Error('Gate variant không hợp lệ.');validateBacktest(o.config);if(!o.ids.length||o.ids.length>EXACT_SMART_PRESETS.length||o.ids.some(id=>!EXACT_SMART_PRESETS.some(p=>p.id===id))||new Set(o.ids).size!==o.ids.length)throw Error('Chọn các bộ lọc hợp lệ, không trùng.');if(!['D','W'].includes(o.frame)||!Number.isInteger(o.minTestTrades)||o.minTestTrades<5||o.minTestTrades>200||!Number.isInteger(o.folds)||o.folds<2||o.folds>5)throw Error('Khung/số mẫu/fold không hợp lệ.');if(o.config.minSellSessions<3)throw Error('Strategy Lab yêu cầu tối thiểu3 phiên trước khi bán.');if(!o.config.exitPlan&&(o.config.exitPolicy==='ADAPTIVE'||o.config.extendTrend||o.config.holdMonths))throw Error('Strategy Lab dùng thoát đúng quy tắc + SL/maxHold; không trộn adaptive exits.');}
export function runStrategySymbol(symbol:string,feed:Feed,benchmark:Feed|undefined,s:Settings,o:StrategyOptions,onProgress?:(done:number,total:number)=>void,onResult?:(row:StrategyResult)=>void,capture?:(period:Period,report:import("../backtest").BacktestResult)=>void,
 onTrain?:(curve:import("../backtest").EquityPoint[])=>void):StrategyResult[]{
 validateOptions(o);const daily=closedDaily(feed.candles,feed.fetchedAt),bench=closedDaily(benchmark?.candles??[],benchmark?.fetchedAt);
 if(!daily.every((b,i)=>i===0||day(b.time)>day(daily[i-1].time)))throw Error('Dữ liệu phải tăng dần và không trùng ngày.');
 const samples=daily.map((b,i)=>({i,date:day(b.time)})).filter(x=>(!o.config.start||x.date>=o.config.start)&&(!o.config.end||x.date<=o.config.end));if(samples.length<(o.sampleMode==='EXPLORE'?30:180))throw Error(o.sampleMode==='EXPLORE'?'Khảo sát cần ít nhất30 phiên trong cửa sổ; chỉ báo vẫn cần warm-up riêng.':'Cần≥180 phiên trong cửa sổ để chia development/test và các giai đoạn.');
 const begin=samples[0].i,end=samples.at(-1)!.i,cut=o.splitOn&&o.sampleMode!=="EXPLORE"?samples.findIndex(x=>x.date>=o.splitOn!):Math.min(samples.length-2,Math.max(1,Math.floor(samples.length*o.config.splitPct/100)));
 if(cut<2||samples.length-cut<2)throw Error('Không đủ phiên trên hai phía ngày chia chung.');
 const split=samples[cut].i;
 let regimes=benchmark?regimeMemo.get(benchmark):undefined;
 if(!regimes||regimes.bars!==bench.length){regimes={bars:bench.length,map:regimeTimeline(bench)};if(benchmark)regimeMemo.set(benchmark,regimes);}
 const regimeLookup=regimes.map;
 const ctx=createRuleContext(daily,bench,s,undefined,o.clock),results:StrategyResult[]=[];
 const issues=daily.map((_,i)=>eligibilityIssue(daily,i,s));
 const gate=o.gateVariant??'BASE';
 const rsGate=gate==='RS'||gate==='CMF_RS'?daily.map((_,i)=>(rsAt(ctx.d,i,ctx.dayBench,20)??-Infinity)>0):null;
 for(let trial=0;trial<o.ids.length;trial++){
  const id=o.ids[trial],effectiveFrame=id.startsWith('DG_')?'D':o.frame;if(D_ONLY_SMART.has(id)&&effectiveFrame==='W'){onProgress?.(trial+1,o.ids.length);continue;}
  const preSignals:import("../backtest").SetupAudit[]=[];
  const signals=new Map<number,RuleSignal>();let setupBars=0,triggerBars=0;const setupIndices=new Set<number>(),rawIndices=new Set<number>(),eligibleIndices=new Set<number>(),gateRejected=new Set<number>();
  for(let i=0;i<=end;i++){
   // Only emit a weekly signal on its availability date; never replay last week's buy on each day.
   if(effectiveFrame==='W'&&(ctx.wIndex[i]<0||i>0&&ctx.wIndex[i]===ctx.wIndex[i-1]))continue;
   const membership=ruleMembershipAt(ctx,i,id,effectiveFrame),rule=smartExecutionAt(ctx,i,id,effectiveFrame,membership);
   const eligible=issues[i]===null;
   if(membership.buy)setupIndices.add(i);if(rule.buy)rawIndices.add(i);if(rule.buy&&eligible)eligibleIndices.add(i);if(i>=begin&&membership.buy)setupBars++;if(i>=begin&&rule.buy&&eligible)triggerBars++;
   const flow=(ctx.d.features.cmf20[i]??-Infinity)>=0,rs=rsGate?.[i]??false;
   const pass=gate==='BASE'||gate==='CMF'&&flow||gate==='RS'&&rs||gate==='CMF_RS'&&flow&&rs;if(rule.buy&&eligible&&!pass)gateRejected.add(i);
   if(capture&&i>=begin){
    const {time,close}=daily[i]
    if(membership.buy&&!rule.buy)preSignals.push({time,close,kind:'SETUP',reason:membership.reason})
    if(rule.buy&&issues[i])preSignals.push({time,close,kind:'INELIGIBLE',reason:issues[i]+' · '+rule.reason})
    if(rule.buy&&eligible&&!pass)preSignals.push({time,close,kind:'GATE',reason:'Không qua '+gate+' · '+rule.reason})
   }
   signals.set(i,{...rule,buy:rule.buy&&eligible&&pass});
  }
  const cfg={...o.config,frame:effectiveFrame,exitPolicy:'LEGACY' as const,extendTrend:false};
  const evaluate=(from:number,to:number,stress=false,period?:Period):Segment=>{
   // Never inherit a pre-segment pending order. Warm-up remains available, position starts flat.
   const scoped=new Map([...signals].filter(([i])=>i>=from&&i<=to));
   const config={...cfg,start:day(daily[from].time),end:day(daily[to].time),...(stress?{buyFee:Math.min(5,cfg.buyFee*2),sellFee:Math.min(5,cfg.sellFee*2),slippage:Math.min(5,cfg.slippage*2)}:{})};
   const r=simulate(daily,scoped,config,effectiveFrame==='D'?daily.length:ctx.w.candles.length,s,{smartId:id,frame:effectiveFrame},{full:!!capture&&!!period,clock:o.clock});
   // Quan sát đường vốn có sẵn, không yêu cầu ghi log đầy đủ của từng lệnh.
   if(period==='train')onTrain?.(r.equity);
   if(capture&&period)capture(period,{...r,preSignals:preSignals.filter(x=>x.time>=r.firstTime&&x.time<=r.lastTime)});
   const regimeGroups=new Map<string,Trade[]>();
   for(const t of r.trades){const regime=regimeLookup.get(day(t.signalTime))??'UNKNOWN';regimeGroups.set(regime,[...(regimeGroups.get(regime)??[]),t]);}
   const count=(indices:Set<number>)=>[...indices].filter(i=>i>=from&&i<=to).length;
   return {exitLegs:r.exitLegs,lastClose:daily[to].close,signalLog:r.signalLog,openPosition:r.openPosition,breakdown:strategyDiagnosis(r,daily,from,to,{setups:count(setupIndices),rawTriggers:count(rawIndices),eligibleTriggers:count(eligibleIndices),gateRejected:count(gateRejected)}),diagnostics:dissect(r.trades),regimes:[...regimeGroups].map(([regime,trades])=>({regime,diagnostics:dissect(trades)})),metrics:r.metrics,meanTradePct:r.trades.length?r.trades.reduce((a,t)=>a+t.returnPct,0)/r.trades.length:null,trades:r.trades,first:day(r.firstTime),last:day(r.lastTime)};
  };
  const full=evaluate(begin,end,false,'full'),train=o.sampleMode==='EXPLORE'?full:evaluate(begin,split-1,false,'train'),test=o.sampleMode==='EXPLORE'?full:evaluate(split,end,false,'test'),folds:Segment[]=[];
  for(let fold=0;fold<(o.sampleMode==='EXPLORE'?0:o.folds);fold++){const first=split+Math.floor((end-split+1)*fold/o.folds),last=split+Math.floor((end-split+1)*(fold+1)/o.folds)-1;if(last-first>=1)folds.push(evaluate(first,last));}
  const result:StrategyResult={sampleMode:o.sampleMode??'SPLIT',symbol,id,frame:effectiveFrame,version:STRATEGY_VERSION,source:feed.source,session:feed.sessionDate,fetchedAt:feed.fetchedAt,bars:daily.length,first:day(daily[0].time),last:day(daily.at(-1)!.time),splitDate:o.sampleMode==='EXPLORE'?'':day(daily[split].time),setupBars,triggerBars,train,test,full,folds,costStress:o.stressCosts?evaluate(o.sampleMode==='EXPLORE'?begin:split,end,true):null,sampleEnough:test.metrics.trades>=o.minTestTrades,positiveFolds:folds.filter(x=>x.metrics.trades>0&&x.metrics.netReturnPct>0).length,nonemptyFolds:folds.filter(x=>x.metrics.trades>0).length,currentMatch:ruleMembershipAt(ctx,end,id,effectiveFrame).buy,currentTrigger:signals.get(end)?.buy??false,notes:[...(o.sampleMode==='EXPLORE'?['KHẢO SÁT TOÀN KỲ: train/test cùng là toàn kỳ để đọc từng lệnh ít mẫu. Không có ngoài mẫu, không dùng kết quả này làm xác nhận chiến thuật.']:[]),...(o.config.exitPlan?[exitDescription(o.config.exitPlan)]:[]),`Quan sát cuối cửa sổ: ${ruleMembershipAt(ctx,end,id,effectiveFrame).reason}`,`Entry/exit: ${id}, ${effectiveFrame}, ${STRATEGY_VERSION}; ${id==='VSA_TEST'?'VSA: test cung tại hỗ trợ, xác nhận trong 3 phiên; SL đáy test, thoát khi đóng dưới đáy 10 phiên trước hoặc maxHold':id==='QUIET_RANGE'||id==='QUIET_FIB'?'QB-1: chuỗi RVOL thấp + nền giữ vùng → vượt đỉnh chính nền đó/RVOL≥1.3 trong10 phiên; giữ SL gốc, thoát2 nến mấtMA20/maxHold; Scanner ticket là lớp riêng':id==='RISING_BASE'?'RB-1: nền nhích lên → vượt đỉnh nền/RVOL1.3 trong10 nến; stop đáy giữ gốc, thoát2 nến mấtMA20/maxHold; TP của Scanner là lớp kế hoạch riêng':id==='WYCKOFF_DRYUP'?'WD-1: nền đáy/vol co → vượt đỉnh phản ứng3, RVOL≥1.2 trong10 nến, giữ biên gốc; thoát mất đáy10 trước/SL/maxHold':SMART_WATCH.has(id)?'membership chuẩn bị không là entry, chờ breakout6/RVOL trong10 nến':'cùng hàm quy tắc với live snapshot'}.`,'Tín hiệu sau close → open phiên kế; SL gốc/rule exit/maxHold, phí/thuế/slippage/settlement/lô100 theo cấu hình. Stop SIGNAL dùng mốc tín hiệu, thiếu thì fixed%; gap dưới stop không mua.','Các giai đoạn test là fixed-rule chronological slices, không tối ưu tham số; không gọi đây là walk-forward optimization. Mỗi đoạn khởi tạo vốn/vị thế riêng.','Vị thế đang mở cuối đoạn được mark-to-close và không ép bán. Win rate chỉ tính lệnh đóng; return có unrealized PnL; luôn xem số lệnh và trạng thái vị thế.','Danh sách hiện tại được chọn trước backtest: có selection/survivorship bias; xếp hạng chỉ dùng train, test để báo cáo.','Giá điều chỉnh có thể được sửa hồi tố. Chưa mô hình đầy đủ trần/sàn, queue khớp lệnh, tác động thị trường; đây là từng tài khoản riêng, không phải portfolio.']};
  if(onResult)onResult(result);else results.push(result);
  onProgress?.(trial+1,o.ids.length);
 }return results;
}
export type StrategyRank='winRate'|'wilsonLow'|'netReturnPct'|'meanTradePct'|'maxDrawdownPct'|'profitFactor';
export function rankStrategies(rows:StrategyResult[],key:StrategyRank='wilsonLow',minTrades=20){return [...rows].sort((a,b)=>{
 const am=a.train.metrics,bm=b.train.metrics,ae=am.trades>=minTrades,be=bm.trades>=minTrades;if(ae!==be)return ae?-1:1;
 const av=key==='meanTradePct'?a.train.meanTradePct:am[key],bv=key==='meanTradePct'?b.train.meanTradePct:bm[key];if(av==null||!Number.isFinite(av))return bv==null||!Number.isFinite(bv)?a.symbol.localeCompare(b.symbol):1;if(bv==null||!Number.isFinite(bv))return -1;return bv-av||bm.trades-am.trades||a.symbol.localeCompare(b.symbol)||a.id.localeCompare(b.id);
 });}
/** Stable data-aware signature; provider refresh time alone is insufficient. */
export function feedFingerprint(f:Feed|undefined){if(!f)return 'missing';let h=2166136261;for(const b of f.candles)for(const v of [b.time,b.open,b.high,b.low,b.close,b.volume])for(const ch of String(v)+','){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return `${f.source}:${f.candles.length}:closed${closedDaily(f.candles,f.fetchedAt).length}:${h>>>0}`;}
export function strategyCacheKey(symbol:string,f:Feed,bm:Feed|undefined,s:Settings,o:StrategyOptions){return JSON.stringify({engine:STRATEGY_VERSION,diagnostics:4,exitVersion:'EXIT-1',symbol,prices:feedFingerprint(f),benchmark:feedFingerprint(bm),o,s:{strategyLeads:s.strategyLeads??'all',smcSwingPct:smcSwingPercent(s),tenkanPeriod:s.tenkanPeriod,kijunPeriod:s.kijunPeriod,spanBPeriod:s.spanBPeriod,displacement:s.displacement,dgTolerance:s.dgTolerance,minPrice:s.minPrice,minVol:s.minVol,minValue:s.minValue}});}
export function compactResult(r:StrategyResult):StrategyResult{const compact=(s:Segment)=>({...s,trades:[],exitLegs:[]});return {...r,full:compact(r.full),train:compact(r.train),test:compact(r.test),folds:r.folds.map(compact),costStress:r.costStress?compact(r.costStress):null};}

const evidenceLabels = {
 EXPLORE:'KHẢO SÁT · CHƯA NGOÀI MẪU', SMALL:'MẪU NHỎ', NEGATIVE:'ÂM / CHƯA CÓ LỢI THẾ SAU PHÍ',
 UNSTABLE:'CHƯA ỔN ĐỊNH / NHẠY CHI PHÍ', POSITIVE:'DƯƠNG TRÊN TEST'
}
export function evidenceCode(r:StrategyResult,minTrades=20):keyof typeof evidenceLabels {
 if(r.sampleMode==='EXPLORE'||r.notes.some(n=>n.startsWith('KHẢO SÁT TOÀN KỲ')))return 'EXPLORE'
 if(r.test.metrics.trades<minTrades)return 'SMALL'
 if(r.test.metrics.netReturnPct<=0||r.test.meanTradePct==null||r.test.meanTradePct<=0)return 'NEGATIVE'
 if(r.nonemptyFolds<2||r.positiveFolds<2||(r.costStress&&r.costStress.metrics.netReturnPct<=0))return 'UNSTABLE'
 return 'POSITIVE'
}
export function evidenceStatus(r:StrategyResult,minTrades=20){return evidenceLabels[evidenceCode(r,minTrades)]}

/** Fixed, predeclared ablation. No parameter search or winner selection. */
export function runAblation(symbol:string,feed:Feed,benchmark:Feed|undefined,s:Settings,o:StrategyOptions){return (['BASE','CMF','RS','CMF_RS'] as const).map(gateVariant=>{const r=runStrategySymbol(symbol,feed,benchmark,s,{...o,sampleMode:'SPLIT',gateVariant,ids:['MA_FAST'],frame:'D',stressCosts:false})[0];return {gate:gateVariant,development:r.train.metrics,developmentMean:r.train.meanTradePct,first:r.train.first,last:r.train.last,split:r.splitDate,holdoutEnd:r.test.last};});}
