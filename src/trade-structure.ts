import type {Level} from './technical';
import type {Candle} from './quant/types';

export interface TargetLevel {value:number;label:string;kind:'MA'|'DG'|'KUMO'|'TENKAN'|'KIJUN'|'VP'|'SWING'|'RANGE';frame:'D'|'W'|'M';major:boolean;reactionAtr?:number;upper?:number;note?:string;score?:number|null;barrier?:boolean}
export interface TargetZone {low:number;high:number;labels:string[];major:boolean;score?:number|null;barrier?:boolean;notes?:string[]}
export interface TargetStructure {entryAnchor?:number;levels:TargetLevel[];atr:number;minProfitPct:number;stopSource:string}

/** Bounded-span clustering: no chain of small gaps can merge a whole trend. */
export function clusterTargets(levels:TargetLevel[],reference:number,atr:number):TargetZone[] {
 const tolerance=Math.max(reference*.0075,Math.max(0,atr)*.5),zones:TargetZone[]=[];
 let start=0;
 for(const l of [...levels].filter(l=>Number.isFinite(l.value)&&l.value>0).sort((a,b)=>a.value-b.value||a.label.localeCompare(b.label))){
  const z=zones.at(-1),high=Math.max(l.value,l.upper ?? l.value);
  if(z&&l.value-start<=tolerance){
   if(l.major&&!z.major){z.low=l.value;z.high=high;}else if(l.major===z.major){z.low=Math.min(z.low,l.value);z.high=Math.max(z.high,high);}
   if(l.score!=null&&(!z.major||l.major))z.score=l.major&&!z.major?l.score:Math.max(z.score??0,l.score);
   z.major ||= l.major;if(l.barrier)z.barrier=true;if(l.note)z.notes=[...new Set([...(z.notes??[]),l.note])];if(!z.labels.includes(l.label))z.labels.push(l.label);
  }else {start=l.value;zones.push({low:l.value,high,labels:[l.label],major:l.major,...(l.score!==undefined?{score:l.score}:{}),...(l.barrier?{barrier:true}:{}),...(l.note?{notes:[l.note]}:{})});}
 }
 return zones;
}

/** Near dynamic lines are obstacles, not automatically profit objectives. A known supply
 * rejection remains a blocking obstacle. Structural SWING/RANGE objectives are never skipped
 * merely because their return or R:R is inconvenient. */
export function classifyTargetLevels(levels:TargetLevel[],reference:number,atr:number,minProfitPct:number):TargetLevel[]{
 const noise=Math.max(reference*minProfitPct/100,Math.max(0,atr));
 return levels.map(l=>l.kind!=='SWING'&&l.kind!=='RANGE'&&l.value-reference<=noise?{...l,major:false,note:l.barrier?'Cản gần có bằng chứng từ chối giá; cần vượt/xác nhận trước khi mở mới.':'Mốc động gần vùng vào: checkpoint quản trị, chưa đủ làm mục tiêu lợi nhuận độc lập.'}:l);
}

/** Reactions at this price band, not historical values of today's moving average. */
export function supplyRejections(c:Candle[],value:number,atr:number):number {
 const tol=Math.max(atr*.25,value*.005);let count=0,last=-10;
 for(let i=Math.max(20,c.length-40);i<c.length;i++){
  const b=c[i],v=c.slice(i-20,i).reduce((a,b)=>a+b.volume,0)/20;
  if(i-last>=3&&b.high>=value-tol&&b.high<=value+tol*2&&b.close<value-value*.003&&b.close<b.open&&v>0&&b.volume>=v*1.2){count++;last=i;}
 }return count;
}

export function confirmedHighTargets(c:Candle[],atr:number,frame:TargetLevel['frame']='D'):TargetLevel[]{
 const out:TargetLevel[]=[];
 for(let i=Math.max(3,c.length-250);i+3<c.length;i++){
  const h=c[i].high,w=c.slice(i-3,i+4);if(!w.every((b,k)=>k===3||(k<3?b.high<=h:b.high<h)))continue;
  const decline=h-Math.min(...c.slice(i+1,Math.min(c.length,i+11)).map(b=>b.low));
  const active=swingIsActive(c,h,i+3,atr);out.push({value:h,kind:'SWING',frame,label:`Swing high ${frame} · ${new Date(c[i].time*1000).toISOString().slice(0,10)}${active?'':' · đã vượt'}`,reactionAtr:atr>0?decline/atr:undefined,major:active&&decline>=atr*1.5});
 }return out;
}

/** A dagger pair is one support/reclaim thesis, not entry on one and TP on the other. */
export function daggerSupportPlan(selected:Level,levels:Level[],atr:number,tolerancePct:number){
 const members=levels.filter(l=>l.frame===selected.frame&&(l.kind==='DG65'||l.kind==='DG129')&&Math.abs(l.value/selected.value-1)<=Math.min(1.5,tolerancePct)/100);
 if(!members.some(l=>l.id===selected.id))members.push(selected);
 const bottom=Math.min(...members.map(l=>l.value)),top=Math.max(...members.map(l=>l.value));
 const buffer=Math.max(Math.max(0,atr)*.25,bottom*.003);
 const low=top*.995;
 return {low,high:top*(1+Math.min(.01,tolerancePct/200)),sl:Math.min(bottom-buffer,low-buffer),bottom,top,
  ids:members.map(l=>l.id),labels:members.map(l=>l.label),stopSource:`Dưới cụm ${members.map(l=>l.label).join(' + ')} (${bottom.toFixed(0)}–${top.toFixed(0)}) và mép dưới vùng vào; trừ đệm max(0.25 ATR14, 0.3% đáy cụm)`};
}

export function targetLevel(l:Level):TargetLevel {
 const period=l.kind==='MA'?Number(l.label.match(/MA(\d+)/)?.[1]):0;
 // Daily fast averages are checkpoints; higher-frame averages remain material barriers.
 return {value:l.value,label:l.label,kind:l.kind==='DG65'||l.kind==='DG129'?'DG':l.kind,frame:l.frame,
  major:l.kind==='TENKAN'?false:l.kind==='KIJUN'?l.frame!=='D':l.kind!=='MA'||period>=50||l.frame!=='D'&&period>=20};
}

/** A broken historical high is not forever a fresh overhead resistance.
 * Only evidence known in this prefix is used. Retired levels remain checkpoints.
 */
export function swingIsActive(c:Candle[],value:number,confirmedAt:number,atr:number):boolean {
 const buffer=Math.max(atr*.25,value*.005);
 let broken=false;
 for(let i=confirmedAt+1;i<c.length;i++)if(c[i].close>value+buffer&&c[i-1].close>value+buffer){broken=true;break;}
 return !broken||recentRejection(c,value,atr);
}
export function recentRejection(c:Candle[],value:number,atr:number):boolean {
 const start=Math.max(20,c.length-5);
 for(let i=start;i<c.length;i++){
  const b=c[i],avg=c.slice(i-20,i).reduce((s,b)=>s+b.volume,0)/20;
  if(b.high>=value-Math.max(atr*.15,value*.003)&&b.close<value-value*.003&&b.close<b.open&&avg>0&&b.volume>=avg*1.2)return true;
 }
 return false;
}

/** TARGETS-3: price structure decides significance before entry economics are checked.
 * Only use in a confirmed MA20/50 uptrend with nonnegative CMF. Unknown structure stays conservative. */
export function contextualTargets(levels:TargetLevel[],enabled:boolean,hasProjection=false):TargetLevel[]{
 if(!enabled)return levels.map(l=>({...l}));
 const classified=levels.map(l=>{const minorSwing=l.kind==='SWING'&&l.frame==='D'&&l.reactionAtr!=null&&l.reactionAtr<3;
 const dynamic=l.kind==='MA'||l.kind==='VP'||l.kind==='TENKAN'||l.kind==='KIJUN'&&l.frame==='D';
 return l.major&&!l.barrier&&(minorSwing||dynamic)?{...l,major:false,note:minorSwing?'Swing D phản ứng dưới3 ATR, chưa có cung từ chối đủ quy tắc: checkpoint trong uptrend; vẫn có thể quay đầu.':'Đường động chưa có phản ứng cung: checkpoint, không tự là mục tiêu chính trong uptrend.'}:{...l};});
 // Without an independent objective, keep the original map rather than hide the only available target.
 return classified.some(l=>l.major)||hasProjection?classified:levels.map(l=>({...l}));
}
