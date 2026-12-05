import type {Feed} from '../model';
import {sessionIndex, vnDateFromUnix} from '../quant/dates';
import {matchedMetric, matchedRows} from './matched-activity';
import {closedScanWindows} from './scan-relative';

const PERIOD = 5;
const EPSILON = 1e-9;
export const WAVE_RULES = {
  minMembers:3, coveragePct:70, priceBreadthPct:60, turnoverBreadthPct:50,
  relativePp:.5, accelerationPp:.25, turnoverGrowthPct:10, memberTurnoverGrowthPct:5,
  concentratedPct:60,
} as const;

export type SectorWavePhase = 'CONFIRMED' | 'FORMING' | 'MIXED' | 'WEAK' | 'INSUFFICIENT';
export const SECTOR_WAVE_LABELS: Record<SectorWavePhase,string> = {
  CONFIRMED:'Sóng lan tỏa', FORMING:'Đang hình thành', MIXED:'Chưa đồng thuận',
  WEAK:'Chưa thấy sóng', INSUFFICIENT:'Thiếu dữ liệu',
};

export interface SectorWaveGroup {
  id:string;
  name:string;
  symbols:readonly string[];
  parentId?:string;
  capCoverage?:{covered:number;total:number};
}

export interface SectorWavePrice {
  covered:number;
  advancing:number;
  beating:number | null;
  medianReturnPct:number | null;
  relativeReturnPp:number | null;
  priorRelativeReturnPp:number | null;
  accelerationPp:number | null;
}

export interface SectorWaveTurnover {
  covered:number;
  expanding:number;
  advancingAndExpanding:number;
  changePct:number | null;
  shareChangePp:number | null;
  leaderSymbol:string | null;
  leaderSharePct:number | null;
  exLeaderChangePct:number | null;
}

export interface SectorWaveRow extends SectorWaveGroup {
  phase:SectorWavePhase;
  reason:string;
  price:SectorWavePrice;
  turnover:SectorWaveTurnover;
}

export interface SectorWaveReport {
  asOf:string | null;
  from:string | null;
  previousFrom:string | null;
  previousTo:string | null;
  market:{requested:number;priceCovered:number;turnoverCovered:number;currentReturnPct:number | null;priorReturnPct:number | null};
  rows:SectorWaveRow[];
  byGroup:Record<string,SectorWaveRow>;
}

type WaveOptions = {mode?:'live'|'demo';through?:string};
type Window = {prior:number;current:number};
type Member = {symbol:string;price:Window;value:Window | null};
type MatchedMember = Member & {value:Window};

const symbolKey = (symbol:string) => symbol.trim().toUpperCase();
const equity = (symbol:string) => Boolean(symbol && symbol !== 'VNINDEX' && symbol !== 'VN30');
const sum = (values:readonly number[]) => values.reduce((total,value)=>total+value,0);
const mean = (values:readonly number[]) => values.length ? sum(values)/values.length : null;
const percent = (part:number,whole:number) => whole > 0 ? 100*part/whole : null;
const change = (current:number,prior:number) => prior > 0 ? 100*(current/prior-1) : null;
const reaches = (value:number|null,threshold:number) => value!==null&&value+EPSILON>=threshold;
const enough = (covered:number,requested:number) => covered>=WAVE_RULES.minMembers
  && 100*covered>=WAVE_RULES.coveragePct*requested;
const breadth = (count:number,total:number,threshold:number) => total>0 && 100*count>=threshold*total;

function median(values:number[]):number | null {
  if (!values.length) return null;
  values.sort((a,b)=>a-b);
  return (values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2;
}

function closedWindow(feeds:Record<string,Feed>,scope:string[],mode:NonNullable<WaveOptions['mode']>,through:string | undefined) {
  const reference=feeds.VNINDEX;
  if (!reference || !Array.isArray(reference.candles)) return null;
  let anchored=feeds;
  if (through !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(through)) return null;
    const end=sessionIndex(reference.candles,through);
    if (end<0 || vnDateFromUnix(reference.candles[end].time)!==through) return null;
    anchored={...feeds,VNINDEX:{...reference,candles:reference.candles.slice(0,end+1)}};
  }
  const [window]=closedScanWindows(anchored,scope,[2*PERIOD],mode);
  return window.calendarSource==='VNINDEX' && (!through || window.days.at(-1)===through) ? window : null;
}

function matchedWindow(feed:Feed | undefined,dates:string[]):Window | null {
  const rows=matchedRows(feed?.activity,dates);
  const values=dates.map(date=>matchedMetric(rows.get(date),'matchedValue'));
  if (!values.every((value):value is number=>value!==null)) return null;
  return {prior:sum(values.slice(0,PERIOD)),current:sum(values.slice(PERIOD))};
}

function evaluatePhase(groupSize:number,price:SectorWavePrice,turnover:SectorWaveTurnover,
  market:SectorWaveReport['market'],ready:boolean):Pick<SectorWaveRow,'phase'|'reason'> {
  if (!ready) return {phase:'INSUFFICIENT',reason:'Thiếu lịch VNINDEX đã chốt cho hai cửa sổ 5 phiên.'};
  if (groupSize<WAVE_RULES.minMembers) return {phase:'INSUFFICIENT',reason:`Nhóm cần ít nhất ${WAVE_RULES.minMembers} mã trong rổ quét.`};
  if (!enough(price.covered,groupSize)||!enough(market.priceCovered,market.requested)) {
    return {phase:'INSUFFICIENT',reason:`Cần giá đúng phiên cho ít nhất ${WAVE_RULES.coveragePct}% số mã trong nhóm và rổ.`};
  }
  if (!enough(turnover.covered,groupSize)||!enough(market.turnoverCovered,market.requested)
      ||turnover.changePct===null||turnover.shareChangePp===null||turnover.exLeaderChangePct===null) {
    return {phase:'INSUFFICIENT',reason:`Thiếu GTGD khớp lệnh hoặc nền so sánh. Cần độ phủ ${WAVE_RULES.coveragePct}% trong nhóm và rổ.`};
  }
  const priceWide=breadth(price.advancing,price.covered,WAVE_RULES.priceBreadthPct);
  const relativeWide=price.beating!==null&&breadth(price.beating,price.covered,WAVE_RULES.priceBreadthPct);
  const priceStrong=priceWide&&relativeWide&&reaches(price.relativeReturnPp,WAVE_RULES.relativePp);
  const improving=reaches(price.accelerationPp,WAVE_RULES.accelerationPp)
    ||reaches(price.priorRelativeReturnPp,WAVE_RULES.relativePp);
  const cashWide=breadth(turnover.advancingAndExpanding,turnover.covered,WAVE_RULES.turnoverBreadthPct);
  const cashStrong=reaches(turnover.changePct,WAVE_RULES.turnoverGrowthPct)&&turnover.shareChangePp>EPSILON
    &&cashWide&&turnover.exLeaderChangePct>EPSILON;
  if (priceStrong&&improving&&cashStrong) {
    return {phase:'CONFIRMED',reason:'Đa số mã tăng và vượt rổ. GTGD khớp lệnh lan rộng, tỷ trọng tăng và phần còn lại vẫn tăng khi bỏ mã dẫn.'};
  }
  if (reaches(turnover.changePct,WAVE_RULES.turnoverGrowthPct)&&turnover.exLeaderChangePct<=EPSILON
      &&reaches(turnover.leaderSharePct,WAVE_RULES.concentratedPct)) {
    return {phase:'MIXED',reason:'GTGD tăng tập trung ở mã dẫn. Phần còn lại chưa tăng cùng.'};
  }
  if (cashStrong||priceWide&&(!relativeWide||turnover.changePct < -EPSILON)) {
    return {phase:'MIXED',reason:'Giá tương đối, độ rộng giá và GTGD khớp lệnh đang cho tín hiệu khác nhau.'};
  }
  if (priceStrong||priceWide&&relativeWide&&(price.relativeReturnPp??0)>EPSILON) {
    return {phase:'FORMING',reason:'Nhiều mã đã tăng và vượt rổ. Chờ thêm gia tốc hoặc GTGD khớp lệnh lan tỏa.'};
  }
  return {phase:'WEAK',reason:'Chưa thấy đủ mã cùng tăng và vượt rổ trên hai cửa sổ quan sát.'};
}

function groupEvidence(group:SectorWaveGroup,bySymbol:Map<string,Member>,market:SectorWaveReport['market'],
  marketValue:Window,ready:boolean):SectorWaveRow {
  const members=group.symbols.flatMap(symbol=>{
    const member=bySymbol.get(symbol);
    return member?[member]:[];
  });
  const marketCurrent=market.currentReturnPct,marketPrior=market.priorReturnPct;
  const currentMedian=median(members.map(member=>member.price.current));
  const priorMedian=median(members.map(member=>member.price.prior));
  const relativeReturnPp=currentMedian===null||marketCurrent===null ? null : currentMedian-marketCurrent;
  const priorRelativeReturnPp=priorMedian===null||marketPrior===null ? null : priorMedian-marketPrior;
  const price:SectorWavePrice={
    covered:members.length,advancing:members.filter(member=>member.price.current>EPSILON).length,
    beating:marketCurrent===null?null:members.filter(member=>member.price.current>marketCurrent+EPSILON).length,
    medianReturnPct:currentMedian,relativeReturnPp,priorRelativeReturnPp,
    accelerationPp:relativeReturnPp===null||priorRelativeReturnPp===null ? null : relativeReturnPp-priorRelativeReturnPp,
  };

  const matched=members.filter((member):member is MatchedMember=>member.value!==null);
  const expanding=matched.filter(({value})=>value.current>0
    && reaches(value.current,value.prior*(1+WAVE_RULES.memberTurnoverGrowthPct/100)));
  const current=sum(matched.map(member=>member.value.current));
  const prior=sum(matched.map(member=>member.value.prior));
  const leader=matched.filter(member=>member.value.current>0)
    .sort((a,b)=>b.value.current-a.value.current||a.symbol.localeCompare(b.symbol))[0];
  const currentShare=percent(current,marketValue.current),priorShare=percent(prior,marketValue.prior);
  const turnover:SectorWaveTurnover={
    covered:matched.length,expanding:expanding.length,
    advancingAndExpanding:expanding.filter(member=>member.price.current>EPSILON).length,
    changePct:change(current,prior),shareChangePp:currentShare===null||priorShare===null ? null : currentShare-priorShare,
    leaderSymbol:leader?.symbol??null,leaderSharePct:leader?percent(leader.value.current,current):null,
    exLeaderChangePct:leader?change(current-leader.value.current,prior-leader.value.prior):null,
  };
  const cap=group.capCoverage;
  const phase=cap&&100*cap.covered<WAVE_RULES.coveragePct*cap.total
    ? {phase:'INSUFFICIENT' as const,reason:`Đủ vốn hóa theo ngày cho ${cap.covered}/${cap.total} mã ngành cha. Cần độ phủ từ ${WAVE_RULES.coveragePct}%.`}
    : evaluatePhase(group.symbols.length,price,turnover,market,ready);
  return {...group,price,turnover,...phase};
}

/** Observe two adjacent five-session windows using the same closed, deduplicated scan cohort. */
export function sectorWave(feeds:Record<string,Feed>,symbols:readonly string[],groups:readonly SectorWaveGroup[],
  {mode='live',through}:WaveOptions={}):SectorWaveReport {
  const scope=[...new Set(symbols.map(symbolKey).filter(equity))];
  const window=closedWindow(feeds,scope,mode,through),days=window?.days??[];
  const bySymbol=new Map<string,Member>();
  const traded:Window={prior:0,current:0};
  let turnoverCovered=0;
  for (const [symbol,bars] of window?.bars??[]) {
    const prior=change(bars[PERIOD].close,bars[0].close),current=change(bars[2*PERIOD].close,bars[PERIOD].close);
    if (prior===null||current===null||!Number.isFinite(prior)||!Number.isFinite(current)) continue;
    const value=mode==='live'?matchedWindow(feeds[symbol],days.slice(1)):null;
    bySymbol.set(symbol,{symbol,price:{prior,current},value});
    if (value) {traded.prior+=value.prior;traded.current+=value.current;turnoverCovered++;}
  }
  const priced=[...bySymbol.values()];
  const market={requested:scope.length,priceCovered:priced.length,turnoverCovered,
    currentReturnPct:mean(priced.map(member=>member.price.current)),priorReturnPct:mean(priced.map(member=>member.price.prior))};
  const scan=new Set(scope);
  const validGroups=[...new Map(groups.map(group=>[group.id,group])).values()];
  const rows=validGroups.map(group=>groupEvidence({
    ...group,symbols:[...new Set(group.symbols.map(symbolKey).filter(symbol=>scan.has(symbol)))],
  },bySymbol,market,traded,window!==null));
  return {
    asOf:days[2*PERIOD]??null,from:days[PERIOD+1]??null,previousFrom:days[1]??null,previousTo:days[PERIOD]??null,
    market,rows,byGroup:Object.fromEntries(rows.map(row=>[row.id,row])),
  };
}
