import type {SmcSwingConfig} from './quant/smc-config';
import {closedFrameSeries} from './hold/technical.mjs';
import type { Candle } from './quant/types';
import { resample } from './quant/indicators';
import { computeTf } from './quant/ichimoku';
import type { IchiConfig } from './quant/ichimoku';
import { sma } from './quant/math';
export type Frame='D'|'W'|'M';
export interface Level {id:string;label:string;frame:Frame;value:number;strength:number;kind:'DG65'|'DG129'|'KUMO'|'MA'|'TENKAN'|'KIJUN';distancePct:number;role:'SUPPORT'|'RESISTANCE';near:boolean;broken:boolean;tested:boolean}
export interface BandRead {bars:number;ma9:number|null;ma20:number|null;ma50:number|null;ma200:number|null;mid:number|null;upper:number|null;lower:number|null;width:number|null;percentile:number|null;ratio:number|null;squeeze:boolean;maBase:boolean;maLoss:boolean;maSlopeUp:boolean;provisional:boolean}
export interface TechnicalMap {levels:Level[];bands:Record<Frame,BandRead>;missing:string[];tolerance:number;nearestSupport:Level|null;nearestResistance:Level|null;strongSupport:Level|null;strongResistance:Level|null;dgTest:Frame[];dgBroken:Frame[];kumoOverhead:boolean;config:IchiConfig&SmcSwingConfig}
const strength:Record<Frame,number>={D:1,W:2,M:3};
export function bandRead(c:Candle[],provisional=false):BandRead {
 const closes=c.map(x=>x.close),n=c.length,i=n-1;
 const ma9=sma(closes,9,i),ma20=sma(closes,20,i),ma50=sma(closes,50,i),ma200=sma(closes,200,i);
 const measure=(at:number)=>{const mid=sma(closes,20,at);if(mid==null||mid<=0)return null;let variance=0;for(let k=at-19;k<=at;k++)variance+=(closes[k]-mid)**2;const sd=Math.sqrt(variance/20);return {mid,upper:mid+2*sd,lower:mid-2*sd,width:4*sd/mid};};
 const current=measure(i),history:number[]=[];
 for(let at=Math.max(19,i-120);at<i;at++){const b=measure(at);if(b)history.push(b.width);}
 const sorted=[...history].sort((a,b)=>a-b),median=sorted.length?sorted[Math.floor(sorted.length/2)]:null;
 const percentile=current&&history.length>=20?history.filter(x=>x<=current.width).length/history.length*100:null;
 const ratio=current&&median!=null?(median>0?current.width/median:current.width===0?0:null):null;
 // Both a relative percentile and absolute contraction vs own history; not just a narrow-looking chart.
 const squeeze=percentile!=null&&ratio!=null&&((percentile<=20&&ratio<=.75)||(current!=null&&current.width<=.04&&ratio<=1));
 let touches=0;
 for(let at=Math.max(12,n-5);at<n;at++){const fast=[9].map(p=>sma(closes,p,at)).filter((v):v is number=>v!=null);if(fast.some(v=>Math.abs(closes[at]/v-1)<=.02))touches++;}
 const maBase=touches>=4&&ma9!=null;
 const prevMa=sma(closes,9,i-1),prevClose=closes[i-1];
 const maLoss=ma9!=null&&prevMa!=null&&n>=2&&closes[i]<ma9&&prevClose<prevMa;
 const older=sma(closes,9,i-3),maSlopeUp=ma9!=null&&older!=null&&ma9>=older;
 return {bars:n,ma9,ma20,ma50,ma200,...(current ?? {mid:null,upper:null,lower:null,width:null}),percentile,ratio,squeeze,maBase,maLoss,maSlopeUp,provisional};
}
export function buildTechnicalMap(c:Candle[],config:IchiConfig&SmcSwingConfig,tolerance=2,clock=Date.now()):TechnicalMap {
 const frames:Record<Frame,Candle[]>={D:c,W:resample(c,'week'),M:resample(c,'month')};
 const last=c.at(-1)!,price=last.close,levels:Level[]=[],missing:string[]=[];
 const bands={} as Record<Frame,BandRead>;
 for(const frame of ['D','W','M'] as Frame[]){
  const bars=frames[frame],ichi=computeTf(bars,config);
  bands[frame]=bandRead(bars,frame!=='D');
  const add=(value:number|null,kind:Level['kind'],suffix:string)=>{if(value==null){missing.push(`${frame} ${suffix}: thiếu lịch sử`);return;}const distancePct=(price/value-1)*100,near=Math.abs(distancePct)<=tolerance,broken=distancePct<-tolerance;
   levels.push({id:`${frame}-${suffix}`,label:`${suffix} ${frame}`,frame,value,strength:strength[frame],kind,distancePct,role:price>=value?'SUPPORT':'RESISTANCE',near,broken,tested:last.low<=value*(1+tolerance/100)&&last.low>=value*(1-tolerance/100)&&price>=value&&near});};
  for(const period of [9,20,50,200] as const)add(sma(bars.map(b=>b.close),period,bars.length-1),'MA',`MA${period}`);
  const lineIchi=frame==='D'?ichi:computeTf(closedFrameSeries(c,frame,clock).bars,config);
  add(lineIchi.tenkan,'TENKAN','Tenkan');add(lineIchi.kijun,'KIJUN','Kijun');
  add(ichi.dagger65,'DG65','DG65');add(ichi.dagger129,'DG129','DG129');
  if(ichi.cloudTop!=null&&ichi.cloudBot!=null){add(ichi.cloudTop,'KUMO','Kumo trên');add(ichi.cloudBot,'KUMO','Kumo dưới');}else missing.push(`${frame} Kumo: cần ${ichi.requiredCloud} nến`);
 }
 const supports=levels.filter(x=>x.role==='SUPPORT').sort((a,b)=>b.value-a.value||b.strength-a.strength);
 const resistances=levels.filter(x=>x.role==='RESISTANCE').sort((a,b)=>a.value-b.value||b.strength-a.strength);
 const strong=(a:Level[])=>[...a].sort((a,b)=>b.strength-a.strength||Math.abs(a.distancePct)-Math.abs(b.distancePct))[0] ?? null;
 const dg=levels.filter(l=>l.kind==='DG65'||l.kind==='DG129');
 return {levels,bands,missing,tolerance,nearestSupport:supports[0] ?? null,nearestResistance:resistances[0] ?? null,strongSupport:strong(supports.filter(x=>x.near)),strongResistance:strong(resistances.filter(x=>x.near)),dgTest:(['M','W','D'] as Frame[]).filter(tf=>dg.some(x=>x.frame===tf&&x.tested)),dgBroken:(['M','W','D'] as Frame[]).filter(tf=>dg.some(x=>x.frame===tf&&x.broken&&c.slice(-8,-1).some(bar=>bar.close>=x.value*(1-tolerance/100)))),kumoOverhead:levels.some(x=>x.kind==='KUMO'&&x.role==='RESISTANCE'&&x.near),config};
}
export interface AllocationStep {stage:string;shares:number;cash:number;condition:string}
export function allocatePosition(totalShares:number,entryHigh:number,tp1:number,feePct:number):AllocationStep[] {
 const lots=Math.max(0,Math.floor(totalShares/100));if(!lots)return [];
 // Reserve 50/30/20 by lots. A one-lot ticket is one entry, never fractional/odd-lot advice.
 const first=Math.max(1,Math.floor(lots*.5)),second=Math.floor(lots*.3),third=lots-first-second;
 return [{stage:'Lệnh đầu',lots:first,condition:'Chỉ vào khi checklist kích hoạt đạt và giá còn trong entry.'},{stage:'Gia tăng 1',lots:second,condition:'Chỉ sau retest giữ vùng, không bình quân xuống dưới SL.'},{stage:'Gia tăng 2',lots:third,condition:`Chỉ sau breakout xác nhận; dưới TP1 ${tp1.toFixed(0)} VNĐ và phải tính lại R:R / rủi ro.`}].filter(x=>x.lots>0).map(x=>({stage:x.stage,shares:x.lots*100,cash:x.lots*100*entryHigh*(1+feePct/100),condition:x.condition}));
}
