import {sessionClose} from '../session-clock.mjs';
import {rangeAt} from '../money-flow/range';
import {vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';
import {validVsaBar,vsaBarStatsAt,type VsaBarStats} from './vsa-bar';

export type WyckoffLetter='A'|'B'|'C'|'D'|'E';
export type WyckoffBias='ACCUMULATION'|'DISTRIBUTION'|'UNCLASSIFIED';
export type WyckoffEventKind='SC'|'BC'|'AR'|'ST'|'RANGE'|'SPRING'|'UTAD'|'TEST'|'SOS'|'SOW'|'LPS'|'LPSY'|'MARKUP'|'MARKDOWN';
export interface WyckoffPhaseEvent {
  kind:WyckoffEventKind;
  phase:WyckoffLetter;
  time:number;
  knownAt:number;
  price:number;
  rvol:number|null;
}
export interface WyckoffPhaseRange {low:number;high:number;from:number;knownAt:number;tolerance:number}
export interface WyckoffPhaseRead {
  asOf:number|null;
  phase:WyckoffLetter|null;
  phaseAt:number|null;
  endedAt?:number;
  bias:WyckoffBias;
  status:'ACTIVE'|'INVALIDATED'|'EXPIRED'|'UNAVAILABLE';
  range:WyckoffPhaseRange|null;
  events:readonly WyckoffPhaseEvent[];
  summary:string;
  next:string;
  invalidation:{price:number;direction:'BELOW'|'ABOVE'}|null;
}

type Direction=1|-1;
type Terminal='INVALIDATED'|'EXPIRED';
type PhaseAnchor={index:number;price:number;volume:number;span:number};
interface Cycle {
  phase:WyckoffLetter;
  phaseAt:number;
  direction:Direction|null;
  range?:WyckoffPhaseRange;
  events:WyckoffPhaseEvent[];
  climax?:PhaseAnchor;
  reaction?:PhaseAnchor;
  sweep?:PhaseAnchor;
  breakout?:PhaseAnchor;
  tested:boolean;
  outside:number;
}
interface ClosedCycle {cycle:Cycle;status:Terminal;index:number;reason:string}

const LOOKBACK=230;
const TERMINAL_DISPLAY=8;
const PHASE_TIMEOUT={A:32,B:100,C:18,D:18,E:24} as const;
const ASCENDING:Direction=1;
const DESCENDING:Direction=-1;
const CLOSE_TOLERANCE=.3;

const origin=(bar:Candle,d:Direction)=>d===1?bar.low:bar.high;
const outward=(bar:Candle,d:Direction)=>d===1?bar.high:bar.low;
const facing=(stats:VsaBarStats,d:Direction)=>d===1?stats.closeLocation:1-stats.closeLocation;
const nz=(v:number)=>v.toLocaleString('vi-VN',{maximumFractionDigits:3});
const price=(v:number)=>`${nz(v/1000)} nghìn`;
const directionOf=(candles:Candle[],start:number,end:number):Direction|null=>{
  const a=candles[start],b=candles[end];
  if(!validVsaBar(a)||!validVsaBar(b))return null;
  const r=b.close/a.close-1;
  return r<=-.05?ASCENDING:r>=.05?DESCENDING:null;
};
const seen=(cycle:Cycle,kind:WyckoffEventKind)=>cycle.events.some(event=>event.kind===kind);
const anchor=(bar:Candle,index:number,p:number):PhaseAnchor=>({index,price:p,volume:bar.volume,span:bar.high-bar.low});
const bounds=(range:WyckoffPhaseRange,d:Direction)=>d===1
  ?{edge:range.low,exit:range.high}:{edge:range.high,exit:range.low};

function event(candles:Candle[],kind:WyckoffEventKind,phase:WyckoffLetter,index:number,known:number,p:number):WyckoffPhaseEvent {
  return {kind,phase,time:candles[index].time,knownAt:candles[known].time,price:p,rvol:vsaBarStatsAt(candles,index)?.rvol??null};
}

function record(cycle:Cycle,bar:WyckoffPhaseEvent,next?:WyckoffLetter) {
  cycle.events.push(bar);
  if(next){cycle.phase=next;cycle.phaseAt=bar.knownAt;}
}

function climaxAt(c:Candle[],i:number,s:VsaBarStats|null):Cycle|null {
  if(!s||s.rvol<1.8||s.spreadRatio<1.2)return null;
  const d=directionOf(c,i-16,i-1);
  if(!d||facing(s,d)<.4)return null;
  const bar=c[i],edge=origin(bar,d);
  if(!c.slice(i-15,i).every(x=>d*(origin(x,d)-edge)>s.medianSpread*.1))return null;
  return {
    phase:'A',phaseAt:bar.time,direction:d,tested:false,outside:0,climax:anchor(bar,i,edge),
    events:[event(c,d===1?'SC':'BC','A',i,i,edge)],
  };
}

function rangeSeed(c:Candle[],i:number,after:number):Cycle|null {
  const bar=c[i];
  // Use the Vietnam calendar, so adding older history cannot change the sampling cadence.
  if(Math.floor((bar.time+7*3_600)/86_400)%3!==0)return null;
  const prior=rangeAt(c,i,'SHORT');
  if(!prior||prior.knownAt>=i||prior.startIndex<=after)return null;
  if(bar.close<prior.low||bar.close>prior.high)return null;
  const direction=directionOf(c,prior.startIndex-16,prior.startIndex-1);
  const range={low:prior.low,high:prior.high,from:prior.startTime,knownAt:bar.time,tolerance:prior.tolerance};
  return {
    phase:'B',phaseAt:bar.time,direction,range,tested:false,outside:0,
    events:[event(c,'RANGE','B',i,i,(range.low+range.high)/2)],
  };
}

function phaseA(c:Candle[],i:number,cycle:Cycle,s:VsaBarStats|null) {
  const {climax,reaction}=cycle,d=cycle.direction!;
  if(!climax||!s)return;
  const bar=c[i];
  if(!reaction){
    const pivot=i-2;
    if(pivot<=climax.index||pivot>climax.index+16)return;
    const turn=outward(c[pivot],d);
    if(d*(turn-climax.price)<Math.max(climax.span,s.medianSpread*2)||
      !c.slice(pivot-2,i+1).every((x,index)=>index<=2?d*(turn-outward(x,d))>=0:d*(turn-outward(x,d))>0))return;
    cycle.reaction=anchor(c[pivot],pivot,turn);
    record(cycle,event(c,'AR','A',pivot,i,turn));
    return;
  }
  const span=Math.abs(reaction.price-climax.price);
  const tolerance=Math.min(span*.2,Math.max(climax.price*.008,s.medianSpread*.6));
  const edge=origin(bar,d);
  if(i<=reaction.index+2||d*(edge-climax.price)>tolerance||d*(edge-climax.price)<-tolerance*.25
    ||d*(bar.close-climax.price)<0||s.rvol>1.2||s.spreadRatio>1.1||bar.volume>climax.volume*.8)return;
  record(cycle,event(c,'ST','A',i,i,edge));
  cycle.range={
    low:Math.min(climax.price,reaction.price),high:Math.max(climax.price,reaction.price),
    from:c[climax.index].time,knownAt:bar.time,tolerance,
  };
  record(cycle,event(c,'RANGE','B',i,i,(cycle.range.low+cycle.range.high)/2),'B');
}

function phaseBC(c:Candle[],i:number,cycle:Cycle,s:VsaBarStats|null) {
  const range=cycle.range,d=cycle.direction;
  if(!range||!d||!s)return;
  const b=c[i],{edge,exit}=bounds(range,d),t=range.tolerance;
  const exitGate=exit+d*t*CLOSE_TOLERANCE;
  const overshoot=d*(edge-origin(b,d));
  if(d*(b.close-exitGate)>0&&d*(c[i-1].close-exitGate)<=0
    &&s.rvol>=1.3&&s.spreadRatio>=1.05&&facing(s,d)>=.65){
    cycle.breakout=anchor(b,i,outward(b,d));
    cycle.outside=1;
    cycle.tested=false;
    record(cycle,event(c,d===1?'SOS':'SOW','D',i,i,exit),'D');
    return;
  }
  if(cycle.phase==='B'&&overshoot>t*.2&&overshoot<=Math.min((range.high-range.low)*.30,t*2.5)
    &&d*(c[i-1].close-edge)>=0&&d*(b.close-edge)>0&&facing(s,d)>=.65){
    cycle.sweep=anchor(b,i,origin(b,d));
    record(cycle,event(c,d===1?'SPRING':'UTAD','C',i,i,cycle.sweep.price),'C');
    return;
  }
  const dry=s.rvol<=.8&&s.spreadRatio<=.9&&facing(s,d)>=.55;
  const stillInside=d*(b.close-edge)>=0&&d*(origin(b,d)-edge)<=t*.75;
  if(!dry||!stillInside)return;
  if(cycle.sweep&&!cycle.tested&&i>=cycle.sweep.index+2&&i<=cycle.sweep.index+8
    &&d*(origin(b,d)-cycle.sweep.price)>0&&b.volume<cycle.sweep.volume){
    cycle.tested=true;
    record(cycle,event(c,'TEST','C',i,i,origin(b,d)));
  }else if(cycle.phase==='B'&&c[i-8]?.time>=range.knownAt&&overshoot<=0
    &&c.slice(i-7,i-1).some(x=>d*(origin(x,d)-edge)<=t)
    &&c.slice(i-5,i).some(x=>d*(x.close-(range.low+range.high)/2)>0)){
    // A narrow, quieter higher-low/lower-high edge test can occur without a sweep.
    cycle.tested=true;
    record(cycle,event(c,'TEST','C',i,i,origin(b,d)),'C');
  }
}

function phaseDE(c:Candle[],i:number,cycle:Cycle,s:VsaBarStats|null) {
  const {range,breakout}=cycle,d=cycle.direction;
  if(!range||!breakout||!d)return;
  const b=c[i],{exit}=bounds(range,d),t=range.tolerance;
  cycle.outside=validVsaBar(b)&&d*(b.close-exit)>0?cycle.outside+1:0;
  if(cycle.phase!=='D'||!s)return;
  const alreadyTested=cycle.tested;
  if(!alreadyTested&&i>=breakout.index+2&&d*(b.close-exit)>=0
    &&Math.abs(origin(b,d)-exit)<=t&&s.rvol<=1&&b.volume<breakout.volume
    &&s.spreadRatio<=1&&facing(s,d)>=.55){
    cycle.tested=true;
    record(cycle,event(c,d===1?'LPS':'LPSY','D',i,i,origin(b,d)));
  }
  const advanced=d*(b.close-breakout.price)>t*.35&&facing(s,d)>=.60;
  if(advanced&&(alreadyTested&&cycle.outside>=3||cycle.outside>=4&&s.rvol>=1.05&&s.spreadRatio>=1)){
    record(cycle,event(c,d===1?'MARKUP':'MARKDOWN','E',i,i,b.close),'E');
  }
}

function invalidation(cycle:Cycle):WyckoffPhaseRead['invalidation'] {
  const {range,direction:d,phase,climax,sweep}=cycle;
  if(!d)return null;
  const edge=range&&bounds(range,d);
  const quote=phase==='A'&&climax?climax.price-d*climax.span*CLOSE_TOLERANCE:
    edge&&range?(phase==='D'||phase==='E'?edge.exit:sweep?.price??edge.edge)-d*range.tolerance*CLOSE_TOLERANCE:null;
  return quote!=null&&quote>0?{price:quote,direction:d===1?'BELOW':'ABOVE'}:null;
}

function failure(c:Candle[],i:number,cycle:Cycle,age:number):{status:Terminal;reason:string}|null {
  const b=c[i],gate=invalidation(cycle);
  if(validVsaBar(b)){
    if(gate&&(gate.direction==='BELOW'?b.close<gate.price:b.close>gate.price))
      return {status:'INVALIDATED',reason:`Giá đóng ${gate.direction==='BELOW'?'dưới':'trên'} ${price(gate.price)}, qua mốc vô hiệu đã ghi.`};
    const r=cycle.range;
    if(r&&(cycle.phase==='B'||cycle.phase==='C')){
      const outside=cycle.direction?beyondExit(b,r,cycle.direction):
        b.close>r.high+r.tolerance*.30||b.close<r.low-r.tolerance*.30;
      if(outside&&i>0&&validVsaBar(c[i-1])&&(cycle.direction?beyondExit(c[i-1],r,cycle.direction):
        (b.close>r.high?c[i-1].close>r.high:c[i-1].close<r.low)))
        return {status:'INVALIDATED',reason:'Giá rời biên gốc qua hai phiên mà chưa có chuỗi thoát nền đủ điều kiện.'};
    }
  }
  if(cycle.phase==='C'&&cycle.sweep&&!cycle.tested&&i-cycle.sweep.index>8)
    return {status:'EXPIRED',reason:'Hết 8 phiên kiểm tra sau ứng viên xuyên biên.'};
  if(age>PHASE_TIMEOUT[cycle.phase])
    return {status:'EXPIRED',reason:`Hết cửa sổ theo dõi pha ${cycle.phase}.`};
  return null;
}

const beyondExit=(bar:Candle,r:WyckoffPhaseRange,d:Direction)=>
  d*(bar.close-bounds(r,d).exit)>r.tolerance*.30;

function describe(cycle:Cycle):{summary:string;next:string} {
  const up=cycle.direction===1, range=cycle.range, phase=cycle.phase;
  const rangeEdge=range?bounds(range,cycle.direction??1):null;
  switch(phase){
    case 'A':return {
      summary:`${up?'SC · dừng đà giảm':'BC · dừng đà tăng'}${cycle.reaction?' và AR · phản ứng tự động':''} theo giá–khối lượng.`,
      next:cycle.reaction?'Chờ ST kiểm thử lại vùng cao trào trên biên độ và khối lượng thấp hơn.':'Chờ AR có swing phản ứng được xác nhận.',
    };
    case 'B':return {
      summary:cycle.direction?'Biên giao dịch đã hình thành. Giữ hai biên để đọc các lần thử cung/cầu.':
        'Biên giao dịch đã hình thành. Xu hướng trước nền chưa đủ rõ để phân loại hướng.',
      next:cycle.direction?`Quan sát ${up?'test hỗ trợ':'test kháng cự'} hoặc đóng ${up?'trên':'dưới'} ${price(rangeEdge!.exit)} có biên độ và khối lượng.`:
        'Theo dõi phản ứng ở hai biên. Giữ trạng thái trung tính khi hướng chưa có căn cứ.',
    };
    case 'C':return {
      summary:cycle.sweep?`${up?'Spring · xuyên đáy rồi đóng lại trong biên':'UTAD · vượt đỉnh rồi đóng lại trong biên'}${cycle.tested?' đã có test lại với khối lượng thấp.':' đang chờ test lại.'}`:
        `Kiểm thử ${up?'hỗ trợ':'kháng cự'} với khối lượng thấp, biên gốc vẫn giữ.`,
      next:cycle.tested?`Chờ ${up?'SOS':'SOW'} tại ${price(rangeEdge!.exit)} với RVOL ≥1,30×, đóng sâu theo hướng phá biên.`:
        'Chờ test lại giữ mốc xuyên biên, biên độ co và RVOL ≤0,80×.',
    };
    case 'D':return {
      summary:`${up?'SOS · vượt đỉnh':'SOW · mất hỗ trợ'} bằng nến có biên độ và khối lượng${cycle.tested?up?', đã có LPS kiểm thử giữ cản cũ.':', đã có LPSY kiểm thử dưới hỗ trợ cũ.':'.'}`,
      next:`Theo dõi ${up?'LPS giữ trên':'LPSY giữ dưới'} ${price(rangeEdge!.exit)} hoặc chuỗi đóng ngoài biên có tiến triển.`,
    };
    case 'E':return {
      summary:`${up?'Markup · đi lên':'Markdown · đi xuống'} sau chuỗi giữ ngoài biên và mở rộng giá theo hướng thoát nền.`,
      next:up?'Đánh giá khoảng cách tới vùng vào và cản. Kiểm tra lại nếu giá đóng mất mức bảo vệ.':
        'Đối chiếu mốc bảo vệ vị thế đang giữ và khả năng giá lấy lại hỗ trợ cũ.',
    };
  }
}

function read(candles:Candle[],end:number):WyckoffPhaseRead {
  let active:Cycle|null=null,terminal:ClosedCycle|null=null,born=0,reseedAfter=-1;
  for(let i=Math.max(20,end-LOOKBACK+1);i<=end;i++){
    const bar=candles[i],stats=vsaBarStatsAt(candles,i);
    if(!active){
      active=climaxAt(candles,i,stats)??(validVsaBar(bar)?rangeSeed(candles,i,reseedAfter):null);
      if(active)born=i;
      continue;
    }
    const lost=failure(candles,i,active,i-born);
    if(lost){
      terminal={cycle:active,status:lost.status,index:i,reason:lost.reason};
      reseedAfter=i;
      active=null;
      continue;
    }
    const phase=active.phase;
    if(phase==='A')phaseA(candles,i,active,stats);
    else if(phase==='B'||phase==='C')phaseBC(candles,i,active,stats);
    else phaseDE(candles,i,active,stats);
    if(active.phase!==phase)born=i;
  }
  const asOf=candles[end]?.time??null;
  const finished=!active&&terminal&&end-terminal.index<=TERMINAL_DISPLAY?terminal:null;
  const cycle=active??finished?.cycle;
  if(!cycle)return {asOf,phase:null,phaseAt:null,bias:'UNCLASSIFIED',status:'UNAVAILABLE',range:null,events:[],
    summary:end<20?'Cần tối thiểu 21 nến D hợp lệ để đọc bối cảnh Wyckoff.':
      'Chưa có chuỗi cao trào hoặc biên giao dịch đủ bằng chứng để gắn pha.',
    next:'Chờ nền đủ lần kiểm thử hoặc phản ứng dừng xu hướng.',invalidation:null};
  return {
    asOf,phase:cycle.phase,phaseAt:cycle.phaseAt,
    ...(finished?{endedAt:candles[finished.index].time}:{}),
    bias:cycle.direction===1?'ACCUMULATION':cycle.direction===-1?'DISTRIBUTION':'UNCLASSIFIED',
    status:finished?.status??'ACTIVE',range:cycle.range??null,events:cycle.events,
    ...(finished?{summary:finished.reason,next:'Chờ cấu trúc mới.'}:describe(cycle)),
    invalidation:invalidation(cycle),
  };
}

/** A bounded replay on closed D candles. Both range edges and event times are fixed when first observed. */
export function readWyckoffPhase(candles:Candle[],asOfMs:number):WyckoffPhaseRead {
  let end=candles.length-1;
  if(!Number.isFinite(asOfMs))end=-1;
  const day=end>=0?vnDateFromUnix(asOfMs/1000):'';
  const deadline=sessionClose(day);
  while(end>=0){
    const barDay=vnDateFromUnix(candles[end].time);
    if(barDay&&barDay<day||barDay===day&&asOfMs>=deadline)break;
    end--;
  }
  return read(candles,end);
}
