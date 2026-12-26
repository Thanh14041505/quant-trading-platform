import type {Analysis,Feed,Settings} from '../model';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {EXACT_SMART_PRESETS,D_ONLY_SMART,type SmartFrame,type SmartId} from '../smart-filters';
import {STRATEGY_VERSION} from './rules';
import {evidenceCode,evidenceStatus,feedFingerprint,runStrategySymbol,strategyDefaults,type StrategyResult} from './backtest';
import {strategyKey as settingsKey} from '../desk/settings-key';

export const profileKey=(s:Settings,mode:string)=>JSON.stringify(['PROFILE-1',STRATEGY_VERSION,mode,settingsKey(s)]);
export const profileIds=(frame:SmartFrame)=>EXACT_SMART_PRESETS.map(p=>p.id).filter(id=>
  frame==='D'||(!D_ONLY_SMART.has(id)&&!id.startsWith('DG_')));
export const profileTrials=profileIds('D').length+profileIds('W').length;

export function studyCutoff(benchmark:Feed){
  const last=closedDaily(benchmark.candles,benchmark.fetchedAt).at(-2);
  if(!last)throw Error('Cần ít nhất hai phiên VNINDEX đã chốt.');
  return day(last.time);
}
export function prefix(f:Feed,cut:string,start?:string):Feed|null {
  const candles=closedDaily(f.candles,f.fetchedAt).filter(b=>{
    const d=day(b.time);return d<=cut && (!start||d>=start);
  });
  if(!candles.length||day(candles.at(-1)!.time)!==cut)return null;
  return {candles,source:f.source,fetchedAt:f.fetchedAt,sessionDate:cut,cached:true};
}
export function summarizeRule(r:StrategyResult,min:number){
  return {id:r.id,frame:r.frame,trainTrades:r.train.metrics.trades,trainMean:r.train.meanTradePct,
    trainReturn:r.train.metrics.netReturnPct,trades:r.test.metrics.trades,mean:r.test.meanTradePct,
    net:r.test.metrics.netReturnPct,dd:r.test.metrics.maxDrawdownPct,win:r.test.metrics.winRate,
    positiveFolds:r.positiveFolds,nonemptyFolds:r.nonemptyFolds,stress:r.costStress?.metrics.netReturnPct??null,
    evidenceCode:evidenceCode(r,min),evidence:evidenceStatus(r,min),firstTest:r.splitDate,triggerBars:r.triggerBars};
}
// Older IndexedDB profiles only carry the translated status.
export type RuleProfile=Omit<ReturnType<typeof summarizeRule>,'evidenceCode'>&{evidenceCode?:ReturnType<typeof evidenceCode>};
export function developmentPick(rows:RuleProfile[],min:number) {
  return rows.filter(r=>r.trainTrades>=min && r.trainReturn>0 && (r.trainMean??0)>0)
    .sort((a,b)=>b.trainMean!-a.trainMean!||b.trainTrades-a.trainTrades||a.id.localeCompare(b.id)||a.frame.localeCompare(b.frame))[0]??null;
}
export interface SymbolProfile {
  diagnostics?:ReturnType<typeof import('./trial-diagnostics').trialDiagnostics>;
  key:string;symbol:string;cut:string;source:string;benchmarkSource:string;first:string;bmFirst:string;
  stamp:string;bmStamp:string;updated:number;sourceAt:number;min:number;rows:RuleProfile[];pick:{id:SmartId;frame:SmartFrame}|null;
}
export function studySymbol(symbol:string,feed:Feed,benchmark:Feed,s:Settings,mode:string,cut:string,old?:SymbolProfile,
  progress?:(done:number,total:number)=>void,onTrain?:(curve:import('../backtest').EquityPoint[])=>void):SymbolProfile {
  const f=prefix(feed,cut),bm=prefix(benchmark,cut);
  if(!f||!bm)throw Error('Thiếu giá đúng ngày chốt nghiên cứu của mã hoặc VNINDEX.');
  if([f,bm].some(v=>/demo/i.test(v.source)!==(mode==='demo')))throw Error('Nguồn giá khác chế độ thực/demo.');
  const key=profileKey(s,mode),stamp=feedFingerprint(f),bmStamp=feedFingerprint(bm);
  if(old?.key===key && old.symbol===symbol && old.cut===cut && old.stamp===stamp && old.bmStamp===bmStamp)return old;
  const options=strategyDefaults(s),rows:RuleProfile[]=[];
  for(const frame of ['D','W'] as const){
    const done=rows.length;
    runStrategySymbol(symbol,f,bm,s,{...options,sampleMode:'SPLIT',frame,ids:profileIds(frame)},
      n=>progress?.(done+n,profileTrials),r=>rows.push(summarizeRule(r,options.minTestTrades)),undefined,onTrain);
  }
  const winner=developmentPick(rows,options.minTestTrades);
  return {key,symbol,cut,source:f.source,benchmarkSource:bm.source,first:day(f.candles[0].time),bmFirst:day(bm.candles[0].time),
    stamp,bmStamp,updated:Date.now(),sourceAt:Math.max(feed.fetchedAt,benchmark.fetchedAt),min:options.minTestTrades,rows,
    pick:winner?{id:winner.id,frame:winner.frame}:null};
}
const stamps=new WeakMap<Feed,Map<string,string>>();
function currentStamp(f:Feed,cut:string,first:string){
  let cache=stamps.get(f);if(!cache){cache=new Map();stamps.set(f,cache);}
  const key=cut+'/'+first;
  if(!cache.has(key)){const range=prefix(f,cut,first);cache.set(key,range?feedFingerprint(range):'');}
  return cache.get(key);
}
export function profileMatch(a:Analysis,p:SymbolProfile|undefined,bm:Feed|undefined,key:string,settingsMatch=true){
  if(!settingsMatch)return {note:'Đang chờ Scanner phân tích đúng cấu hình.'};
  if(!p||p.key!==key||p.symbol!==a.row.symbol||!bm)return {note:'Chưa có hồ sơ đúng cấu hình.'};
  if(a.feed.sessionDate<=p.cut || currentStamp(a.feed,p.cut,p.first)!==p.stamp ||
     currentStamp(bm,p.cut,p.bmFirst)!==p.bmStamp)return {note:'Ngày hoặc dữ liệu lịch sử khác hồ sơ. Cần chạy lại.'};
  const row=p.rows.find(r=>r.id===p.pick?.id && r.frame===p.pick.frame);
  if(!row)return {note:'Chưa có rule đủ mẫu và dương ở kỳ chọn.'};
  const signal=a.smartSnapshot?.reads[row.frame][row.id];
  const matched=!!signal?.ready && signal.trigger && !!signal.timing.signalDate && signal.timing.signalDate>p.cut && signal.timing.signalDate<=a.feed.sessionDate;
  return {row,matched,alert:matched && (row.evidenceCode?row.evidenceCode==='POSITIVE':['ỨNG VIÊN KIỂM TRA THÊM','DƯƠNG TRÊN TEST'].includes(row.evidence)),
    note:matched?'Đúng trigger sau kỳ nghiên cứu':'Chờ đúng trigger sau kỳ nghiên cứu'};
}
