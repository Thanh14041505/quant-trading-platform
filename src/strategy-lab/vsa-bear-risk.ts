import {rangeAt} from '../money-flow/range';
import {vnDateFromUnix as day} from '../quant/dates';
import type {FramePack} from '../research';
import {validVsaBar,vsaBarStats,type VsaBarStats} from './vsa-bar';
import type {VsaPhase} from './vsa-sequence';

export const VSA_BEAR_RISK_ID='WYCKOFF_UPTHRUST_SOW';

export interface VsaBearRiskRead {
  ready:boolean;
  warning:boolean;
  confirmed:boolean;
  phase:VsaPhase;
  reason:string;
  next:string;
  setupDate:string|null;
  testDate:string|null;
  confirmationDate:string|null;
  rangeLow:number|null;
  rangeHigh:number|null;
  invalidation:number|null;
  remaining:number|null;
}

interface RiskEpisode {
  upthrust:number;
  test?:number;
  rangeLow:number;
  rangeHigh:number;
  tolerance:number;
  invalidation:number;
}

type Step={phase:Exclude<VsaPhase,'NONE'>;episode:RiskEpisode;detail?:string};
interface Timeline {active:RiskEpisode|null;steps:(Step|undefined)[]}
const WARMUP=21;
const TEST_WINDOW=10;
const CONFIRM_WINDOW=10;
const cache=new WeakMap<FramePack,Timeline>();
const price=(n:number)=>n.toFixed(0);

function findUpthrust(p:FramePack,i:number,s:VsaBarStats):RiskEpisode|null {
  const c=p.candles,b=c[i];
  if(s.rvol<1.3||s.closeLocation>.35||b.high<=Math.max(...c.slice(i-4,i).map(x=>x.high)))return null;
  for(const scale of ['SHORT','MEDIUM'] as const){
    const r=rangeAt(c,i,scale);
    if(!r||r.knownAt>=i||c[i-1].close<(r.high+r.low)/2||b.high<=r.high+r.tolerance*.2||
      b.close>=r.high||b.close<=(r.high+r.low)/2)continue;
    return {upthrust:i,rangeLow:r.low,rangeHigh:r.high,tolerance:r.tolerance,invalidation:b.high};
  }
  return null;
}

function evaluate(p:FramePack,i:number,timeline:Timeline,s:VsaBarStats|null):Step|undefined {
  const c=p.candles,b=c[i],prev=c[i-1],active=timeline.active;
  if(!active){
    timeline.active=s?findUpthrust(p,i,s):null;
    return timeline.active?{phase:'SETUP',episode:timeline.active}:undefined;
  }
  const episode=active;
  function end(phase:'TRIGGER'|'INVALIDATED'|'EXPIRED',detail?:string):Step {
    timeline.active=null;
    return {phase,episode,detail};
  }
  if(!validVsaBar(b))return end('INVALIDATED','Chuỗi bị gián đoạn bởi dữ liệu giá hoặc khối lượng không hợp lệ.');
  if(b.high>=episode.invalidation||b.close>=episode.rangeHigh)
    return end('INVALIDATED','Giá lấy lại đỉnh nền khi đóng cửa hoặc chạm đỉnh Upthrust.');
  const sowLevel=episode.rangeLow-episode.tolerance*.2;
  if(b.close<sowLevel){
    if(episode.test==null)return end('INVALIDATED','Giá đóng dưới đáy nền trước khi có nhịp No Demand.');
    const confirmed=s&&b.close<b.open&&b.close<prev.close&&s.rvol>=1.2&&s.spreadRatio>=1&&s.closeLocation<=.33;
    return confirmed?end('TRIGGER',`Đóng dưới ${price(sowLevel)} VNĐ, RVOL ${s.rvol.toFixed(2)}× và spread ${s.spreadRatio.toFixed(2)}× trung vị 20 phiên trước.`):
      end('INVALIDATED','Giá đóng dưới đáy nền nhưng thiếu nến giảm có spread và volume xác nhận.');
  }
  if(episode.test!=null){
    return i-episode.test>=CONFIRM_WINDOW?end('EXPIRED','Đã hết cửa sổ theo dõi SOW sau No Demand.'):{phase:'TEST',episode};
  }
  if(s&&i>episode.upthrust+1&&prev.close<c[episode.upthrust].close&&b.close>prev.close&&
    b.high>=episode.rangeHigh-episode.tolerance&&s.spreadRatio<=.8&&s.rvol<=.8&&s.closeLocation<=.45&&
    b.volume<Math.min(prev.volume,c[i-2].volume)){
    const updated={...episode,test:i};
    timeline.active=updated;
    return {phase:'TEST',episode:updated};
  }
  return i-episode.upthrust>=TEST_WINDOW?end('EXPIRED','Đã hết cửa sổ theo dõi nhịp No Demand.'):{phase:'SETUP',episode};
}

/** Risk monitoring on completed D bars. The DTO has no order or position signal. */
export function vsaBearRisk(p:FramePack,i:number):VsaBearRiskRead {
  const empty:VsaBearRiskRead={ready:false,warning:false,confirmed:false,phase:'NONE',reason:'Cần đủ nến D có giao dịch để đọc cảnh báo.',
    next:'Theo dõi nhịp hồi tại cản của nền đã xác nhận.',setupDate:null,testDate:null,confirmationDate:null,
    rangeLow:null,rangeHigh:null,invalidation:null,remaining:null};
  if(p.frame!=='D'||i<WARMUP||!p.candles[i])return empty;
  let timeline=cache.get(p);
  if(!timeline){timeline={active:null,steps:Array(WARMUP)};cache.set(p,timeline);}
  for(let j=timeline.steps.length;j<=i;j++)timeline.steps.push(evaluate(p,j,timeline,vsaBarStats(p,j)));
  const step=timeline.steps[i],ready=!!vsaBarStats(p,i);
  if(!step)return ready?{...empty,ready,reason:'Chưa có chuỗi Upthrust và No Demand đủ điều kiện.'}:empty;
  const {phase,episode,detail}=step,confirmed=phase==='TRIGGER',active=phase==='SETUP'||phase==='TEST';
  const setupDate=day(p.candles[episode.upthrust].time),testDate=episode.test==null?null:day(p.candles[episode.test].time);
  const remaining=active?(episode.test!=null?CONFIRM_WINDOW-(i-episode.test):TEST_WINDOW-(i-episode.upthrust)):null;
  const cancel=`Hủy cảnh báo nếu giá đóng lấy lại ${price(episode.rangeHigh)} VNĐ hoặc chạm đỉnh Upthrust ${price(episode.invalidation)} VNĐ.`;
  const next=confirmed?'Đối chiếu SL và kế hoạch quản trị của vị thế đang nắm giữ.':phase==='SETUP'?
    `Theo dõi nhịp hồi lên gần cản rồi đóng yếu với volume thấp trong ${remaining} phiên. ${cancel}`:phase==='TEST'?
      `Theo dõi giá đóng dưới ${price(episode.rangeLow-episode.tolerance*.2)} VNĐ cùng spread và khối lượng tăng trong ${remaining} phiên. ${cancel}`:
      'Theo dõi cấu trúc giá mới và các mốc rủi ro hiện tại.';
  return {ready,warning:active||confirmed,confirmed,phase,
    reason:`Upthrust ${setupDate} tại nền đã biết ${price(episode.rangeLow)}–${price(episode.rangeHigh)} VNĐ${testDate?' → No Demand '+testDate:''}${confirmed?' → SOW':''}.${detail?' '+detail:''}`,
    next,setupDate,testDate,confirmationDate:confirmed?day(p.candles[i].time):null,rangeLow:episode.rangeLow,
    rangeHigh:episode.rangeHigh,invalidation:episode.invalidation,remaining};
}
