import type {Feed} from '../model';
import type {Frame} from '../technical';
import type {Candle} from '../quant/types';
import {vnDateFromUnix} from '../quant/dates';
import {closedChartFrame} from '../quant/chart-structure';
import {confirmedPivots} from '../quant/pivots';
import {formations} from '../structure/engine.mjs';
import {effortAt,type EffortResult} from '../effort-result';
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

function latest(data:HistoryFrame,frame:Frame,daily:Candle[],lookback:number):Signal|null{
  const {bars,knownAt,pivots,current}=data;
  for(let age=0;age<lookback&&age<=bars.length-12;age++){
    const i=bars.length-age-1,prefix=bars.slice(0,i+1);
    if(!(bars[i].volume>0))continue;
    const patterns=age===0?current:formations(prefix,pivots.filter(p=>p.confirmedI<i),knownAt.slice(0,i+1));
    const match=patterns.find(p=>p.phase==='CONFIRMED'&&p.breakoutIndex===i)??baseBreak(prefix);
    if(!match)continue;
    const k=daily.findIndex(x=>x.time===knownAt[i]);
    if(k<0||!(daily[k].close>0))continue;
    // A shortened week/month may only become known in the next session.
    const close=daily[k].close,price=daily.at(-1)!.close;
    const {name,sign,level,stop}=match;
    const lost=daily.slice(k).some(c=>sign==='tăng'?c.close<level:c.close>level);
    return {frame,name,sign,level,stop,date:vnDateFromUnix(knownAt[i]),age:daily.length-1-k,
      close,changePct:(price/close-1)*100,lost,distancePct:Math.abs(stop/price-1)*100};
  }
  return null;
}
function holding(bars:Candle[],price:number){
  if(bars.length<20)return null;
  const ma=bars.slice(-20).reduce((n,b)=>n+b.close,0)/20;
  return bars.at(-1)!.close>=ma&&price>=ma;
}
function history(feed:Feed){
  const d=patternFrame(feed,'D'),w=patternFrame(feed,'W'),m=patternFrame(feed,'M');
  const day=vnDateFromUnix(d.bars.at(-1)?.time??0);
  const price=d.bars.at(-1)?.close??0;
  return {day,price,week:holding(w.bars,price),month:holding(m.bars,price),
    D:latest(d,'D',d.bars,5),W:latest(w,'W',d.bars,3),M:latest(m,'M',d.bars,2)};
}
const histories=new WeakMap<Feed,ReturnType<typeof history>>();
export function patternHistory(feed:Feed){
  const saved=histories.get(feed);
  if(saved)return saved;
  const result=history(feed);
  histories.set(feed,result);
  return result;
}
export type PatternHistory=ReturnType<typeof history>;
export function patternAdvice(h:PatternHistory,e:EffortResult,execution:TplusExecution,inHoldZone:boolean){
  const bear=(s:Signal|null)=>s?.sign==='giảm'&&!s.lost;
  const bull=(s:Signal|null)=>s?.sign==='tăng'&&!s.lost;
  const failed=(s:Signal|null)=>s?.sign==='tăng'&&s.lost;
  const high=e.long!=null&&e.long>=.75;
  const nearTop=high||e.mid!=null&&e.mid>=.75;
  const positioned=e.mid!=null&&e.long!=null;
  const stressed=e.caution||bear(h.W)||bear(h.M);
  const aligned=positioned&&!stressed&&!high&&e.supportive&&!bear(h.D)&&!failed(h.D)&&
    !failed(h.W)&&!failed(h.M)&&inHoldZone&&h.week&&h.month;
  const short=bear(h.D)?(stressed||nearTop?'Cân nhắc bán bớt':'Tránh mua mới'):
    stressed||failed(h.D)?'Chờ lấy lại mốc':
    positioned&&bull(h.D)&&e.supportive&&!nearTop&&execution.status==='READY'?'Xét mua theo ticket':
    positioned&&bull(h.D)&&!nearTop&&!e.caution&&execution.status==='PROBE'?'Thăm dò theo ticket':
    nearTop?'Không mua đuổi':!positioned?'Thiếu vị trí dài hạn':'Theo dõi xác nhận';
  const medium=h.week===null?'Thiếu 20 tuần':
    bear(h.W)&&!h.week?'Cân nhắc hạ tỷ trọng':
    bear(h.W)||bear(h.M)||failed(h.W)||!h.week?'Tránh mua mới':
    aligned&&bull(h.W)&&!nearTop?'Xét mua vùng Hold':
    positioned&&bull(h.W)&&!stressed&&!nearTop?'Canh kiểm định MA20 tuần':'Theo dõi MA20 tuần';
  const long=h.month===null?'Thiếu 20 tháng':
    bear(h.M)&&!h.month?'Xem xét giảm vị thế':
    bear(h.M)||failed(h.M)||!h.month?'Tạm dừng tích sản':
    aligned&&(bull(h.W)||bull(h.M))?'Xét mua từng phần':
    high?'Chờ biên an toàn':'Chờ định giá và cầu';
  return {short,medium,long};
}
export function alignedEffort(feed:Feed,existing?:EffortResult){
  return existing??effortAt(patternFrame(feed,'D').bars);
}
