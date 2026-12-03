import type {Candle} from './quant/types';
import type {Features} from './quant/indicators';
import {significantZigZag} from './quant/smc';
import {smcSwingFraction} from './quant/smc-config';
import {vnDateFromUnix as day} from './quant/dates';
import {buildTechnicalMap} from './technical';
import {contextualTargets,confirmedHighTargets,targetLevel,supplyRejections,recentRejection} from './trade-structure';
import type {TargetLevel} from './trade-structure';
import type {Settings} from './model';
export interface ContinuationAnchor {index:number;session:string;expiresIndex:number;period:5|20;ceiling:number;floor:number;low:number;high:number;sl:number;atr:number;projectedTarget:number;projectionSource:string;invalidated:boolean;expired:boolean}
/** Same-sized wave projection after a confirmed higher low and reclaim of B.
 * It is geometric context, not a known supply zone or a promised return. */
export function swingProjection(c:Candle[],s:Settings){
 const [a,b,l]=significantZigZag(c,smcSwingFraction(s)).slice(-3);
 if(!a||a.kind!=='L'||b?.kind!=='H'||l?.kind!=='L'||l.price<=a.price||b.price<=l.price||c.length-1-l.confirmedI>60||c.at(-1)!.close<=b.price)return null;
 return {target:l.price+b.price-a.price,source:`Sóng tương đương AB=CD · C ${l.price.toFixed(0)} + (B ${b.price.toFixed(0)} − A ${a.price.toFixed(0)}) · xác nhận C ${day(c[l.confirmedI].time)} · DỰ PHÓNG`};
}
/** CONT-1: one immutable event per episode. New rolling highs cannot move an active event.
 * All signal inputs and the stop are known at event close; no hypothetical intraday fill. */
export function continuationAnchor(c:Candle[],f:Features,s:Settings):ContinuationAnchor|null {
 let active:ContinuationAnchor|null=null;
 // Walk from the same start on every prefix: truncating the event search would re-anchor episodes.
 for(let i=60;i<c.length;i++){
  if(active&&i>active.index){active.invalidated ||= c[i].low<=active.sl;active.expired=i>active.expiresIndex;if(!active.invalidated&&!active.expired)continue;}
  const atr=f.atr14[i],ma20=f.ma20[i],ma50=f.ma50[i],old50=f.ma50[i-5],cmf=f.cmf20[i];
  if(atr==null||atr<=0||ma20==null||ma50==null||old50==null||cmf==null||cmf<0||ma50<=old50||c[i].close<=ma20||ma20<=ma50)continue;
  const b=c[i],loc=b.high>b.low?(b.close-b.low)/(b.high-b.low):0;
  if(b.close<=b.open||loc<.55)continue;
  for(const period of [20,5] as const){
   const base=c.slice(i-period,i),ceiling=Math.max(...base.map(b=>b.high)),floor=Math.min(...base.map(b=>b.low));
   const avg=c.slice(i-20,i).reduce((v,b)=>v+b.volume,0)/20;
   const pause=base.slice(1).filter((b,j)=>b.close<=base[j].close).length;
   if(base.some(b=>b.volume<=0)||avg<=0||b.volume/avg<(period===20?1.3:1)||b.close<=ceiling||c[i-1].close>ceiling||period===5&&(pause<2||ceiling-floor>4*atr))continue;
   const buffer=Math.max(.25*atr,ceiling*.003),low=ceiling-buffer*.3,high=ceiling+Math.max(atr,ceiling*.025),sl=Math.min(period===20?Math.min(ceiling,b.low):floor,low-buffer)-buffer;
   // Breakout cap is fixed at event close. A gap beyond it is not retroactively executable.
   if(b.close>high)continue;
   const prefix=c.slice(0,i+1),zz=significantZigZag(prefix,smcSwingFraction(s));
   const [a,h,l]=zz.slice(-3),abc=a?.kind==='L'&&h?.kind==='H'&&l?.kind==='L'&&l.price>a.price&&h.price>l.price&&i-l.confirmedI<=60&&ceiling>=h.price*.98;
   const projectedTarget=abc?l.price+h.price-a.price:ceiling+(ceiling-floor);
   const projectionSource=abc?`Sóng tương đương AB=CD · C ${l.price.toFixed(0)} + (B ${h.price.toFixed(0)} − A ${a.price.toFixed(0)}) · xác nhận C ${day(c[l.confirmedI].time)} · DỰ PHÓNG`:`Measured move nền ${period} phiên · ${ceiling.toFixed(0)} + (${ceiling.toFixed(0)} − ${floor.toFixed(0)}) · DỰ PHÓNG`;
   active={index:i,session:day(b.time),expiresIndex:i+8,period,ceiling,floor,low,high,sl,atr,projectedTarget,projectionSource,invalidated:false,expired:false};break;
  }
 }
 return active;
}
/** Freeze the whole resistance map at the same event, including closed W/M availability. */
export function continuationLevels(c:Candle[],a:ContinuationAnchor,s:Settings):TargetLevel[]{
 const prefix=c.slice(0,a.index+1),clock=Date.parse(a.session+'T16:15:00+07:00'),technical=buildTechnicalMap(prefix,s,s.dgTolerance,clock);
 const levels:TargetLevel[]=[...technical.levels.map(l=>{const t=targetLevel(l),rejected=recentRejection(prefix,t.value,a.atr)||supplyRejections(prefix,t.value,a.atr)>=2;return {...t,major:t.major||rejected,barrier:rejected};}),...confirmedHighTargets(prefix,a.atr)];
 return contextualTargets(levels,s.targetPolicy==='CONTEXTUAL',a.projectedTarget>a.high);
}
