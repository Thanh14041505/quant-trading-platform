import React,{memo} from 'react';

const MAX_POINTS = 6;

/** Keep one slot for each benchmark session, including days without valid graph coordinates. */
export function alignTrail(trace, sessions, coordinates) {
 const byDate=new Map((trace??[]).map(point=>[point.date,point]));
 return (sessions??[]).slice(-MAX_POINTS).map(date=>{
  const point=byDate.get(date);
  if(!point)return null;
  const {x,y}=coordinates(point);
  return Number.isFinite(x)&&Number.isFinite(y)?{date,x,y}:null;
 });
}

function trailPath(samples,x,y) {
 let path='',previous=false;
 for(const sample of samples) {
  if(!sample){previous=false;continue;}
  path+=`${previous?'L':'M'}${x(sample.x).toFixed(2)},${y(sample.y).toFixed(2)} `;
  previous=true;
 }
 return path.trim();
}

const Trace=memo(function Trace({trail,x,y,emphasized,dense}) {
 const {id,color,samples}=trail;
 const prior=samples.slice(0,-1);
 if(!prior.some(Boolean))return null;
 const lineOpacity=emphasized?0.93:dense?0.33:0.53;
 const dotRadius=emphasized?2.3:dense?1.35:1.6;
 const dotOpacity=emphasized?0.5:dense?0.22:0.32;
 return <g data-map-trail={id}>
  <path d={trailPath(samples,x,y)} fill="none" stroke={color} strokeOpacity={lineOpacity}
   strokeWidth={emphasized?2:1.25} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
  {prior.map((sample,index)=>sample&&<circle key={sample.date} cx={x(sample.x)} cy={y(sample.y)}
   r={dotRadius+index*0.18} fill={color} opacity={dotOpacity+index*0.09}/>)}
 </g>;
});

export function TrailLayer({trails,x,y,highlight,clipId,enabled}) {
 if(!enabled||!trails.length)return null;
 const active=trails.find(trail=>trail.id===highlight);
 const ordered=active?[...trails.filter(trail=>trail!==active),active]:trails;
 const dense=ordered.length>40;
 return <g clipPath={`url(#${clipId})`} pointerEvents="none" aria-hidden="true">
  {ordered.map(trail=><Trace key={trail.id} trail={trail} x={x} y={y} emphasized={trail===active} dense={dense}/>)}
 </g>;
}
