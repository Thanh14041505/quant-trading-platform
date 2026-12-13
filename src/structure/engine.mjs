import {prepareFrame} from '../research.ts';
import {DEFAULT_ICHI} from '../quant/ichimoku.ts';
import {technicalContext} from './technical-context.ts';
import {priceVolumeAt} from '../price-volume.ts';
import {flowLabels} from '../effort-result.ts';
import {computeFeatures} from '../quant/indicators.ts';
import {confirmedPivots} from '../quant/pivots.ts';
import {vnDateFromUnix} from '../quant/dates.ts';
import {chartZones} from '../quant/chart-zones.ts';
import {closedChartFrame,trendLines} from '../quant/chart-structure.ts';
import {candlePatternsAt,CANDLE_PATTERN_GROUPS} from '../quant/candle-patterns.ts';
import {rangeAt} from '../money-flow/range.ts';
import {darvasAt,boxState} from './boxes.mjs';

export function impulse(bars,f=computeFeatures(bars)){
 const reads=[];
 for(const [name,series,mid] of [['RSI',f.rsi14,50],['MFI',f.mfi14,50],['CMF',f.cmf20,0],['MACD histogram',f.macdHist,0]]){
  const v=series.slice(-4);
  if(v.length!==4||!v.every(Number.isFinite))continue;
  const last=v[3],delta=last-v[0];
  const up=last<mid&&delta>0&&last>v[2]&&v[2]>v[1],down=last>mid&&delta<0&&last<v[2]&&v[2]<v[1];
  reads.push({name,last,delta,up,down});
 }
 return {reads,up:reads.filter(x=>x.up).length,down:reads.filter(x=>x.down).length};
}
export function candlePatterns(bars){
 if(bars.length<6)return [];
 const a=bars.at(-2),b=bars.at(-1),prior=bars.at(-6);
 const body=Math.abs(b.close-b.open),span=b.high-b.low,out=candlePatternsAt(bars).flatMap(p=>[p.label,CANDLE_PATTERN_GROUPS[p.group]]);
 if(!(span>0))return out;
 if(body<=.08*span)out.push('Doji · lưỡng lự');
 const c=bars.at(-3),small=Math.abs(a.close-a.open)<.4*Math.abs(c.close-c.open),mid=(c.open+c.close)/2;
 if(small&&c.close<prior.close&&c.close<c.open&&a.low<=c.low&&b.close>b.open&&b.close>mid)out.push('Sao mai · ứng viên đảo tăng');
 if(small&&c.close>prior.close&&c.close>c.open&&a.high>=c.high&&b.close<b.open&&b.close<mid)out.push('Sao hôm · ứng viên đảo giảm');
 return out;
}
export function channel(bars,availableTimes=[]){
 const end=bars.length-1;
 const line=trendLines(bars.slice(0,-1)).sort((a,b)=>b.confirmedIndex-a.confirmedIndex)[0];
 if(!line)return null;
 const rising=line.side==='RISING',start=line.first.index;
 const at=i=>line.first.price+line.slope*(i-start);
 const width=Math.max(...bars.slice(start,line.confirmedIndex+1).map((b,j)=>rising?b.high-at(start+j):at(start+j)-b.low));
 if(!(width>0))return null;
 const low=at(end)-(rising?0:width),high=low+width;
 const knownIndex=line.confirmedIndex;
 return {start,slope:line.slope,low,high,knownIndex,knownTime:availableTimes[knownIndex]??bars[knownIndex].time,
  state:bars[end].close<low?'Phá xuống kênh':bars[end].close>high?'Phá lên kênh':rising?'Kênh tăng':'Kênh giảm'};
}
const FORMATION_RVOL=1.1;
const PHASE_ORDER={FORMING:0,BREAKOUT_UNCONFIRMED:1,CONFIRMED:2};
/**
 * @typedef {{i:number,price:number}} FormationPoint
 * @typedef {FormationPoint&{kind?:'H'|'L',role:string,label:string}} FormationAnchor
 * @typedef {{role:string,points:FormationPoint[]}} FormationLine
 * @typedef {{fromIndex:number,toIndex:number,depthPct:number}} FormationContraction
 * @typedef {{contractions?:FormationContraction[],dryVolumeRatio?:number,[k:string]:number|FormationContraction[]|undefined}} FormationEvidence
 * @typedef {'FORMING'|'BREAKOUT_UNCONFIRMED'|'CONFIRMED'} FormationPhase
 * @typedef {{
 *   id:string,family:string,name:string,sign:'tăng'|'giảm',level:number,stop:number,height:number,target:number|null,
 *   state:'Vừa xác nhận'|'Đang tạo',phase:FormationPhase,points:number[],anchors:FormationAnchor[],
 *   geometry:{lines:FormationLine[]},knownIndex:number,knownTime:number,breakoutIndex:number|null,
 *   breakoutTime:number|null,rvol:number|null,volumeThreshold:number,evidence?:FormationEvidence
 * }} StructureFormation
 */
const ownPoint=(i,price)=>({i,price});
const draw=(role,points)=>({role,points:points.map(({i,price})=>({i,price}))});
const horizontal=value=>()=>value;
const similar=(a,b)=>Math.abs(a-b)<=.035*Math.min(a,b);
const orientation=sign=>sign>0?'tăng':'giảm';
const knownFrom=points=>Math.max(...points.map(p=>p.confirmedI));
const toAnchor=(point,role,label)=>({i:point.i,price:point.price,kind:point.kind,role,label});
function between(a,b){
 const slope=(b.price-a.price)/(b.i-a.i);
 return i=>a.price+slope*(i-a.i);
}
function boundary(role,at,start,end){return draw(role,[ownPoint(start,at(start)),ownPoint(end,at(end))]);}
function volumeMean(bars,min){
 const values=bars.map(bar=>bar.volume);
 if(values.length<min||values.some(value=>!Number.isFinite(value)||value<0)
   ||values.filter(value=>value>0).length<Math.ceil(values.length*.8))return null;
 return values.reduce((sum,value)=>sum+value,0)/values.length;
}
function alternatingPivots(pivots,end){
 const p=[];
 for(const point of pivots){
  if(!Number.isInteger(point.i)||point.i<0||point.confirmedI<point.i||point.confirmedI>=end||!Number.isFinite(point.confirmedI)
   ||!Number.isFinite(point.price)||point.price<=0||!['H','L'].includes(point.kind))continue;
  const old=p.at(-1);
  if(old&&old.i>=point.i)continue;
  if(old?.kind===point.kind){if(point.kind==='H'?point.price>=old.price:point.price<=old.price)p[p.length-1]=point;}
  else p.push(point);
 }
 return p;
}
function formationReader(bars,availableTimes){
 const end=bars.length-1;
 const avg=volumeMean(bars.slice(Math.max(0,end-10),end),5), vol=bars[end].volume;
 const rvol=avg&&Number.isFinite(vol)&&vol>0?vol/avg:null;
 const timeAt=i=>availableTimes[i]??bars[i].time;
 return ({family,name,sign,points,trigger,invalid,height,lines,anchors,evidence})=>{
  const knownIndex=knownFrom(points),level=trigger(end),stop=invalid(end);
  if(knownIndex>=end||!(level>0&&stop>0&&height>0)||sign*(level-stop)<=0)return null;
  for(let i=knownIndex;i<=end;i++){
   const close=bars[i].close;
   if(!Number.isFinite(close)||sign*(close-invalid(i))<0||i<end&&sign*(close-trigger(i))>0)return null;
  }
  const crossed=sign*(bars[end].close-level)>0;
  const confirmed=crossed&&rvol!=null&&rvol>=FORMATION_RVOL;
  const phase=confirmed?'CONFIRMED':crossed?'BREAKOUT_UNCONFIRMED':'FORMING';
  const target=level+sign*height;
  return {
   id:[family,sign,...points.map(p=>bars[p.i].time)].join(':'),family,name,sign:orientation(sign),level,stop,height,target:target>0?target:null,
   state:confirmed?'Vừa xác nhận':'Đang tạo',phase,points:points.map(p=>p.i),
   anchors:anchors??points.map(p=>toAnchor(p,p.kind==='H'?'high':'low',p.kind==='H'?'Đỉnh':'Đáy')),
   geometry:{lines},knownIndex,knownTime:timeAt(knownIndex),breakoutIndex:crossed?end:null,breakoutTime:crossed?timeAt(end):null,
   rvol,volumeThreshold:FORMATION_RVOL,evidence,
  };
 };
}
function classicReversals(bars,p,emit){
 const end=bars.length-1,[a,n,b]=p.slice(-3),q=p.slice(-5);
 if(!b||end-b.i>25||a.i<5)return;
 const sign=b.kind==='L'?1:-1;
 const preceded=x=>x.i>=5&&sign*(bars[x.i-5].close-x.price)>0;
 const extreme=points=>horizontal(sign>0?Math.min(...points.map(x=>x.price)):Math.max(...points.map(x=>x.price)));
 const add=(family,name,points,trigger,height,labels)=>emit({family,name,sign,points,trigger,invalid:extreme(points),height,
  lines:[draw('outline',points),boundary('neckline',trigger,points[0].i,end)],
  anchors:points.map((x,i)=>toAnchor(x,x.kind==='L'?'low':'high',labels[i]))});
 if(preceded(a)&&similar(a.price,b.price)&&sign*(n.price-(a.price+b.price)/2)>.045*b.price){
  add('DOUBLE',sign>0?'Hai đáy · đảo tăng':'Hai đỉnh · đảo giảm',[a,n,b],horizontal(n.price),Math.abs(n.price-extreme([a,b])(end)),
   sign>0?['Đáy 1','Đỉnh giữa','Đáy 2']:['Đỉnh 1','Đáy giữa','Đỉnh 2']);
 }
 if(q.length!==5||!preceded(q[0])||!similar(q[0].price,q[4].price))return;
 const [s1,n1,h,n2,s2]=q,level=sign>0?Math.max(n1.price,n2.price):Math.min(n1.price,n2.price);
 if(!similar(n1.price,n2.price)||sign*(level-s2.price)<=.045*s2.price)return;
 if(sign*((s1.price+s2.price)/2-h.price)>.04*h.price){
  const neckline=between(n1,n2);
  add('HEAD_SHOULDERS',sign>0?'Vai đầu vai ngược · đảo tăng':'Vai đầu vai · đảo giảm',q,neckline,
   Math.abs(neckline(h.i)-h.price),['Vai trái','Biên 1','Đầu','Biên 2','Vai phải']);
 }else if(similar(h.price,s1.price)&&similar(h.price,s2.price)){
  add('TRIPLE',sign>0?'Ba đáy · đảo tăng':'Ba đỉnh · đảo giảm',q,horizontal(level),Math.abs(level-extreme(q)(end)),
   sign>0?['Đáy 1','Đỉnh xen 1','Đáy 2','Đỉnh xen 2','Đáy 3']:['Đỉnh 1','Đáy xen 1','Đỉnh 2','Đáy xen 2','Đỉnh 3']);
 }
}
function cupHandle(bars,points,emit){
 if(points.length!==4||points[0].kind!=='H')return;
 const end=bars.length-1,[left,bowl,right,handle]=points;
 const depth=right.price-bowl.price,handleDepth=right.price-handle.price;
 if(left.i<8||left.price<bars[left.i-8].close*1.05||right.i-left.i<16||right.i-left.i>125||!similar(left.price,right.price)
  ||depth/right.price<.08||depth/right.price>.35||bowl.i-left.i<4||right.i-bowl.i<4
  ||handle.i-right.i<3||end-handle.i>15||handleDepth<=0||handleDepth>.5*depth)return;
 const floorLimit=bowl.price+.25*depth;
 const nearFloor=bars.slice(left.i+2,right.i-1).filter(x=>x.low<=floorLimit);
 if(nearFloor.length<3||!bars.slice(left.i+2,bowl.i).some(x=>x.low<=floorLimit)
  ||!bars.slice(bowl.i+1,right.i-1).some(x=>x.low<=floorLimit))return;
 const arc=(a,b)=>{
  const i=Math.floor((a.i+b.i)/2);
  return ownPoint(i,bars[i].low);
 };
 const trigger=horizontal(Math.max(left.price,right.price));
 const handleResistance=left.price>right.price?right.price:null;
 emit({family:'CUP_HANDLE',name:'Cốc tay cầm · tiếp tăng',sign:1,points,trigger,invalid:horizontal(handle.price),height:depth,
  lines:[draw('cup',[left,arc(left,bowl),bowl,arc(bowl,right),right]),
   draw('handle',[right,handle,ownPoint(end-1,bars[end-1].close)]),
   ...(handleResistance==null?[]:[boundary('handle-resistance',horizontal(handleResistance),right.i,end)]),
   boundary('trigger',trigger,right.i,end)],
  anchors:points.map((p,i)=>toAnchor(p,['left-rim','bowl','right-rim','handle'][i],['Miệng trái','Đáy cốc','Miệng phải','Đáy tay cầm'][i])),
  evidence:{cupDepthPct:100*depth/right.price,handleRetracePct:100*handleDepth/depth,
   ...(handleResistance==null?{}:{handleResistance})}});
}
function convergences(bars,p,emit){
 const end=bars.length-1,points=p.slice(-4);
 if(points.length!==4)return;
 const start=points[0].i,last=points.at(-1).i;
 if(last-start<15||last-start>120||end-last>18)return;
 const [h1,h2]=points.filter(x=>x.kind==='H'),[l1,l2]=points.filter(x=>x.kind==='L');
 const upper=between(h1,h2),lower=between(l1,l2);
 const commonStart=Math.max(h1.i,l1.i);
 const scale=(h1.price+h2.price+l1.price+l2.price)/4;
 const hs=(upper(end)-upper(end-1))/scale,ls=(lower(end)-lower(end-1))/scale,flat=.0012;
 const horizontalHighs=Math.abs(hs)<=flat&&similar(h1.price,h2.price);
 const horizontalLows=Math.abs(ls)<=flat&&similar(l1.price,l2.price);
 const prior=bars[Math.max(0,start-8)].close;
 const priorPct=100*(bars[start-1]?.close/prior-1);
 const add=(family,name,sign,u=upper,l=lower,measureAt=commonStart)=>{
  const widthStart=u(measureAt)-l(measureAt),widthAtCutoff=u(end)-l(end);
  if(!(widthStart>0&&widthAtCutoff>0)||family!=='RECTANGLE'&&widthAtCutoff>=.84*widthStart)return;
  emit({family,name,sign,points,trigger:sign>0?u:l,invalid:sign>0?l:u,height:widthStart,
   lines:[boundary('upper',u,h1.i,end),boundary('lower',l,l1.i,end)],
   evidence:{widthStart,widthAtCutoff,compressionPct:100*(1-widthAtCutoff/widthStart),priorMovePct:priorPct}});
 };
 if(hs<-flat&&ls<-flat&&hs<ls)add('WEDGE','Nêm giảm · đảo tăng',1);
 else if(hs>flat&&ls>flat&&ls>hs)add('WEDGE','Nêm tăng · đảo giảm',-1);
 else if(horizontalHighs&&ls>flat)add('TRIANGLE','Tam giác tăng · thiên tăng',1,horizontal(Math.max(h1.price,h2.price)),lower,l1.i);
 else if(horizontalLows&&hs<-flat)add('TRIANGLE','Tam giác giảm · thiên giảm',-1,upper,horizontal(Math.min(l1.price,l2.price)),h1.i);
 else if(hs<-flat&&ls>flat&&Math.abs(priorPct)>=3){
  add('TRIANGLE',priorPct>0?'Tam giác cân · tiếp tăng':'Tam giác cân · tiếp giảm',Math.sign(priorPct));
 }else if(Math.abs(hs)<=flat&&Math.abs(ls)<=flat&&Math.abs(priorPct)>=3){
  if(upper(commonStart)<=lower(commonStart)||upper(end)<=lower(end))return;
  const top=Math.max(h1.price,h2.price),floor=Math.min(l1.price,l2.price),height=top-floor;
  if(height/floor>=.04&&height/floor<=.25){
   add('RECTANGLE',priorPct>0?'Hình chữ nhật · tiếp tăng':'Hình chữ nhật · tiếp giảm',Math.sign(priorPct),horizontal(top),horizontal(floor));
  }
 }
}
function volatilityContraction(bars,p,emit){
 const end=bars.length-1,pairs=[];
 const lastLow=p.at(-1)?.kind==='L'?p.length-1:p.length-2;
 for(let i=lastLow;i>0&&pairs.length<4;i-=2){
  const high=p[i-1],low=p[i],depth=(high.price-low.price)/high.price;
  if(end-high.i>100||low.i-high.i<3||depth<.012||depth>.40)break;
  pairs.unshift({high,low,depth});
 }
 if(pairs.length<2)return;
 // Find the longest continuous suffix of shallower contractions and rising lows.
 let begin=pairs.length-1;
 while(begin>0&&pairs[begin].depth<=.85*pairs[begin-1].depth&&pairs[begin].low.price>pairs[begin-1].low.price)begin--;
 const legs=pairs.slice(begin),first=legs[0],last=legs.at(-1);
 if(legs.length<2||last.depth>.12||end-last.low.i>18)return;
 const prior=bars.slice(Math.max(0,first.high.i-30),first.high.i);
 if(prior.length<10)return;
 const priorLow=Math.min(...prior.map(x=>x.low)),priorTrendPct=100*(first.high.price/priorLow-1);
 if(!(priorLow>0&&priorTrendPct>=30))return;
 const dry=volumeMean(bars.slice(last.high.i+1,last.low.confirmedI+1),3);
 const reference=volumeMean(bars.slice(Math.max(0,last.high.i-20),last.high.i),10);
 const dryVolumeRatio=dry!=null&&reference?dry/reference:null;
 if(dryVolumeRatio==null||dryVolumeRatio>.85)return;
 const trigger=horizontal(last.high.price);
 const points=legs.flatMap(leg=>[leg.high,leg.low]);
 emit({family:'VCP',name:'VCP · co thắt (Minervini)',sign:1,points,trigger,invalid:horizontal(last.low.price),
  height: first.high.price-first.low.price,
  lines:[...legs.map(({high,low})=>draw('contraction',[high,low])),boundary('trigger',trigger,last.high.i,end)],
  anchors:points.map((point,i)=>toAnchor(point,i%2?'contraction-low':'contraction-high',
   (i%2?'Đáy co ':'Đỉnh co ')+(Math.floor(i/2)+1))),
  evidence:{priorTrendPct,dryVolumeRatio,contractions:legs.map(({high,low,depth})=>({fromIndex:high.i,toIndex:low.i,depthPct:100*depth}))}});
}
function fittedBoundary(bars,start,end,side){
 const values=bars.slice(start,end+1).map(bar=>bar[side]),center=(values.length-1)/2;
 const mean=values.reduce((sum,value)=>sum+value,0)/values.length;
 const slope=values.reduce((sum,value,i)=>sum+(i-center)*(value-mean),0)/values.reduce((sum,_,i)=>sum+(i-center)**2,0);
 const raw=i=>mean+slope*(i-start-center);
 const residuals=values.map((value,i)=>value-raw(start+i));
 const offset=(side==='high'?Math.max:Math.min)(...residuals);
 const touches=residuals.filter(value=>Math.abs(value-offset)<=.004*mean).length;
 return {at:i=>raw(i)+offset,slope,touches};
}
function poleConsolidations(bars,read,collect){
 const end=bars.length-1,finish=end-1;
 if(end<20)return;
 const best={};
 for(const length of [12,10,8,7,6,5]){
  const start=end-length,poleEnd=start-1;
  for(const duration of [10,8,12]){
   const poleStart=poleEnd-duration;
   if(poleStart<0)continue;
   const from=bars[poleStart].close,to=bars[poleEnd].close,move=to/from-1,sign=Math.sign(move);
   if(Math.abs(move)<.12||!(from>0))continue;
   const high=bars[poleEnd][sign>0?'high':'low'],low=bars[poleStart][sign>0?'low':'high'];
   const height=Math.abs(high-low),cons=bars.slice(start,end);
   const ceiling=Math.max(...cons.map(bar=>bar.high)),floor=Math.min(...cons.map(bar=>bar.low));
   const retrace=sign>0?to-floor:ceiling-to;
   if(height<=0||ceiling-floor>.55*height||retrace>.5*height)continue;
   const upper=fittedBoundary(bars,start,finish,'high'),lower=fittedBoundary(bars,start,finish,'low');
   const gap0=upper.at(start)-lower.at(start),gap=upper.at(end)-lower.at(end);
   if(!(gap0>0&&gap>0)||Math.min(upper.touches,lower.touches)<2)continue;
   const slopeFloor=.0003*to,center=(upper.slope+lower.slope)/2;
   const flag=(sign>0?Math.max(upper.slope,lower.slope)<-slopeFloor:Math.min(upper.slope,lower.slope)>slopeFloor)
    &&sign*center<0&&gap/gap0>=.70&&gap/gap0<=1.45;
   const pennant=upper.slope<-slopeFloor&&lower.slope>slopeFloor&&gap/gap0<=.75;
   if(!flag&&!pennant)continue;
   const family=flag?'FLAG':'PENNANT',name=flag?(sign>0?'Cờ tăng · tiếp diễn':'Cờ giảm · tiếp diễn'):
    (sign>0?'Cờ đuôi nheo · tiếp tăng':'Cờ đuôi nheo · tiếp giảm');
   const a={i:poleStart,price:low,confirmedI:poleStart,kind:sign>0?'L':'H'};
   const b={i:poleEnd,price:high,confirmedI:poleEnd,kind:sign>0?'H':'L'};
   const bound={i:finish,price:bars[finish].close,confirmedI:finish};
   const pattern=read({family,name,sign,points:[a,b,bound],height,
    trigger:sign>0?upper.at:lower.at,invalid:sign>0?lower.at:upper.at,
    lines:[draw('pole',[a,b]),boundary('upper',upper.at,start,end),boundary('lower',lower.at,start,end)],
    anchors:[toAnchor(a,'pole-start','Chân cán'),toAnchor(b,'pole-end','Đầu cán')],
    evidence:{poleMovePct:100*move,consolidationBars:length,compressionPct:100*(1-gap/gap0)}});
   if(!pattern)continue;
   const selected=best[family];
   if(!selected||PHASE_ORDER[pattern.phase]>PHASE_ORDER[selected.phase])best[family]=pattern;
  }
 }
 Object.values(best).forEach(collect);
}
function diamond(bars,points,emit){
 const end=bars.length-1;
 if(points.length!==6||end-points[5].i>12)return;
 const [h1,h2,h3]=points.filter(x=>x.kind==='H'),[l1,l2,l3]=points.filter(x=>x.kind==='L');
 const broad=h2.price-l2.price;
 if(h2.price<=Math.max(h1.price,h3.price)||l2.price>=Math.min(l1.price,l3.price)
  ||broad<1.2*Math.max(h1.price-l1.price,h3.price-l3.price))return;
 const upper=between(h2,h3),lower=between(l2,l3);
 if(upper(end)<=lower(end))return;
 const prior=bars[Math.max(0,points[0].i-8)].close,first=points[0].i;
 const move=bars[first].close/prior-1;
 if(Math.abs(move)<.03)return;
 const sign=move>0?-1:1;
 emit({family:'DIAMOND',name:sign>0?'Kim cương đáy · đảo tăng':'Kim cương đỉnh · đảo giảm',sign,points,
  trigger:sign>0?upper:lower,invalid:sign>0?lower:upper,height:broad,
  lines:[draw('upper',[h1,h2,h3,ownPoint(end,upper(end))]),draw('lower',[l1,l2,l3,ownPoint(end,lower(end))])]});
}
/**
 * Classifies structure from closed candles. The last candle is excluded from any trigger construction.
 * @param {import('../quant/types').Candle[]} bars
 * @param {{i:number,price:number,kind:string,confirmedI:number}[]} pivots
 * @param {readonly number[]} availableTimes
 * @returns {StructureFormation[]}
 */
export function formations(bars,pivots,availableTimes=[]){
 const end=bars.length-1;
 if(end<5)return [];
 const p=alternatingPivots(pivots,end),read=formationReader(bars,availableTimes);
 /** @type {StructureFormation[]} */
 const out=[];
 const emit=input=>{const pattern=read(input);if(pattern)out.push(pattern);};
 classicReversals(bars,p,emit);
 cupHandle(bars,p.slice(-4),emit);
 convergences(bars,p,emit);
 volatilityContraction(bars,p,emit);
 poleConsolidations(bars,read,pattern=>out.push(pattern));
 diamond(bars,p.slice(-6),emit);
 return out;
}
// Vùng tích lũy FVG/Order Block tăng tính trực tiếp từ nến (khi engine không có SMC).
export function bullishFvgOb(bars){
 const end=bars.length-1,tags=[];
 if(end<20)return tags;
 const price=bars[end].close,pre=bars.slice(Math.max(0,end-20),end);
 const v20=pre.length?pre.reduce((s,x)=>s+x.volume,0)/pre.length:0,quiet=v20>0&&Number.isFinite(bars[end].volume)&&bars[end].volume<=v20*.85;
 let fvg=null;
 for(let i=end;i>=Math.max(2,end-60);i--){if(bars[i-2].high<bars[i].low){const lo=bars[i-2].high,hi=bars[i].low;if(price>=lo*.99&&price<=hi*1.01){fvg=[lo,hi];break;}}}
 let ob=null;
 for(let i=end-1;i>=Math.max(1,end-60);i--){const c=bars[i];if(c.close<c.open){const after=bars.slice(i+1,Math.min(bars.length,i+6));if(after.some(x=>x.close>c.high)){const lo=c.low,hi=c.high;if(price>=lo*.99&&price<=hi*1.01){ob=[lo,hi];break;}}}}
 if(fvg&&quiet)tags.push('Tích lũy trong FVG tăng');
 if(ob&&quiet)tags.push('Tích lũy trong OB tăng');
 return tags;
}
export function inspect(feed,frame,scale,swing=.065,config=DEFAULT_ICHI){
 const clock=feed.fetchedAt;
 const {bars:all,knownAt}=closedChartFrame(feed.candles,frame,clock);
 const bars=all.slice(-510),end=bars.length-1;
 if(end<5)return null;
 const pack=prepareFrame(bars,frame,config);
 const b=bars[end],p=confirmedPivots(bars.slice(0,-1)),momentum=impulse(bars,pack.features),tags=candlePatterns(bars);
 const availableTimes=knownAt.slice(-bars.length);
 const trend=channel(bars,availableTimes);
 const context=technicalContext(pack,end,undefined,availableTimes);
 const patterns=formations(bars,p,availableTimes).map(shape=>({
  ...shape,context:technicalContext(pack,end,shape,availableTimes)
 }));
 // Daily effort belongs to the date the selected closed frame became available.
 const daily=frame==='D'?bars:feed.candles.filter(c=>c.time<=availableTimes[end]).slice(-510);
 const pv=priceVolumeAt(daily,daily.length-1,frame==='D'?pack.features:undefined);
 tags.push(...context.tags);
 if(pv.effort){
  tags.push('Nỗ lực · '+flowLabels[pv.effort.state]);
  const {mid,long}=pv.effort;
  if(mid!=null&&long!=null&&mid<=.25&&long<=.25)tags.push('Vùng thấp 63 và 252 phiên');
  if(mid!=null&&long!=null&&mid>=.75&&long>=.75)tags.push('Vùng cao 63 và 252 phiên');
 }
 let range=rangeAt(bars,end,scale);
 if(!range){
  for(let age=1;age<=3&&end-age>=0;age++){
   const prior=rangeAt(bars,end-age,scale);
   if(prior&&bars[end-age].close<prior.low){range=prior;break;}
  }
 }
 const boxes=[['Wyckoff',range],['Darvas',darvasAt(bars,{SHORT:20,MEDIUM:60,LARGE:120}[scale])]].filter(x=>x[1]).map(([name,box])=>({name,...boxState(bars,box)}));
 for(const box of boxes){
  tags.push(box.name+' · '+box.state);
  if(box.position>=0&&box.position<=1&&b.close/box.low<=1.15)tags.push(box.name+' · trong hộp, cao hơn giá đáy ≤15%');
  if(box.state!=='Sát đáy'&&box.position>=0&&box.position<=.15)tags.push(box.name+' · Sát đáy');
  if(box.state==='Lấy lại đáy'&&tags.some(t=>t.includes('đảo tăng')||t==='Đảo chiều tăng'))tags.push('Lấy lại đáy + nến đảo tăng');
  if(box.position<0&&momentum.up>=2)tags.push('Gãy đáy · lực giảm yếu dần');
 }
 if(momentum.up>=2)tags.push('Động lượng hồi sớm');
 if(momentum.down>=2)tags.push('Động lượng yếu sớm');
 if(trend)tags.push(trend.state);
 for(const x of patterns)tags.push(x.name+' · '+x.state);
 const recent=bars.slice(-5);
 const zones=chartZones(feed.candles,frame,clock,swing).filter(z=>z.side==='tăng'&&z.known<=recent[0].time&&recent.filter(x=>x.close>=z.low&&x.close<=z.high).length>=3&&b.close>=z.low&&b.close<=z.high&&(Math.max(...recent.map(x=>x.high))-Math.min(...recent.map(x=>x.low)))/b.close<=.08);
 for(const z of zones)tags.push('Tích lũy trong '+z.kind);
 for(const t of bullishFvgOb(bars))tags.push(t);
 // Full OHLCV + confirmed pivots so the chart can draw candlesticks, volume and swing markers.
 const pivots=p.map(x=>({i:x.i,kind:x.kind,price:x.price??bars[x.i].close}));
 return {date:vnDateFromUnix(b.time),pv,context,bars:bars.map(v=>({time:v.time,open:v.open,high:v.high,low:v.low,close:v.close,volume:v.volume})),pivots,tags:[...new Set(tags)],boxes,patterns,trend,momentum,zones};
}
