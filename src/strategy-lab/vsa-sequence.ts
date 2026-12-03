import {rangeAt} from '../money-flow/range';
import {vnDateFromUnix as day} from '../quant/dates';
import type {Candle} from '../quant/types';
import type {FramePack,RuleSignal} from '../research';
import {validVsaBar,vsaBarStats,type VsaBarStats} from './vsa-bar';
export {VSA_BEAR_RISK_ID,vsaBearRisk,type VsaBearRiskRead} from './vsa-bear-risk';

export const VSA_SEQUENCE_IDS=['VSA_STOP_TEST_SOS','VSA_PULLBACK_NS','WYCKOFF_SPRING_TEST','VSA_BREAKOUT_RETEST'] as const;
export type VsaSequenceId=typeof VSA_SEQUENCE_IDS[number];
export type VsaPhase='NONE'|'SETUP'|'TEST'|'TRIGGER'|'INVALIDATED'|'EXPIRED';
export const VSA_SEQUENCE_VERSION='VSA-SEQ-1';

export interface VsaSequenceRead extends RuleSignal {
  phase:VsaPhase;
  trigger:boolean;
  next:string;
  setupDate:string|null;
  testDate:string|null;
  triggerDate:string|null;
  remaining:number|null;
  support:number|null;
  floor:number|null;
  rangeHigh:number|null;
}

interface Setup {
  seed:number;
  floor:number;
  support:number;
  tolerance:number;
  stop:number;
  rangeLow?:number;
  rangeHigh?:number;
}

interface Test extends Setup {test:number;anchor:number}
type Episode=Setup|Test;
type Step={phase:Exclude<VsaPhase,'NONE'>;episode:Episode;detail?:string};
interface Timeline {active:Episode|null;steps:(Step|undefined)[]}

const TEST_WINDOW=8;
const TRIGGER_WINDOW=5;
const warmup:Record<VsaSequenceId,number>={VSA_STOP_TEST_SOS:54,VSA_PULLBACK_NS:54,WYCKOFF_SPRING_TEST:21,VSA_BREAKOUT_RETEST:21};
const setupNames:Record<VsaSequenceId,string>={VSA_STOP_TEST_SOS:'Stopping Volume',VSA_PULLBACK_NS:'No Supply tại EMA20',WYCKOFF_SPRING_TEST:'Spring lấy lại đáy nền',VSA_BREAKOUT_RETEST:'Breakout có cầu'};
const cache=new WeakMap<FramePack,Partial<Record<VsaSequenceId,Timeline>>>();
const price=(value:number)=>value.toFixed(0);
const stopBelow=(floor:number,spread:number)=>floor-Math.max(floor*.003,spread*.2);

function noSupply(c:Candle[],i:number,s:VsaBarStats) {
  const b=c[i],prev=c[i-1];
  return b.close<prev.close&&s.spreadRatio<=.8&&s.rvol<=.8&&s.closeLocation>=.55&&
    b.volume<Math.min(prev.volume,c[i-2].volume);
}

function seedAt(p:FramePack,i:number,id:VsaSequenceId,s:VsaBarStats):Episode|null {
  const c=p.candles,b=c[i],prev=c[i-1];
  if(id==='VSA_BREAKOUT_RETEST'){
    if(b.close<=b.open||b.close<=prev.close||s.rvol<1.3||s.spreadRatio<1.1||s.closeLocation<.67||
      b.close<=Math.max(...c.slice(i-5,i).map(x=>x.high)))return null;
    for(const scale of ['SHORT','MEDIUM'] as const){
      const r=rangeAt(c,i,scale);
      if(!r||r.knownAt>=i||prev.close>r.high||b.close<=r.high+r.tolerance*.2)continue;
      const floor=r.high-r.tolerance*.5,stop=stopBelow(floor,s.medianSpread);
      if(stop>0)return {seed:i,floor,support:r.high,stop,tolerance:r.tolerance*.6,rangeLow:r.low,rangeHigh:r.high};
    }
    return null;
  }
  const stop=stopBelow(b.low,s.medianSpread);
  if(stop<=0)return null;
  if(id==='VSA_STOP_TEST_SOS'){
    const ma20=p.ma[20][i-1],old20=p.ma[20][i-6],ma50=p.ma[50][i-1];
    if(ma20==null||old20==null||ma50==null||prev.close>=ma50||ma20>=old20||prev.close>c[i-16].close*.94||
      b.close>=prev.close||s.rvol<1.8||s.spreadRatio<.9||s.closeLocation<.55||b.low>=Math.min(...c.slice(i-5,i).map(x=>x.low)))return null;
    return {seed:i,floor:b.low,support:b.low,stop,tolerance:Math.max(b.low*.018,s.medianSpread)};
  }
  if(id==='VSA_PULLBACK_NS'){
    const ema=p.features.ema20[i-1],ma50=p.ma[50][i-1],old50=p.ma[50][i-6];
    if(ema==null||ma50==null||old50==null||ema<=ma50||ma50<=old50||b.close<ema||!noSupply(c,i,s))return null;
    const tolerance=Math.min(ema*.025,Math.max(ema*.008,s.medianSpread*.55));
    const recentHigh=Math.max(...c.slice(i-5,i).map(x=>x.high));
    if(Math.abs(b.low-ema)>tolerance||recentHigh-b.close<Math.max(.5*s.medianSpread,ema*.006))return null;
    return {seed:i,test:i,anchor:b.high,floor:b.low,support:ema,stop,tolerance};
  }
  // Check for a plausible undercut before scanning the known swing range.
  if(s.closeLocation<.65||b.close<=b.open||b.low>=Math.min(...c.slice(i-4,i).map(x=>x.low)))return null;
  for(const scale of ['SHORT','MEDIUM'] as const){
    const r=rangeAt(c,i,scale);
    if(!r||r.knownAt>=i||b.low>=r.low-r.tolerance*.2||b.low<r.low-Math.min((r.high-r.low)*.25,r.tolerance*1.5)||
      prev.close<r.low-r.tolerance*.2||b.close<r.low||b.close>=(r.high+r.low)/2)continue;
    return {seed:i,floor:b.low,support:r.low,stop,tolerance:r.tolerance,rangeLow:r.low,rangeHigh:r.high};
  }
  return null;
}

function stepAt(p:FramePack,i:number,id:VsaSequenceId,timeline:Timeline,s:VsaBarStats|null):Step|undefined {
  const c=p.candles,b=c[i],prev=c[i-1],active=timeline.active;
  if(!active){
    const episode=s?seedAt(p,i,id,s):null;
    timeline.active=episode;
    return episode?{phase:'test' in episode?'TEST':'SETUP',episode}:undefined;
  }
  const episode=active;
  function finish(phase:'TRIGGER'|'INVALIDATED'|'EXPIRED',detail?:string):Step{
    timeline.active=null;
    return {phase,episode,detail};
  }
  const hasTest='test' in active;
  if(!validVsaBar(b))return finish('INVALIDATED','Chuỗi bị gián đoạn bởi dữ liệu giá hoặc khối lượng không hợp lệ.');
  if(b.low<=active.floor)return finish('INVALIDATED',`Giá chạm hoặc xuyên đáy gốc ${price(active.floor)} VNĐ.`);
  if(id==='WYCKOFF_SPRING_TEST'&&active.rangeHigh!=null&&b.high>=active.rangeHigh)
    return finish('INVALIDATED',`Giá đã chạm cản nền gốc ${price(active.rangeHigh)} VNĐ trong cửa sổ theo dõi.`);
  if(id==='VSA_BREAKOUT_RETEST'&&b.close<active.support)
    return finish('INVALIDATED',`Giá đóng lại dưới đỉnh nền gốc ${price(active.support)} VNĐ.`);
  if(hasTest){
    if(b.close>active.anchor){
      const strength=s&&b.close>b.open&&b.close>prev.close&&s.closeLocation>=.67&&s.rvol>=1.2&&s.spreadRatio>=1;
      return strength?finish('TRIGGER'):
        finish('INVALIDATED',`Vượt ${price(active.anchor)} VNĐ nhưng thiếu spread, volume hoặc vị trí đóng cửa xác nhận.`);
    }
    if(i-active.test>=TRIGGER_WINDOW)return finish('EXPIRED','Đã hết cửa sổ xác nhận sau test.');
    return {phase:'TEST',episode:active};
  }
  const held=id==='VSA_BREAKOUT_RETEST'?prev.close>=active.support:prev.close>c[active.seed].close;
  if(s&&i>active.seed+1&&held&&noSupply(c,i,s)&&
    b.low<=active.support+active.tolerance&&b.close>=active.support&&b.volume<c[active.seed].volume){
    const episode:Test={...active,test:i,anchor:b.high};
    timeline.active=episode;
    return {phase:'TEST',episode};
  }
  if(i-active.seed>=TEST_WINDOW)return finish('EXPIRED','Đã hết cửa sổ kiểm tra lại vùng đáy.');
  return {phase:'SETUP',episode:active};
}

function none(ready:boolean):VsaSequenceRead {
  return {phase:'NONE',ready,buy:false,sell:false,anchor:null,stop:null,trigger:false,
    reason:ready?'Chưa có chuỗi VSA/Wyckoff đạt điều kiện ở phiên này.':'Cần đủ nến D đã chốt có giao dịch để kiểm tra chuỗi.',
    next:'Theo dõi cấu trúc giá và nến D có khối lượng hợp lệ.',setupDate:null,testDate:null,triggerDate:null,
    remaining:null,support:null,floor:null,rangeHigh:null};
}

/** Evaluate only through i. The callers supply the last available closed D index. */
export function vsaSequence(p:FramePack,i:number,id:VsaSequenceId):VsaSequenceRead {
  if(p.frame!=='D'||i<warmup[id]||!p.candles[i])return none(false);
  let timelines=cache.get(p);
  if(!timelines){timelines={};cache.set(p,timelines);}
  let timeline=timelines[id];
  if(!timeline){timeline={active:null,steps:Array(warmup[id])};timelines[id]=timeline;}
  for(let j=timeline.steps.length;j<=i;j++)timeline.steps.push(stepAt(p,j,id,timeline,vsaBarStats(p,j)));
  const step=timeline.steps[i],s=vsaBarStats(p,i);
  if(!step)return none(!!s);
  const {phase,episode,detail}=step,trigger=phase==='TRIGGER',buy=trigger||phase==='SETUP'||phase==='TEST';
  const setupDate=day(p.candles[episode.seed].time),test='test' in episode?episode:null;
  const testDate=test?day(p.candles[test.test].time):null;
  const known=`${setupNames[id]} ${setupDate}${testDate&&testDate!==setupDate?' → test vol thấp '+testDate:''}`;
  const range=episode.rangeLow!=null&&episode.rangeHigh!=null?` · nền gốc ${price(episode.rangeLow)}–${price(episode.rangeHigh)} VNĐ`:'';
  const remaining=buy&&!trigger?Math.max(0,test?TRIGGER_WINDOW-(i-test.test):TEST_WINDOW-(i-episode.seed)):null;
  const cancel=id==='VSA_BREAKOUT_RETEST'?`Hủy nếu đóng dưới ${price(episode.support)} VNĐ hoặc chạm đáy ${price(episode.floor)} VNĐ.`:
    `Hủy nếu chạm đáy gốc ${price(episode.floor)} VNĐ${episode.rangeHigh!=null?' hoặc cản nền '+price(episode.rangeHigh)+' VNĐ':''}.`;
  const waitSetup=id==='VSA_BREAKOUT_RETEST'?`Chờ giá giữ trên đỉnh nền ${price(episode.support)} VNĐ rồi test lại với spread và volume thấp`:
    'Chờ nhịp hồi rồi test đáy với spread và volume thấp';
  const next=trigger?'Kiểm tra ticket, cản và giá mua tối đa.':phase==='SETUP'?
    `${waitSetup} trong ${remaining} phiên. ${cancel}`:phase==='TEST'&&test?
      `Chờ đóng vượt ${price(test.anchor)} VNĐ trong ${remaining} phiên, RVOL ≥1.2×, spread ≥1× trung vị và đóng ở 1/3 trên nến. ${cancel}`:
      'Chờ hình thành chuỗi mới với các mốc mới.';
  const confirmation=trigger&&s&&test?` · đóng vượt ${price(test.anchor)} VNĐ với RVOL ${s.rvol.toFixed(2)}× và spread ${s.spreadRatio.toFixed(2)}× trung vị 20 phiên trước`:
    phase==='TEST'&&test?` · đỉnh test cố định ${price(test.anchor)} VNĐ`:'';
  return {phase,ready:!!s,buy,sell:false,trigger,anchor:test?.anchor??null,stop:episode.stop,
    reason:`${known}${range}${confirmation}.${detail?' '+detail:''}`,next,setupDate,testDate,
    triggerDate:trigger?day(p.candles[i].time):null,remaining,support:episode.support,floor:episode.floor,rangeHigh:episode.rangeHigh??null};
}
