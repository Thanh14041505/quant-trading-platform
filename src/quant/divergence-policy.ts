import type {Candle} from './types';
import type {Features} from './indicators';
export const DIVERGENCE_VERSION='DIV-STRICT-1';
export const DIVERGENCE_MAX_AGE=3;
export type Oscillator='RSI'|'MFI'|'MACD'|'CMF';
export type DivergenceKind='bull_reg'|'bull_hid'|'bear_reg'|'bear_hid';
export interface DivergenceGeometry {indicator:Oscillator;kind:DivergenceKind;a:number;b:number;aPrice:number;bPrice:number;oscA:number;oscB:number;confirmedAt:number;confirmationTime:number}
/** Predeclared research gates. RSI/MFI extremes are user-selected; other
 * cutoffs are hypotheses, not calibrated probabilities or universal levels. */
export function divergenceQuality(e:DivergenceGeometry,f:Features){
 const bull=e.kind.startsWith('bull'),hidden=e.kind.endsWith('hid'),a=e.oscA,b=e.oscB,atr=f.atr14[e.b];
 const reject=(reason:string)=>({ok:false,reason});
 if(![a,b,e.aPrice,e.bPrice].every(Number.isFinite)||e.aPrice<=0||e.bPrice<=0||e.b-e.a<5||e.b-e.a>60)return reject('Pivot/value invalid');
 const expected=e.kind==='bull_reg'?e.bPrice<e.aPrice&&b>a:e.kind==='bull_hid'?e.bPrice>e.aPrice&&b<a:e.kind==='bear_reg'?e.bPrice>e.aPrice&&b<a:e.bPrice<e.aPrice&&b>a;
 if(!expected)return reject('Price/oscillator geometry mismatch');
 if((e.indicator==='MFI'||e.indicator==='CMF')&&(!(f.volume[e.a]>0)||!(f.volume[e.b]>0)))return reject('Missing traded volume at pivot');
 if(atr==null||atr<=0)return reject('ATR warm-up missing');
 if(Math.abs(e.bPrice-e.aPrice)<Math.max(e.aPrice*.005,atr*.25))return reject('Price leg too small (<0.5% / 0.25ATR)');
 if(hidden){const m20=f.ma20[e.b],m50=f.ma50[e.b],old=f.ma20[e.b-3];if(m20==null||m50==null||old==null||!(bull?m20>m50&&m20>=old:m20<m50&&m20<=old))return reject('Hidden divergence lacks continuation trend at pivot B');}
 const delta=Math.abs(b-a);
 if(e.indicator==='RSI'||e.indicator==='MFI'){
  const low=e.indicator==='RSI'?30:25,high=e.indicator==='RSI'?70:75;
  if(!(bull?Math.min(a,b)<=low:Math.max(a,b)>=high))return reject(`${e.indicator}: neither pivot reaches ${bull?'≤'+low:'≥'+high}`);
  if(delta<5)return reject('Oscillator leg <5 points');
  return {ok:true,reason:`${e.indicator} ${a.toFixed(2)}→${b.toFixed(2)}; ≥1 pivot ${bull?'≤'+low:'≥'+high}; Δ≥5`};
 }
 if(e.indicator==='MACD'){
  if(!(bull?a<0&&b<0:a>0&&b>0))return reject('MACD pivots must be on reversal side of zero');
  if(Math.max(Math.abs(a),Math.abs(b))/atr<.5||delta/atr<.1)return reject('MACD depth <0.5ATR or leg <0.1ATR');
  return {ok:true,reason:`MACD/ATR14 depth ${(Math.max(Math.abs(a),Math.abs(b))/atr).toFixed(2)}, Δ ${(delta/atr).toFixed(2)}; both ${bull?'below':'above'}0`};
 }
 if(!(bull?Math.min(a,b)<=-.1:Math.max(a,b)>=.1)||delta+1e-12<.05)return reject('CMF needs one pivot beyond ±0.10 and leg ≥0.05');
 return {ok:true,reason:`CMF ${a.toFixed(3)}→${b.toFixed(3)}; ≥1 pivot ${bull?'≤−0.10':'≥+0.10'}; Δ≥0.05`};
}
/** Keep latest evidence per oscillator; expiry or invalidation cannot revive an older event. */
export function activeDivergences<T extends DivergenceGeometry>(c:Candle[],events:T[],i:number,maxAge=DIVERGENCE_MAX_AGE):T[]{
 const b=c[i];if(!b)return [];
 const latest=new Map<Oscillator,T>();
 for(const e of events){if(e.confirmedAt>i||e.confirmationTime>b.time)continue;const old=latest.get(e.indicator);if(!old||e.confirmedAt>old.confirmedAt||e.confirmedAt===old.confirmedAt&&e.kind.startsWith('bear'))latest.set(e.indicator,e);}
 return [...latest.values()].filter(e=>i-e.confirmedAt<=maxAge&&!c.slice(e.confirmedAt,i+1).some(b=>e.kind.startsWith('bull')?b.close<e.bPrice:b.close>e.bPrice)).sort((a,b)=>a.confirmedAt-b.confirmedAt||Number(a.kind.startsWith('bear'))-Number(b.kind.startsWith('bear')));
}
