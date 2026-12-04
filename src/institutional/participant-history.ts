import {isIsoDay} from '../hold/catalog.mjs';
import type {Feed} from '../model';
import {closedChartFrame} from '../quant/chart-structure';
import {vnDateFromUnix} from '../quant/dates';

export const PARTICIPANT_PERIODS = [1, 5, 10, 20] as const;
export type ParticipantPeriod = typeof PARTICIPANT_PERIODS[number];
export type ParticipantActor = 'foreign' | 'proprietary';
export type ParticipantGroup = 'BOTH_BUY' | 'BOTH_SELL' | 'FOREIGN_BUY_PROPRIETARY_SELL'
  | 'FOREIGN_SELL_PROPRIETARY_BUY' | 'ZERO_AXIS' | 'UNKNOWN';

const GROUPS: readonly ParticipantGroup[] = [
  'BOTH_BUY', 'FOREIGN_BUY_PROPRIETARY_SELL', 'FOREIGN_SELL_PROPRIETARY_BUY', 'BOTH_SELL', 'ZERO_AXIS', 'UNKNOWN',
];

export interface ParticipantProvenance {
  source: string;
  fetchedAt?: number | null;
  publishedAt?: number | null;
}

export interface ParticipantHistoryRow {
  symbol: string;
  date: string;
  f: number | null;
  p: number | null;
  fSource?: ParticipantProvenance | null;
  pSource?: ParticipantProvenance | null;
}

export interface ParticipantIndustry {id:string; name:string}

export interface ParticipantActorWindow {
  /** Full requested name-session grid. A hole on either side is never filled with zero. */
  net: number | null;
  observedNet: number | null;
  covered: number;
  /** Reported observations carrying per-row source metadata. Legacy snapshots can have fewer. */
  sourceCovered: number;
  expected: number;
  latest: string | null;
  latestSource: ParticipantProvenance | null;
  buy: number;
  sell: number;
  zero: number;
  status: 'COMPLETE' | 'PARTIAL' | 'MISSING' | 'NO_CALENDAR';
  previousNet: number | null;
  previousCovered: number;
  previousSourceCovered: number;
  change: number | null;
  changeCurrentNet: number | null;
  changePreviousNet: number | null;
  matchedMembers: number;
}

export interface ParticipantSubjectWindow {
  foreign: ParticipantActorWindow;
  proprietary: ParticipantActorWindow;
  group: ParticipantGroup;
  previousGroup: ParticipantGroup;
  groupChanged: boolean | null;
}

export interface ParticipantSubject {
  symbols: string[];
  windows: Record<ParticipantPeriod, ParticipantSubjectWindow>;
}

export interface ParticipantSymbol extends ParticipantSubject {
  symbol: string;
  industry: ParticipantIndustry | null;
}

export interface ParticipantSector extends ParticipantSubject, ParticipantIndustry {}

export interface ParticipantRank {
  /** The symbol for a stock ranking, industry id for an industry ranking. */
  symbol: string;
  net: number;
  rank: number;
}

export interface ParticipantRankChange {
  symbol: string;
  currentNet: number;
  previousNet: number;
  currentRank: number;
  previousRank: number;
  /** Positive means the signed net-buy rank improved in the identical comparison cohort. */
  delta: number;
}

export interface ParticipantRankings {
  buyers: ParticipantRank[];
  sellers: ParticipantRank[];
  changes: ParticipantRankChange[];
  currentEligible: number;
  matched: number;
}

export interface ParticipantGroupSummary {
  group: ParticipantGroup;
  count: number;
  symbols: string[];
  entered: string[];
  exited: string[];
}

export interface ParticipantHistoryWindow {
  dates: string[];
  previousDates: string[];
  groups: ParticipantGroupSummary[];
  rankings: Record<ParticipantActor, ParticipantRankings>;
  sectorRankings: Record<ParticipantActor, ParticipantRankings>;
}

export interface ParticipantHistory {
  status: 'READY' | 'NO_CALENDAR' | 'EMPTY_SCOPE';
  asOf: string | null;
  requestedAsOf: string | null;
  scope: ParticipantSubject;
  bySymbol: Record<string, ParticipantSymbol>;
  sectors: ParticipantSector[];
  windows: Record<ParticipantPeriod, ParticipantHistoryWindow>;
}

export interface ParticipantHistoryInput {
  rows: readonly ParticipantHistoryRow[];
  symbols: readonly string[];
  calendar: readonly string[];
  asOf?: string | null;
  industries?: Record<string, ParticipantIndustry | null | undefined>;
}

interface Observation { value:number; provenance:ParticipantProvenance|null }
type Cells = {f?:Observation|null; p?:Observation|null};
type ActorKey = 'f' | 'p';
type ObservationBook = Map<string, Cells>;
interface Latest { date:string; provenance:ParticipantProvenance|null }
interface Totals { value:number; covered:number; sourceCovered:number; buy:number; sell:number; zero:number }
interface SessionWindows { dates:string[]; previousDates:string[] }

function finite(value:number|undefined|null):value is number {
  return typeof value==='number'&&Number.isFinite(value);
}

function orderedDates(dates:readonly string[]):string[] {
  return [...new Set(dates.filter(isIsoDay))].sort();
}

export function participantCalendar(benchmark?:Feed,clock=benchmark?.fetchedAt):string[] {
  if(!benchmark||clock==null||!Number.isFinite(clock)||!Number.isFinite(benchmark.fetchedAt)
    ||/DEMO/i.test(benchmark.source)||benchmark.frequency&&!/^(?:D1?|1D)$/i.test(benchmark.frequency))return [];
  const asOf=Math.min(clock,benchmark.fetchedAt);
  const {bars}=closedChartFrame(benchmark.candles,'D',asOf);
  return orderedDates(bars.map(bar=>vnDateFromUnix(bar.time)));
}

function periods<T>(compute:(period:ParticipantPeriod)=>T):Record<ParticipantPeriod,T> {
  return {1:compute(1),5:compute(5),10:compute(10),20:compute(20)};
}

function detectedSource(source?:ParticipantProvenance|null):ParticipantProvenance|null {
  if(!source?.source)return null;
  return {source:source.source,
    fetchedAt:finite(source.fetchedAt)&&source.fetchedAt>0?source.fetchedAt:null,
    publishedAt:finite(source.publishedAt)&&source.publishedAt>0?source.publishedAt:null};
}

function newerSource(a:ParticipantProvenance|null,b:ParticipantProvenance|null):ParticipantProvenance|null {
  if(!a)return b;
  if(!b)return a;
  const delta=(b.fetchedAt??0)-(a.fetchedAt??0);
  if(delta!==0)return delta>0?b:a;
  const publication=(b.publishedAt??0)-(a.publishedAt??0);
  if(publication!==0)return publication>0?b:a;
  return a.source.localeCompare(b.source)<=0?a:b;
}

function mergeCell(
  previous:Observation|null|undefined,value:number|null,source?:ParticipantProvenance|null,
):Observation|null|undefined {
  if(!finite(value))return previous;
  if(previous===null||previous&&previous.value!==value)return null;
  return {value:value===0?0:value,provenance:newerSource(previous?.provenance??null,detectedSource(source))};
}

function observationBooks(rows:readonly ParticipantHistoryRow[],symbols:readonly string[],dates:string[]) {
  const bySymbol=new Map<string,ObservationBook>(symbols.map(symbol=>[symbol,new Map()]));
  const marketDays=new Set(dates);
  for(const row of rows){
    if(!marketDays.has(row.date))continue;
    const book=bySymbol.get(row.symbol.trim().toUpperCase());
    if(!book)continue;
    const previous=book.get(row.date);
    book.set(row.date,{f:mergeCell(previous?.f,row.f,row.fSource),p:mergeCell(previous?.p,row.p,row.pSource)});
  }
  return bySymbol;
}

function latestObservation(book:ObservationBook,actor:ActorKey):Latest|null {
  let latest:Latest|null=null;
  for(const [date,day] of book){
    const read=day[actor];
    if(read&&(latest===null||date>latest.date))latest={date,provenance:read.provenance};
  }
  return latest;
}

function totals(book:ObservationBook, dates:string[], actor:ActorKey):Totals {
  let value=0,covered=0,sourceCovered=0,buy=0,sell=0,zero=0;
  for(const date of dates){
    const read=book.get(date)?.[actor];
    if(!read)continue;
    value+=read.value;
    covered++;
    if(read.provenance)sourceCovered++;
    if(read.value>0)buy++;
    else if(read.value<0)sell++;
    else zero++;
  }
  return {value,covered,sourceCovered,buy,sell,zero};
}

function strictNet(read:Totals,expected:number,calendarReady:boolean) {
  return calendarReady&&expected>0&&read.covered===expected&&finite(read.value)?read.value:null;
}

function group(foreign:number|null,proprietary:number|null):ParticipantGroup {
  if(foreign===null||proprietary===null)return 'UNKNOWN';
  if(foreign===0||proprietary===0)return 'ZERO_AXIS';
  if(foreign>0)return proprietary>0?'BOTH_BUY':'FOREIGN_BUY_PROPRIETARY_SELL';
  return proprietary<0?'BOTH_SELL':'FOREIGN_SELL_PROPRIETARY_BUY';
}

function subjectWindow(foreign:ParticipantActorWindow,proprietary:ParticipantActorWindow):ParticipantSubjectWindow {
  const current=group(foreign.net,proprietary.net),previous=group(foreign.previousNet,proprietary.previousNet);
  return {foreign,proprietary,group:current,previousGroup:previous,
    groupChanged:current==='UNKNOWN'||previous==='UNKNOWN'?null:current!==previous};
}

function memberWindow(book:ObservationBook,actor:ActorKey,period:ParticipantPeriod,session:SessionWindows,latest:Latest|null):ParticipantActorWindow {
  const total=totals(book,session.dates,actor),previous=totals(book,session.previousDates,actor);
  const ready=session.dates.length===period,prevReady=session.previousDates.length===period;
  const net=strictNet(total,period,ready),previousNet=strictNet(previous,period,prevReady);
  const change=net!==null&&previousNet!==null&&finite(net-previousNet)?net-previousNet:null;
  return {net,observedNet:total.covered&&finite(total.value)?total.value:null,covered:total.covered,sourceCovered:total.sourceCovered,expected:period,
    latest:latest?.date??null,latestSource:latest?.provenance??null,buy:total.buy,sell:total.sell,zero:total.zero,
    status:!ready?'NO_CALENDAR':net!==null?'COMPLETE':total.covered?'PARTIAL':'MISSING',
    previousNet,previousCovered:previous.covered,previousSourceCovered:previous.sourceCovered,change,changeCurrentNet:change!==null?net:null,
    changePreviousNet:change!==null?previousNet:null,matchedMembers:change===null?0:1};
}

function finiteOrNull(value:number):number|null {
  return finite(value)?value:null;
}

function combinedActor(rows:ParticipantActorWindow[],period:ParticipantPeriod,session:SessionWindows):ParticipantActorWindow {
  let observedNet=0,previousNet=0,covered=0,previousCovered=0,buy=0,sell=0,zero=0,matchedMembers=0;
  let sourceCovered=0,previousSourceCovered=0;
  let latest:string|null=null,latestSource:ParticipantProvenance|null=null,changeCurrent=0,changePrevious=0;
  let observationsFinite=true;
  for(const row of rows){
    if(row.covered>0&&row.observedNet===null)observationsFinite=false;
    observedNet+=row.observedNet??0;
    previousNet+=row.previousNet??0;
    covered+=row.covered;previousCovered+=row.previousCovered;buy+=row.buy;sell+=row.sell;zero+=row.zero;
    sourceCovered+=row.sourceCovered;previousSourceCovered+=row.previousSourceCovered;
    if(row.latest&&(latest===null||row.latest>=latest)){
      latestSource=row.latest> (latest??'')?row.latestSource:newerSource(latestSource,row.latestSource);
      latest=row.latest;
    }
    if(row.net!==null&&row.previousNet!==null){
      changeCurrent+=row.net;
      changePrevious+=row.previousNet;
      matchedMembers++;
    }
  }
  const expected=rows.length*period, ready=session.dates.length===period;
  const observation=covered&&observationsFinite?finiteOrNull(observedNet):null;
  const net=ready&&expected>0&&rows.every(row=>row.net!==null)?observation:null;
  const prior=session.previousDates.length===period&&expected>0&&rows.every(row=>row.previousNet!==null)
    ?finiteOrNull(previousNet):null;
  return {net,observedNet:observation,covered,sourceCovered,expected,latest,latestSource,buy,sell,zero,
    status:!ready?'NO_CALENDAR':net!==null?'COMPLETE':covered?'PARTIAL':'MISSING',
    previousNet:prior,previousCovered,previousSourceCovered,change:matchedMembers?finiteOrNull(changeCurrent-changePrevious):null,
    changeCurrentNet:matchedMembers?finiteOrNull(changeCurrent):null,
    changePreviousNet:matchedMembers?finiteOrNull(changePrevious):null,matchedMembers};
}

function aggregate(
  symbols:string[],bySymbol:Record<string,ParticipantSymbol>, sessions:Record<ParticipantPeriod,SessionWindows>,
):ParticipantSubject {
  return {symbols,windows:periods(period=>{
    const members=symbols.map(symbol=>bySymbol[symbol].windows[period]);
    return subjectWindow(combinedActor(members.map(row=>row.foreign),period,sessions[period]),
      combinedActor(members.map(row=>row.proprietary),period,sessions[period]));
  })};
}

function ranked(rows:{symbol:string;net:number}[],ascending=false):ParticipantRank[] {
  const ordered=[...rows].sort((a,b)=>(ascending?a.net-b.net:b.net-a.net)||a.symbol.localeCompare(b.symbol,'en'));
  let rank=0;
  return ordered.map((row,index)=>{
    if(!index||row.net!==ordered[index-1].net)rank=index+1;
    return {...row,rank};
  });
}

function rankings(
  rows:{symbol:string; subject:ParticipantSubjectWindow}[],actor:ParticipantActor,
):ParticipantRankings {
  const current:{symbol:string;net:number}[]=[], comparableNow:{symbol:string;net:number}[]=[], comparableBefore:{symbol:string;net:number}[]=[];
  for(const {symbol,subject} of rows){
    const {net,previousNet}=subject[actor];
    if(net===null)continue;
    current.push({symbol,net});
    if(previousNet!==null){comparableNow.push({symbol,net});comparableBefore.push({symbol,net:previousNet});}
  }
  const buyers=ranked(current.filter(row=>row.net>0)),sellers=ranked(current.filter(row=>row.net<0),true);
  const currentRanks=ranked(comparableNow),previousRanks=new Map(ranked(comparableBefore).map(row=>[row.symbol,row]));
  const changes=currentRanks.map(row=>{
    const old=previousRanks.get(row.symbol)!;
    return {symbol:row.symbol,currentNet:row.net,previousNet:old.net,currentRank:row.rank,previousRank:old.rank,delta:old.rank-row.rank};
  }).sort((a,b)=>b.delta-a.delta||a.currentRank-b.currentRank||a.symbol.localeCompare(b.symbol,'en'));
  return {buyers,sellers,changes,currentEligible:current.length,matched:comparableNow.length};
}

function groupSummaries(rows:{symbol:string;subject:ParticipantSubjectWindow}[]):ParticipantGroupSummary[] {
  return GROUPS.map(group=>{
    const symbols=rows.filter(row=>row.subject.group===group).map(row=>row.symbol);
    const entered=rows.filter(row=>row.subject.group===group&&row.subject.groupChanged).map(row=>row.symbol);
    const exited=rows.filter(row=>row.subject.previousGroup===group&&row.subject.groupChanged).map(row=>row.symbol);
    return {group,count:symbols.length,symbols,entered,exited};
  });
}

export function participantHistory({rows,symbols,calendar,asOf,industries={}}:ParticipantHistoryInput):ParticipantHistory {
  const names=[...new Set(symbols.map(symbol=>symbol.trim().toUpperCase()))]
    .filter(symbol=>symbol&&symbol!=='VNINDEX'&&symbol!=='VN30').sort();
  const dates=asOf!=null&&!isIsoDay(asOf)?[]:orderedDates(calendar).filter(date=>asOf==null||date<=asOf);
  const sessions=periods(period=>({dates:dates.slice(-period),previousDates:dates.slice(-2*period,-period)}));
  const books=observationBooks(rows,names,dates);
  const groups=new Map<string,ParticipantIndustry&{symbols:string[]}>();
  const bySymbol=Object.fromEntries(names.map(symbol=>{
    const book=books.get(symbol)!,f=latestObservation(book,'f'),p=latestObservation(book,'p');
    const industry=industries[symbol]??null;
    if(industry){
      const group=groups.get(industry.id);
      if(group)group.symbols.push(symbol);
      else groups.set(industry.id,{...industry,symbols:[symbol]});
    }
    const windows=periods(period=>subjectWindow(memberWindow(book,'f',period,sessions[period],f),
      memberWindow(book,'p',period,sessions[period],p)));
    return [symbol,{symbol,industry,symbols:[symbol],windows}];
  }));
  const scope=aggregate(names,bySymbol,sessions);
  const sectors=[...groups.values()].map(({id,name,symbols:members})=>({id,name,...aggregate(members,bySymbol,sessions)}))
    .sort((a,b)=>a.name.localeCompare(b.name,'vi')||a.id.localeCompare(b.id,'en'));
  const windows=periods(period=>{
    const members=names.map(symbol=>({symbol,subject:bySymbol[symbol].windows[period]}));
    const sectorMembers=sectors.map(sector=>({symbol:sector.id,subject:sector.windows[period]}));
    return {...sessions[period],groups:groupSummaries(members),
      rankings:{foreign:rankings(members,'foreign'),proprietary:rankings(members,'proprietary')},
      sectorRankings:{foreign:rankings(sectorMembers,'foreign'),proprietary:rankings(sectorMembers,'proprietary')}};
  });
  return {status:!dates.length?'NO_CALENDAR':!names.length?'EMPTY_SCOPE':'READY',asOf:dates.at(-1)??null,
    requestedAsOf:asOf??null,scope,bySymbol,sectors,windows};
}
