import type {Analysis} from '../model';
import {vnDateFromUnix as day} from '../quant/dates';
import {readVsaContext,type VsaVolumeTier} from '../strategy-lab/vsa-context';
import type {WyckoffLetter,WyckoffBias} from '../strategy-lab/wyckoff-phase';
import {horizons,partition,type Horizon,type Segment} from './statistics';

type Resolution='CONFIRMED'|'INVALIDATED'|'EXPIRED';
export interface PhasePoint {
 root:string|null; bias:WyckoffBias; phase:WyckoffLetter|null; fresh:boolean;
 status:'ACTIVE'|'INVALIDATED'|'EXPIRED'|'UNAVAILABLE';
 events:string[]; tier:VsaVolumeTier|null; rvol:number|null;
 reaction?:string; resolved:{origin:string;result:Resolution}[];
}
export function phasePoint(a:Analysis):PhasePoint {
 const f=a.feed,w=a.wyckoffPhase,first=w?.events[0];
 // 20 baseline bars, 10 reaction candidates and the current bar suffice.
 const v=readVsaContext(f.candles.slice(-31),f.fetchedAt);
 const current=v.reactions.find(r=>r.time===v.time);
 return {
  root:first?first.kind+'@'+day(first.knownAt):null,bias:w?.bias??'UNCLASSIFIED',
  phase:w?.phase??null,status:w?.status??'UNAVAILABLE',
  fresh:w?.status==='ACTIVE'&&w.phaseAt===w.asOf,
  events:w?.status==='ACTIVE'?w.events.filter(e=>e.knownAt===w.asOf).map(e=>e.kind):[],
  tier:v.tier,rvol:v.rvol,reaction:current?.side,
  resolved:v.reactions.flatMap(r=>r.phase!=='WATCH'&&r.resolvedAt===v.time?[{origin:day(r.time),result:r.phase}]:[]),
 };
}

type Measurement={state:'COMPLETE';net:number;benchmark:number;mfe:number;mae:number}
 |{state:'MISSING'|'NO_TRADE'|'PENDING'};
export interface PhaseSample {
 symbol:string;date:string;segment:Segment;horizon:Horizon;kind:'Pha'|'Sự kiện'|'VSA';
 label:string;bias:WyckoffBias;tier:VsaVolumeTier|null;rvol:number|null;root:string|null;
 outcome:string;delay:number|null;net:number|null;excess:number|null;mfe:number|null;mae:number|null;
}
export type PhaseTape=Map<string,Map<number,PhasePoint>>;
const nextEvent:Record<string,string>={
 SC:'AR',BC:'AR',AR:'ST',SPRING:'TEST',UTAD:'TEST',SOS:'LPS',SOW:'LPSY',LPS:'MARKUP',LPSY:'MARKDOWN',
};

// The cohort starts when the evidence became knowable. The response never becomes a feature.
export function phaseHistory(tape:PhaseTape,dates:string[],measure:(s:string,d:string,h:Horizon)=>Measurement){
 const rows:PhaseSample[]=[];
 for(const [symbol,points] of tape)for(const [i,p] of points){
  const date=dates[i],segment=partition(i,dates.length);
  const follow=(kind:PhaseSample['kind'],label:string,target?:string)=>{
   for(const horizon of horizons){
    if(kind==='VSA'&&horizon!==5)continue;
    const row:PhaseSample={symbol,date,segment,kind,label,horizon,root:p.root,bias:p.bias,rvol:p.rvol,tier:p.tier,
     outcome:'UNCHANGED',delay:null,net:null,excess:null,mfe:null,mae:null};
    rows.push(row);
    if(i+horizon>=dates.length){row.outcome='PENDING';continue;}
    if(partition(i+horizon,dates.length)!==segment){row.outcome='BOUNDARY';continue;}
    const m=measure(symbol,date,horizon);
    if(m.state!=='COMPLETE'){row.outcome=m.state;continue;}
    for(let k=1;k<=horizon;k++){
     const q=points.get(i+k);
     if(!q){row.outcome='MISSING';break;}
     if(kind==='VSA'){
      const match=q.resolved.find(x=>x.origin===date);
      if(!match)continue;
      row.outcome=match.result;
     }else{
      if(!p.root||q.root!==p.root){row.outcome='LOST';break;}
      if(q.status!=='ACTIVE')row.outcome=q.status==='UNAVAILABLE'?'LOST':q.status;
      else if(kind==='Pha'&&q.phase!==p.phase&&q.fresh)row.outcome=q.phase!;
      else if(target&&q.events.includes(target))row.outcome=target;
      else continue;
     }
     row.delay=k;break;
    }
    if(kind==='VSA'&&row.outcome==='UNCHANGED')row.outcome='LOST';
    if(['MISSING','LOST'].includes(row.outcome))continue;
    Object.assign(row,{net:m.net,excess:m.net-m.benchmark,mfe:m.mfe,mae:m.mae});
   }
  };
  if(p.phase&&p.fresh)follow('Pha',p.phase);
  for(const e of p.events){
   const target=e==='TEST'?(p.bias==='DISTRIBUTION'?'SOW':'SOS'):nextEvent[e];
   if(target)follow('Sự kiện',e+' → '+target,target);
  }
  if(p.reaction)follow('VSA',p.reaction==='SUPPORT'?'Hỗ trợ':'Kháng cự');
 }
 return rows;
}

export function summarizePhases(rows:PhaseSample[]){
 const map=new Map<string,PhaseSample[]>();
 for(const r of rows){
  const key=[r.kind,r.label,r.bias].join('/');
  if(!map.has(key))map.set(key,[]);
  map.get(key)!.push(r);
 }
 return [...map].sort(([a],[b])=>a.localeCompare(b)).map(([key,list])=>{
  const usable=list.filter(r=>r.net!==null);
  const count=(name:string)=>list.filter(r=>r.outcome===name).length;
  const changed=usable.filter(r=>!['EXPIRED','INVALIDATED','UNCHANGED'].includes(r.outcome));
  const average=(xs:number[])=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
  const targets=[...new Set(changed.map(r=>r.outcome))].sort().map(t=>({t,count:count(t)}));
  return {key,first:list[0],total:list.length,n:usable.length,targets,
   rate:usable.length?100*changed.length/usable.length:null,
   delay:average(changed.map(r=>r.delay!)),expired:count('EXPIRED'),failed:count('INVALIDATED'),
   same:count('UNCHANGED'),pending:count('PENDING'),boundary:count('BOUNDARY'),
   missing:count('MISSING')+count('NO_TRADE')+count('LOST'),
   mean:average(usable.map(r=>r.net!)),excess:average(usable.map(r=>r.excess!)),list};
 });
}
