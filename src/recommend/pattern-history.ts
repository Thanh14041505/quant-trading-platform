import {prepareFrame} from '../research';
import {DEFAULT_ICHI,type IchiConfig} from '../quant/ichimoku';
import {technicalContext,type TechnicalContext} from '../structure/technical-context';
import type {Feed} from '../model';
import type {Frame} from '../technical';
import type {Candle} from '../quant/types';
import {vnDateFromUnix} from '../quant/dates';
import {closedChartFrame} from '../quant/chart-structure';
import {confirmedPivots} from '../quant/pivots';
import {formations} from '../structure/engine.mjs';
import {effortAt,type EffortResult} from '../effort-result';
import {priceVolumeAt} from '../price-volume';
import type {TplusExecution} from './engine';

// Reuse the closed weekly/monthly candles already needed by Hold.
const higher=new WeakMap<Feed,Partial<Record<'W'|'M',ReturnType<typeof closedChartFrame>>>>();
export function higherFrame(feed:Feed,frame:'W'|'M'){
  const saved=higher.get(feed)??{};
  higher.set(feed,saved);
  return saved[frame]??=closedChartFrame(feed.candles,frame,feed.fetchedAt);
}
function readFrame(feed:Feed,frame:Frame){
  const closed=frame==='D'?closedChartFrame(feed.candles,frame,feed.fetchedAt):higherFrame(feed,frame);
  const bars=closed.bars.slice(-510),knownAt=closed.knownAt.slice(-510);
  const pivots=confirmedPivots(bars.slice(0,-1));
  const current=bars.length>=12?formations(bars,pivots,knownAt):[];
  return {bars,knownAt,pivots,current};
}
type HistoryFrame=ReturnType<typeof readFrame>;
// Shared with the existing D/W score. Cache only for this immutable feed.
const frames=new WeakMap<Feed,Partial<Record<Frame,HistoryFrame>>>();
export function patternFrame(feed:Feed,frame:Frame){
  const saved=frames.get(feed)??{};
  frames.set(feed,saved);
  return saved[frame]??=readFrame(feed,frame);
}

type Break = {name:string; sign:'tăng'|'giảm'; level:number; stop:number};
export interface Signal extends Break {
  frame:Frame;
  date:string;
  age:number;
  close:number;
  changePct:number;
  lost:boolean;
  distancePct:number;
  atSignal:TechnicalContext;
  current:TechnicalContext;
}

// Require a contained 20-bar base and a fresh close through its boundary.
// The last three pre-break closes must still sit inside the earlier base.
function baseBreak(bars:Candle[]):Break|null {
  if(bars.length<21)return null;
  const b=bars.at(-1)!,base=bars.slice(-21,-1),prior=base.slice(0,-3);
  const high=Math.max(...base.map(x=>x.high)),low=Math.min(...base.map(x=>x.low));
  if(!(low>0&&high>low&&high/low<=1.18)||base.some(x=>!(x.volume>0))||
    !(b.volume>=1.3*base.reduce((n,x)=>n+x.volume,0)/20))return null;
  const cap=Math.max(...prior.map(x=>x.high)),floor=Math.min(...prior.map(x=>x.low));
  if(base.slice(-3).some(x=>x.close>cap||x.close<floor))return null;
  return b.close>high?{name:'Nền giá phá lên',sign:'tăng',level:high,stop:low}:
    b.close<low?{name:'Nền giá thủng xuống',sign:'giảm',level:low,stop:high}:null;
}

function latest(data:HistoryFrame,frame:Frame,daily:Candle[],lookback:number,config:IchiConfig):Signal|null{
  const {bars,knownAt,pivots}=data;
  for(let age=0;age<lookback&&age<=bars.length-12;age++){
    const i=bars.length-age-1,prefix=bars.slice(0,i+1);
    if(!(bars[i].volume>0))continue;
    const patterns=age===0?data.current:formations(prefix,pivots.filter(p=>p.confirmedI<i),knownAt.slice(0,i+1));
    const confirmed=patterns.filter(p=>p.phase==='CONFIRMED'&&p.breakoutIndex===i);
    // A triple or a head and shoulders can also include a smaller double.
    const match=confirmed.find(p=>p.family==='TRIPLE'||p.family==='HEAD_SHOULDERS')??confirmed[0]??baseBreak(prefix);
    if(!match)continue;
    const k=daily.findIndex(x=>x.time===knownAt[i]);
    if(k<0||!(daily[k].close>0))continue;
    // A shortened week/month may only become known in the next session.
    const close=daily[k].close,price=daily.at(-1)!.close;
    const {name,sign,level,stop}=match;
    const lost=daily.slice(k).some(c=>sign==='tăng'?c.close<level:c.close>level);
    const pack=prepareFrame(bars,frame,config);
    const atSignal=technicalContext(pack,i,match,knownAt);
    const current=age===0?atSignal:technicalContext(pack,bars.length-1,match,knownAt);
    return {frame,name,sign,level,stop,atSignal,current,date:vnDateFromUnix(knownAt[i]),age:daily.length-1-k,
      close,changePct:(price/close-1)*100,lost,distancePct:Math.abs(stop/price-1)*100};
  }
  return null;
}
function holding(bars:Candle[],price:number){
  if(bars.length<20)return null;
  const ma=bars.slice(-20).reduce((n,b)=>n+b.close,0)/20;
  return bars.at(-1)!.close>=ma&&price>=ma;
}
function history(feed:Feed,config:IchiConfig){
  const d=patternFrame(feed,'D'),w=patternFrame(feed,'W'),m=patternFrame(feed,'M');
  const day=vnDateFromUnix(d.bars.at(-1)?.time??0);
  const price=d.bars.at(-1)?.close??0;
  return {day,price,week:holding(w.bars,price),month:holding(m.bars,price),
    D:latest(d,'D',d.bars,5,config),W:latest(w,'W',d.bars,3,config),M:latest(m,'M',d.bars,2,config)};
}
const histories=new WeakMap<Feed,{key:string;result:ReturnType<typeof history>}>();
export function patternHistory(feed:Feed,config:IchiConfig=DEFAULT_ICHI){
  const key=[config.tenkanPeriod,config.kijunPeriod,config.spanBPeriod,config.displacement].join('/');
  const saved=histories.get(feed);
  if(saved?.key===key)return saved.result;
  const result=history(feed,config);
  histories.set(feed,{key,result});
  return result;
}
export type PatternHistory=ReturnType<typeof history>;
export function patternAdvice(h:PatternHistory,e:EffortResult,execution:TplusExecution,inHoldZone:boolean){
  const bear=(s:Signal|null)=>s?.sign==='giảm'&&!s.lost;
  const bull=(s:Signal|null)=>s?.sign==='tăng'&&!s.lost;
  const failed=(s:Signal|null)=>s?.sign==='tăng'&&s.lost;
  const opposition=(s:Signal|null)=>bull(s)&&s!.current.conflict;
  const confirms=(s:Signal|null)=>bull(s)&&!s!.current.conflict&&(s!.current.aligned||s!.current.matched);
  const high=e.long!=null&&e.long>=.75;
  const nearTop=high||e.mid!=null&&e.mid>=.75;
  const positioned=e.mid!=null&&e.long!=null;
  const stressed=e.caution||bear(h.W)||bear(h.M)||opposition(h.W)||opposition(h.M);
  const bottom=e.mid!=null&&e.mid<=.25&&e.long!=null&&e.long<=.25;
  const divergence=bottom&&bull(h.D)&&h.D!.current.matched;
  const stretched=bull(h.D)&&h.D!.current.extended;
  const aligned=positioned&&!stressed&&!nearTop&&!stretched&&!opposition(h.D)&&e.supportive&&!bear(h.D)&&!failed(h.D)&&
    !failed(h.W)&&!failed(h.M)&&inHoldZone&&h.week&&h.month;
  const short=bear(h.D)?(!h.D!.current.conflict&&(stressed||nearTop||h.D!.current.aligned||h.D!.current.matched)?'Cân nhắc bán bớt':'Tránh mua mới'):
    stressed||failed(h.D)?'Chờ lấy lại mốc':
    opposition(h.D)?'Chờ hết xung đột kỹ thuật':
    stretched?'Chờ giá bớt giãn':
    positioned&&confirms(h.D)&&e.supportive&&!nearTop&&execution.status==='READY'?'Xét mua theo ticket':
    positioned&&confirms(h.D)&&!nearTop&&(e.supportive||divergence&&e.state==='EMERGING')&&execution.status==='PROBE'?'Thăm dò theo ticket':
    divergence?'Theo dõi phân kỳ tại đáy':
    nearTop?'Không mua đuổi':!positioned?'Thiếu vị trí dài hạn':'Theo dõi xác nhận';
  const medium=h.week===null?'Thiếu 20 tuần':
    bear(h.W)&&!h.week?'Cân nhắc hạ tỷ trọng':
    bear(h.W)||bear(h.M)||failed(h.W)||!h.week?'Tránh mua mới':
    aligned&&confirms(h.W)?'Xét mua vùng Hold':
    positioned&&bull(h.W)&&!stressed&&!nearTop?'Canh kiểm định MA20 tuần':'Theo dõi MA20 tuần';
  const long=h.month===null?'Thiếu 20 tháng':
    bear(h.M)&&!h.month?'Xem xét giảm vị thế':
    bear(h.M)||failed(h.M)||!h.month?'Tạm dừng tích sản':
    aligned&&(confirms(h.W)||confirms(h.M))?'Xét mua từng phần':
    high?'Chờ biên an toàn':'Chờ định giá và cầu';
  return {short,medium,long};
}
export function alignedEffort(feed:Feed,existing?:EffortResult){
  if(existing?.state)return existing;
  const bars=patternFrame(feed,'D').bars;
  return priceVolumeAt(bars).effort??effortAt(bars);
}
