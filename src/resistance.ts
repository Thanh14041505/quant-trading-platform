import type {Candle} from './quant/types';
import type {TargetZone} from './trade-structure';
import {clusterTargets,confirmedHighTargets,targetLevel} from './trade-structure';
import type {Analysis} from './model';
import {computeFeatures} from './quant/indicators';
import {closedDaily} from './money-flow/pack';
import {vnDateFromUnix as day} from './quant/dates';
export const RESISTANCE_VERSION='RES-2';
export type ResistanceGrade='STRONG'|'MODERATE'|'THIN'|'UNTESTED'|'INSUFFICIENT';
export const RESISTANCE_LABELS:Record<ResistanceGrade,string>={STRONG:'Cản mạnh theo phản ứng',MODERATE:'Có phản ứng cản',THIN:'Ít bằng chứng cản',UNTESTED:'Chưa được kiểm thử',INSUFFICIENT:'Chưa đủ dữ liệu'};
export interface ResistanceEpisode {from:string;to:string;bars:number;rejectionDate:string|null;knownDate:string|null;rvol:number|null;retreatAtr:number|null;pending:boolean;missingPath:boolean}
export interface ResistanceRead {
 score:number|null; zone:TargetZone;window:20|40;available:number;asOf:string|null;grade:ResistanceGrade;status:'OVERHEAD'|'TESTING'|'ABOVE'|'RETIRED';
 low:number;high:number;tolerance:number;episodes:ResistanceEpisode[];rejections:number;qualified:number;activeQualified:number;highVolumeRejections:number;lastRejection:string|null;lastBreak:string|null;
 contactVolumePct:number|null;estimatedVolumePct:number|null;zeroVolume:number;against:string[];reason:string;
}
const median=(v:number[])=>{if(!v.length)return null;const a=[...v].sort((a,b)=>a-b),k=Math.floor(a.length/2);return a.length%2?a[k]:(a[k-1]+a[k])/2;};
export {median as resistanceMedian};
/** Retrospective reaction to a FIXED current price zone. Not a historical moving-line test,
 * volume-at-price feed, order book, inventory model, signal or execution gate. */
export function resistanceAt(c:Candle[],zone:TargetZone,window:20|40,atrSeries?:Array<number|null>):ResistanceRead{
 if(![20,40].includes(window)||!Number.isFinite(zone.low)||!Number.isFinite(zone.high)||zone.low<=0||zone.high<zone.low)throw Error('Vùng cản/cửa sổ không hợp lệ.');
 const f=atrSeries??computeFeatures(c).atr14,last=c.at(-1),n=c.length,start=Math.max(0,n-window),sample=c.slice(start),atr=f.at(-1),tol=Math.max(zone.low*.003,(atr??0)*.25),low=zone.low-tol,high=zone.high+tol;
 const episodes:ResistanceEpisode[]=[],groups:number[][]=[];let contactVolume=0,estimated=0,totalVolume=0,zeroVolume=0,lastBreakI=-1;
 for(let i=start;i<n;i++){
  const b=c[i];if(!(b.volume>0)){zeroVolume++;continue;}totalVolume+=b.volume;
  // Uniform allocation is an explicit OHLCV approximation, never actual volume traded at each price.
  const overlap=Math.max(0,Math.min(b.high,high)-Math.max(b.low,low));estimated+=b.volume*(b.high>b.low?overlap/(b.high-b.low):b.close>=low&&b.close<=high?1:0);
  if(i>0&&c[i-1].volume>0&&b.close>high&&c[i-1].close>high)lastBreakI=i;
  const touch=b.high>=low&&b.low<=high,g=groups.at(-1),continuing=g!=null&&i-g.at(-1)!<=2;
  if(!touch||!continuing&&(i===0||c[i-1].close>=low))continue;contactVolume+=b.volume;if(continuing)g!.push(i);else groups.push([i]);
 }
 let rejectionN=0,qualified=0,activeQualified=0,highVolumeRejections=0,qualifiedHighVolume=0,lastRejectionI=-1,recentQualified=false,reactivated=false;
 for(const indices of groups){
  // First rejection per independent episode: never cherry-pick its highest-volume bar.
  const j=indices.find(i=>{const b=c[i],span=b.high-b.low,loc=span>0?(b.close-b.low)/span:1,wick=span>0?(b.high-Math.max(b.open,b.close))/span:0;return b.close<low&&(loc<=.5||wick>=.25);});
  const pending=j!=null&&j+3>=n,path=j==null?[]:c.slice(j+1,j+4),missingPath=path.some(b=>!(b.volume>0)),avg=j!=null&&j>=20?c.slice(j-20,j).reduce((s,b)=>s+b.volume,0)/20:null,rvol=j!=null&&avg!=null&&avg>0?c[j].volume/avg:null;
  const localAtr=j!=null?f[j]:null,retreat=j!=null&&!pending&&!missingPath&&localAtr!=null&&localAtr>0?Math.max(0,(low-Math.min(c[j].close,...path.map(b=>b.close)))/localAtr):null;
  if(j!=null){rejectionN++;lastRejectionI=Math.max(lastRejectionI,j);if(rvol!=null&&rvol>=1.2)highVolumeRejections++;if(retreat!=null&&retreat>=.75){qualified++;if(j>lastBreakI){activeQualified++;if(rvol!=null&&rvol>=1.2)qualifiedHighVolume++;if(n-1-j<=10)recentQualified=true;reactivated=true;}}}
  episodes.push({from:day(c[indices[0]].time),to:day(c[indices.at(-1)!].time),bars:indices.length,rejectionDate:j!=null?day(c[j].time):null,knownDate:j!=null&&!pending&&!missingPath?day(c[j+3].time):null,rvol,retreatAtr:retreat,pending,missingPath});
 }
 const enough=sample.length===window&&sample.length-zeroVolume>=Math.ceil(window*.8)&&atr!=null&&atr>0;
 const status:ResistanceRead['status']=last&&last.close>high?'ABOVE':lastBreakI>=0&&!reactivated?'RETIRED':last&&last.close>=low?'TESTING':'OVERHEAD';
 const grade:ResistanceGrade=!enough?'INSUFFICIENT':!episodes.length?'UNTESTED':activeQualified>=2&&qualifiedHighVolume>=1&&recentQualified?'STRONG':activeQualified>=1?'MODERATE':'THIN';
 const against:string[]=[];
 if(status==='ABOVE'||status==='RETIRED')against.push('Đã có giá trên vùng hoặc hai close vượt vùng; không dùng nhãn phản ứng cũ như cản còn nguyên hiệu lực.');
 if(!recentQualified&&qualified)against.push('Không có đợt từ chối đủ hậu kiểm trong10 phiên gần nhất; bằng chứng có thể đã cũ.');
 if(episodes.some(e=>e.pending))against.push('Có đợt chưa đủ3 phiên sau từ chối; không tính vào số đợt đủ phản ứng.');
 if(episodes.some(e=>e.missingPath))against.push('Có phiên volume0 trong hậu kiểm; không coi giá đứng yên là phản ứng hợp lệ.');
 if(episodes.length>qualified)against.push('Không phải mọi đợt chạm đều bị từ chối đủ0.75 ATR; nhiều lần chạm cũng có thể đi kèm hấp thụ hoặc cạn cung.');
 if(!highVolumeRejections)against.push('Chưa có nến từ chối với RVOL≥1.2; volume lớn ở vùng tự nó không chứng minh lực bán.');
 if(zone.high-zone.low>2*(atr??0))against.push('Vùng rộng hơn2 ATR; số đợt chạm/volume dễ tăng do độ rộng vùng, cần xem từng mép.');
 const reason=!enough?'Thiếu số phiên hoặc độ phủ giao dịch/ATR để gắn mức bằng chứng.':!episodes.length?'Giá chưa kiểm thử vùng này trong cửa sổ; không kết luận cản yếu.':`${activeQualified} đợt sau lần vượt gần nhất (${qualified}/${episodes.length} đợt trong cả cửa sổ) có từ chối và lùi≥0.75 ATR trong3 phiên hậu kiểm; ${highVolumeRejections} đợt từ chối RVOL≥1.2.`;
 // Chỉ tính đợt từ chối đã hậu kiểm sau lần vượt gần nhất.
 const score=!enough?null:status==='ABOVE'||status==='RETIRED'?0:
   Math.min(3,activeQualified)*15+Math.min(2,qualifiedHighVolume)*10+(recentQualified?15:0);
 return {score,zone,window,available:sample.length,asOf:last?day(last.time):null,grade,status,low,high,tolerance:tol,episodes,rejections:rejectionN,qualified,activeQualified,highVolumeRejections,lastRejection:lastRejectionI>=0?day(c[lastRejectionI].time):null,lastBreak:lastBreakI>=0?day(c[lastBreakI].time):null,contactVolumePct:totalVolume>0?contactVolume/totalVolume*100:null,estimatedVolumePct:totalVolume>0?estimated/totalVolume*100:null,zeroVolume,against,reason};
}
export function buildResistanceReport(a:Analysis){
 const c=closedDaily(a.feed.candles,a.feed.fetchedAt),features=computeFeatures(c),atr=features.atr14.at(-1)??0,reference=c.at(-1)?.close??0;
 const zones:TargetZone[]=[];
 const pinned:TargetZone[]=[];
 const add=(z:TargetZone,pin=false)=>{if(!Number.isFinite(z.low)||!Number.isFinite(z.high)||z.low<=0||z.high<z.low||!pin&&z.high<reference*.98)return;const old=zones.find(v=>Math.abs(v.low-z.low)<=Math.max(reference*.002,atr*.15)&&Math.abs(v.high-z.high)<=Math.max(reference*.002,atr*.15));if(old){if(pin&&!pinned.includes(old))pinned.push(old);old.labels=[...new Set([...old.labels,...z.labels])];return;}const copy={...z,labels:[...z.labels]};zones.push(copy);if(pin)pinned.push(copy);};
 for(const [i,z] of (a.ticket?.obstacles??[]).entries())add({...z,labels:[`Cản ${i+1} (ticket)`,...z.labels]},true);if(a.ticket?.tp1Zone)add({...a.ticket.tp1Zone,labels:['TP1',...a.ticket.tp1Zone.labels]},true);if(a.ticket?.tp2Zone)add({...a.ticket.tp2Zone,labels:['TP2',...a.ticket.tp2Zone.labels]},true);
 const levels=[...a.technical.levels.filter(l=>l.value>=reference).map(targetLevel),...confirmedHighTargets(c,atr).filter(l=>l.major&&l.value>=reference)];
 for(const z of clusterTargets(levels,reference,atr))add(z);
 const preferred=pinned.slice(0,20),candidates=[...preferred,...zones.filter(z=>!pinned.includes(z)).sort((a,b)=>a.low-b.low).slice(0,Math.max(0,20-preferred.length))].sort((a,b)=>a.low-b.low),reads={20:candidates.map(z=>resistanceAt(c,z,20,features.atr14)),40:candidates.map(z=>resistanceAt(c,z,40,features.atr14))};
 return {version:RESISTANCE_VERSION,session:c.at(-1)?day(c.at(-1)!.time):null,source:a.feed.source,fetchedAt:a.feed.fetchedAt,excludedIntraday:c.length<a.feed.candles.length,reads};
}
export function matchResistance(reads:ResistanceRead[]|undefined,z:TargetZone){return reads?.find(r=>Math.abs(r.zone.low-z.low)<1e-8&&Math.abs(r.zone.high-z.high)<1e-8)??reads?.filter(r=>Math.abs(r.zone.low-z.low)<=Math.max(z.low*.002,r.tolerance)&&Math.abs(r.zone.high-z.high)<=Math.max(z.high*.002,r.tolerance)).sort((a,b)=>(Math.abs(a.zone.low-z.low)+Math.abs(a.zone.high-z.high))-(Math.abs(b.zone.low-z.low)+Math.abs(b.zone.high-z.high)))[0];}
