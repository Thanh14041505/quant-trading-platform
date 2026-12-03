import type {Feed} from '../model';
import type {LedgerRun,Observation} from './engine';
import {forwardOutcome,vnToday} from './engine';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
export const COHORT_VERSION='COHORT-1';
export type SelectionSource='FOCUS'|'BUY_NOW'|'PROBE';
export const SELECTION_NAMES:Record<SelectionSource,string>={FOCUS:'Ưu tiên theo dõi',BUY_NOW:'Có thể mua',PROBE:'Thăm dò'};
export interface CohortConfig {window:5|10|20;limit:30|40|50;retention:20|40|60|120;phase:'ALL'|'CLOSED'|'EARLY'}
export const cohortDefaults:CohortConfig={window:10,limit:50,retention:60,phase:'ALL'};
export function validCohortConfig(v:any):v is CohortConfig{return !!v&&[5,10,20].includes(v.window)&&[30,40,50].includes(v.limit)&&[20,40,60,120].includes(v.retention)&&['ALL','CLOSED','EARLY'].includes(v.phase);}
interface Recorded {run:LedgerRun;row:Observation}
const compatible=(run:LedgerRun)=>['DESK-8','DESK-9','DESK-10','DESK-11'].includes(run.version)&&!(run as LedgerRun&{origin?:string}).origin;
export function selectionSources(row:Observation):SelectionSource[]{
 const sources=new Set<SelectionSource>(row.selectionSources??[]);
 if(row.decision==='BUY_NOW')sources.add('BUY_NOW');if(row.decision==='PROBE')sources.add('PROBE');
 if(row.focusRank!=null&&row.focusRank>0)sources.add('FOCUS');
 return [...sources];
}
const median=(a:number[])=>{if(!a.length)return null;const s=[...a].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
const fresh=(x:Recorded)=>x.row.session===x.run.observedDate&&!x.row.missing&&x.row.issue!=='DATA';
function scoreDate(x:Recorded){if(x.row.scoreAvailable===false||x.row.scoreVersion&&x.row.scoreVersion!=='STRENGTH-1')return null;return x.row.scoreSession??(x.run.phase==='CLOSED'?x.row.session:null);}
export interface CohortPrice {asOf:string|null;ret:number|null;benchmark:number|null;rs:number|null;drawdown:number|null;downside:number|null;reason:string}
export function cohortPrice(feed:Feed|undefined,benchmark:Feed|undefined,window:number):CohortPrice {
 const empty:CohortPrice={asOf:null,ret:null,benchmark:null,rs:null,drawdown:null,downside:null,reason:'Chưa đủ giá/benchmark cùng phiên.'};
 if(!feed||!benchmark||/DEMO/i.test(feed.source)!==/DEMO/i.test(benchmark.source))return empty;
 const c=closedDaily(feed.candles,feed.fetchedAt),bm=closedDaily(benchmark.candles,benchmark.fetchedAt),w=bm.slice(-window-1);
 if(w.length!==window+1||!c.length)return empty;
 const asOf=day(w.at(-1)!.time);if(day(c.at(-1)!.time)!==asOf)return {...empty,asOf,reason:'Phiên chốt mã và VNINDEX không khớp, không forward-fill.'};
 const byDay=new Map(c.map(b=>[day(b.time),b])),stocks=w.map(b=>byDay.get(day(b.time)));
 if(stocks.some(b=>!b))return {...empty,asOf,reason:'Thiếu ít nhất một phiên trong cửa sổ chung; không nội suy.'};
 if(stocks.some(b=>!(b!.volume>0)))return {...empty,asOf,reason:'Có phiên không có khối lượng; không dùng giá đứng yên để kết luận giữ giá tốt.'};
 const prices=stocks.map(b=>b!.close),ret=(prices.at(-1)!/prices[0]-1)*100,market=(w.at(-1)!.close/w[0].close-1)*100;
 let peak=prices[0],drawdown=0,stockDown=0,indexDown=0;
 for(let i=1;i<prices.length;i++){peak=Math.max(peak,prices[i]);drawdown=Math.max(drawdown,(1-prices[i]/peak)*100);const m=w[i].close/w[i-1].close-1;if(m<0){indexDown-=m;stockDown+=Math.max(0,1-prices[i]/prices[i-1]);}}
 return {asOf,ret,benchmark:market,rs:((1+ret/100)/(1+market/100)-1)*100,drawdown,downside:indexDown>0?stockDown/indexDown:null,reason:'Lợi suất giá điều chỉnh và MDD trên cửa sổ phiên chung, không phải hiệu quả lệnh.'};
}
export interface CohortRow {
 symbol:string;first:Recorded;lastSelected:Recorded;latest:Recorded;sourceHistory:SelectionSource[];selectedNow:SelectionSource[];visits:number;
 scoreNow:number|null;scoreSession:string|null;median:number|null;samples:number;coverage:number;enough:boolean;scoreDelta:number|null;price:CohortPrice;series:{session:string;score:number;observedDate:string;phase:string}[];
 state:'SELECTED'|'RETAINED_STRONG'|'RETAINED'|'MISSING'|'OUT_OF_SCOPE'|'STALE';reason:string;value20:number;
}
export function buildCohort(runs:LedgerRun[],feeds:Record<string,Feed>,config:CohortConfig,mode:string,now=Date.now()){
 if(!validCohortConfig(config))throw Error('Cấu hình theo dõi không hợp lệ.');
 const today=vnToday(now),valid=runs.filter(r=>compatible(r)&&r.mode===mode&&r.observedDate<=today&&(config.phase==='ALL'||r.phase===config.phase)).sort((a,b)=>a.observedAt-b.observedAt),latestRun=valid.at(-1);
 const bm=feeds.VNINDEX,calendar=bm?closedDaily(bm.candles,bm.fetchedAt).map(b=>day(b.time)).filter(d=>d<=today):[];
 const dates=calendar.length?calendar:[...new Set(valid.map(r=>r.observedDate))].sort(),windowDates=new Set(dates.slice(-config.window)),cutoff=dates[Math.max(0,dates.length-config.retention)]??today;
 const history=new Map<string,Recorded[]>(),candidates=new Map<string,Recorded[]>(),allSelections:Recorded[]=[],seenSelections=new Set<string>();
 for(const run of valid)for(const row of run.rows){
  const x={run,row};history.set(row.symbol,[...(history.get(row.symbol)??[]),x]);
  const sources=selectionSources(row);if(!sources.length||!fresh(x)||run.observedDate<cutoff)continue;
  const id=[run.observedDate,run.phase,row.symbol,...sources.slice().sort()].join(':');if(seenSelections.has(id))continue;seenSelections.add(id);
  candidates.set(row.symbol,[...(candidates.get(row.symbol)??[]),x]);allSelections.push(x);
 }
 const rows:CohortRow[]=[];
 for(const [symbol,selections] of candidates){
  const observations=history.get(symbol)??[],latest=observations.at(-1)!,first=selections[0],lastSelected=selections.at(-1)!,scores=new Map<string,Recorded>();
  for(const x of observations){const date=scoreDate(x);if(!date||!windowDates.has(date))continue;const old=scores.get(date),canonical=x.run.phase==='CLOSED'&&x.run.observedDate===date,oldCanonical=old?.run.phase==='CLOSED'&&old.run.observedDate===date;if(!old||canonical&&!oldCanonical)scores.set(date,x);}
  const ordered=[...scores].sort(([a],[b])=>a.localeCompare(b)),points=ordered.map(([,x])=>x.row.score),m=median(points),samples=points.length,enough=samples>=Math.min(config.window,Math.max(3,Math.ceil(config.window/2))),latestDate=scoreDate(latest),scoreNow=latestDate?latest.row.score:null;
  const latestMember=latestRun?.rows.find(r=>r.symbol===symbol),inScope=latestRun?.scope.includes(symbol),goodNow=!!latestMember&&latestMember.session===latestRun!.observedDate&&!latestMember.missing&&latestMember.issue!=='DATA';
  const selectedNow=goodNow?selectionSources(latestMember!):[],state:CohortRow['state']=!inScope?'OUT_OF_SCOPE':!latestMember||latestMember.missing||latestMember.issue==='DATA'?'MISSING':!goodNow?'STALE':selectedNow.length?'SELECTED':scoreNow!=null&&scoreNow>=70?'RETAINED_STRONG':'RETAINED';
  const reason=state==='SELECTED'?'Có trong nhóm lựa chọn tại lượt ghi gần nhất.':state==='RETAINED_STRONG'?'Không còn nhóm lựa chọn ở lượt gần nhất, nhưng điểm CP còn≥70; không tự kết luận suy yếu.':state==='RETAINED'?'Không còn nhóm lựa chọn tại lượt ghi gần nhất; giữ theo dõi, đọc điểm/RS/MDD để đánh giá riêng.':state==='OUT_OF_SCOPE'?'Ngoài danh sách scan của lượt gần nhất; giữ lịch sử, không suy ra yếu.':state==='MISSING'?'Lượt gần nhất thiếu kết quả/dữ liệu của mã; không coi là tín hiệu bán.':'Giá/lượt ghi gần nhất chưa cùng phiên; cần scan dữ liệu mới.';
  const c=feeds[symbol]?.candles??[],value20=c.length>=20?c.slice(-20).reduce((s,b)=>s+b.close*b.volume,0)/20:0;
  rows.push({symbol,first,lastSelected,latest,sourceHistory:[...new Set(selections.flatMap(x=>selectionSources(x.row)))],selectedNow,visits:new Set(selections.map(x=>x.run.observedDate)).size,scoreNow,scoreSession:latestDate,median:m,samples,coverage:samples/config.window*100,enough,scoreDelta:points.length>=2?points.at(-1)!-points[0]:null,price:cohortPrice(feeds[symbol],bm,config.window),state,reason,value20,series:ordered.map(([session,x])=>({session,score:x.row.score,observedDate:x.run.observedDate,phase:x.run.phase}))});
 }
 rows.sort((a,b)=>Number(b.enough)-Number(a.enough)||(b.median??-1)-(a.median??-1)||(b.price.rs??-Infinity)-(a.price.rs??-Infinity)||(a.price.drawdown??Infinity)-(b.price.drawdown??Infinity)||b.value20-a.value20||a.symbol.localeCompare(b.symbol));
 return {version:COHORT_VERSION,rows,visible:rows.slice(0,config.limit),overflow:rows.slice(config.limit),allSelections,latestRun,cutoff,asOf:dates.at(-1)??null,legacyFocusMissing:valid.some(r=>r.version==='DESK-8'),pendingCoverage:rows.filter(r=>!r.enough).length};
}
export function cohortOutcomes(selections:Recorded[],feeds:Record<string,Feed>,horizon:5|10|20,phase:'ALL'|'CLOSED'|'EARLY'='CLOSED'){
 const bm=feeds.VNINDEX,calendar=bm?closedDaily(bm.candles,bm.fetchedAt):[],groups=['ALL','FOCUS','BUY_NOW','PROBE'] as const;
 return groups.map(source=>{
  const unique=new Map<string,Recorded>();
  for(const x of selections){if(phase!=='ALL'&&x.run.phase!==phase||source!=='ALL'&&!selectionSources(x.row).includes(source))continue;const id=[x.run.observedDate,x.run.phase,x.row.symbol].join(':');if(!unique.has(id))unique.set(id,x);}
  const values:NonNullable<ReturnType<typeof forwardOutcome>>[]=[];let pending=0,missing=0;
  for(const x of unique.values()){
   if(!bm||/DEMO/i.test(bm.source)!==(x.run.mode==='demo')){missing++;continue;}
   const expected=calendar.filter(b=>day(b.time)>x.run.observedDate).slice(0,horizon);if(expected.length<horizon){pending++;continue;}
   const f=feeds[x.row.symbol],c=f?closedDaily(f.candles,f.fetchedAt):[],own=new Map(c.map(b=>[day(b.time),b])),next=c.filter(b=>day(b.time)>x.run.observedDate).slice(0,horizon);
   if(expected.some((b,i)=>!own.has(day(b.time))||!(own.get(day(b.time))!.volume>0)||!next[i]||day(next[i].time)!==day(b.time))){missing++;continue;}
   const out=forwardOutcome(x.run,x.row,f,bm,horizon);if(out)values.push(out);else missing++;
  }
  const avg=(key:'returnPct'|'mfe'|'mae'|'excess')=>{const v=values.map(r=>r[key]).filter((n):n is number=>n!=null);return v.length?v.reduce((s,v)=>s+v,0)/v.length:null;};
  return {source,total:unique.size,symbols:new Set([...unique.values()].map(x=>x.row.symbol)).size,matured:values.length,pending,missing,mean:avg('returnPct'),excess:avg('excess'),mfe:avg('mfe'),mae:avg('mae'),positivePct:values.length?values.filter(v=>v.returnPct>0).length/values.length*100:null};
 });
}
