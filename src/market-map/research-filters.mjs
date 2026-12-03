import {bandRead} from '../technical.ts';

export const RESEARCH_FILTER_VERSION='MAP-RESEARCH-1';
export const RESEARCH_FILTERS={
 leader:{name:'Leader',rule:'RS dương, CMF20 và cầu tổng hợp dương, giá trên MA20.'},
 recovery:{name:'Hồi phục',rule:'ΔRS5 dương, CMF20 hoặc cầu tổng hợp dương, giá lấy lại MA20 trong 5 phiên gần nhất.'},
 base:{name:'Tích lũy',rule:'BB nén, CMF20 và cầu tổng hợp dương, giá quanh MA20 từ −0,5 đến +1 TR14.'},
 momentum:{name:'Đà tăng',rule:'Giá tăng trong 5 phiên và đứng trên MA20, ΔRS5 dương, CMF20 hoặc cầu tổng hợp dương.'}
};

const keys=Object.keys(RESEARCH_FILTERS);
const finite=Number.isFinite;
const enough=(...metrics)=>metrics.every(finite);
const number=(value,digits=2)=>value.toLocaleString('vi-VN',{maximumFractionDigits:digits});
const display=(value,digits=2)=>finite(value)?`${value>0?'+':''}${number(value,digits)}`:'—';

function readSnapshot(trail,candles,band){
 const {date,rs,momentum,flow,demand,stretch}=trail.at(-1);
 const latest=candles.at(-1),older=candles.at(-6);
 const return5=older?(latest.close/older.close-1)*100:null;
 const previousVolumes=candles.slice(-21,-1);
 const volumeSum=previousVolumes.length===20?previousVolumes.reduce((sum,b)=>sum+b.volume,0):0;
 const rvol20=volumeSum>0?latest.volume/(volumeSum/20):null;
 const earlier=trail.slice(-6,-1);
 const priorBelow=[...earlier].reverse().find(point=>finite(point.stretch)&&point.stretch<=0)?.date??null;
 const usefulVolume=finite(rvol20)&&latest.volume>0;
 const flowKnown=enough(flow,demand)&&usefulVolume;
 const positiveFlow=flow>0||demand>0;
 const evidence={
  leader:flowKnown&&enough(rs,stretch)?rs>0&&flow>0&&demand>0&&stretch>0:null,
  recovery:flowKnown&&enough(momentum,stretch)&&earlier.length===5&&earlier.every(p=>finite(p.stretch))?
   momentum>0&&positiveFlow&&stretch>0&&Boolean(priorBelow):null,
  base:flowKnown&&enough(stretch,band.percentile,band.ratio)?band.squeeze&&flow>0&&demand>0&&stretch>=-.5&&stretch<=1:null,
  momentum:flowKnown&&enough(return5,momentum,stretch)?return5>0&&momentum>0&&stretch>0&&positiveFlow:null
 };
 return {date,evidence,rs,momentum,flow,demand,stretch,return5,rvol20,priorBelow,bbWidth:band.width,bbPercentile:band.percentile,bbRatio:band.ratio};
}

export function mapResearchPair(trail,candles,band){
 const prior=candles.slice(0,-1);
 return {
  current:readSnapshot(trail,candles,band),
  previous:readSnapshot(trail.slice(0,-1),prior,bandRead(prior))
 };
}

export function researchBreadth(stocks){
 const breadth=Object.fromEntries(keys.map(id=>[id,{eligible:0,matched:0,comparable:0,incoming:0,outgoing:0}]));
 for(const stock of stocks){
  const {current,previous}=stock.research;
  for(const id of keys){
   const now=current.evidence[id],prior=previous.evidence[id],row=breadth[id];
   if(now==null)continue;
   row.eligible++;
   if(now)row.matched++;
   if(prior==null)continue;
   row.comparable++;
   if(now&&!prior)row.incoming++;
   if(!now&&prior)row.outgoing++;
  }
 }
 return breadth;
}

export function matchesResearchFilter(stock,id){
 return stock?.research?.current.evidence[id]===true;
}

export function readResearchMember(stock,id,horizon){
 const {current,previous}=stock.research;
 const {name}=RESEARCH_FILTERS[id];
 const core=`RS${horizon} ${display(current.rs)}% · ΔRS5 ${display(current.momentum)} điểm % · CMF20 ${display(current.flow,3)} · Cầu ${display(current.demand,3)} · Giá/MA20 ${display(current.stretch)} TR14`;
 const context=id==='recovery'?`Phiên gần nhất ở/bên dưới MA20 ${current.priorBelow}`:
  id==='base'?`BB rộng ${number(current.bbWidth*100)}% · Phân vị ${number(current.bbPercentile,0)} · ${number(current.bbRatio)}× trung vị`:
  `Giá 5 phiên ${display(current.return5)}%`;
 const volume=`RVOL20 ${number(current.rvol20)}×`;
 const prior=previous.evidence[id];
 const transition=prior===true?`Tiếp tục đạt ${name}`:prior===false?`Vừa đạt ${name}`:stock.preset?.previous?.traded===false?'Phiên trước chưa có giao dịch':'Phiên trước thiếu đầu vào đối chiếu';
 const tracked=id==='base'?['bbWidth','flow','stretch']:id==='leader'?['rs','flow','stretch']:['momentum','flow','stretch'];
 const axisLabels={bbWidth:'Độ rộng BB (%)',flow:'CMF20',stretch:'Giá/MA20 (TR14)',rs:`RS${horizon} (%)`,momentum:'ΔRS5 (điểm %)'};
 const axisValue=(key,value)=>display(key==='bbWidth'?value*100:value,3);
 const moves=prior==null?[]:tracked.filter(key=>axisValue(key,previous[key])!==axisValue(key,current[key]))
  .map(key=>`${axisLabels[key]} ${axisValue(key,previous[key])} → ${axisValue(key,current[key])}`);
 return {reason:`${context} · ${core} · ${volume}`,change:moves.length?`${transition}. ${moves.join(' · ')}`:transition,previousAsOf:previous.date};
}
