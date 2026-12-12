import {useId,useMemo,useState,type PointerEvent} from 'react';
import {Activity} from 'lucide-react';
import type {Candle} from '../quant/types';
import {formatVnSession} from '../quant/dates';
import {fmt} from '../model';
import {linePoints} from './market';

export const signed=(value:number)=> (value>0?'+':'')+fmt(value,2);
export const tint=(value:number)=>value>0?'rise':value<0?'fall':'flat';

export function IndexChart({bars}:{bars:Candle[]}) {
  const id=useId();
  const [period,setPeriod]=useState(60);
  const [cursor,setCursor]=useState<number|null>(null);
  const {data,points,path,low,high}=useMemo(()=>{
    const data=bars.slice(-period),values=data.map(b=>b.close);
    const points=linePoints(values,720,160);
    return {data,points,path:points.map(p=>p.x+','+p.y).join(' '),low:Math.min(...values),high:Math.max(...values)};
  },[bars,period]);
  const end=data.length-1;
  function inspect(e:PointerEvent<HTMLDivElement>) {
    const box=e.currentTarget.getBoundingClientRect();
    setCursor(Math.max(0,Math.min(end,Math.round((e.clientX-box.left)/box.width*end))));
  }
  const selected=Math.min(cursor??end,end);
  const at=data[selected],prior=bars[bars.length-data.length+selected-1];
  const delta=prior?at.close-prior.close:0;
  const point=points[selected];
  const positions=Array.from(new Set([0,Math.round(end/3),Math.round(end*2/3),end]));
  return <section className="ov-card ov-index" aria-label="Chỉ số VNINDEX">
    <div className="ov-head">
      <h2><Activity size={18}/> VNINDEX</h2>
      <div className="ov-switch" role="group" aria-label="Số phiên VNINDEX">
        {[20,60,120].map(n=><button key={n} aria-label={n+' phiên'} aria-pressed={period===n} onClick={()=>{setPeriod(n);setCursor(null)}}>{n}P</button>)}
      </div>
    </div>
    <div className="ov-quote">
      <strong>{fmt(at.close,2)}</strong>
      {prior&&<b className={tint(delta)}>{signed(delta)} ({signed(100*delta/prior.close)}%)</b>}
      <time>{formatVnSession(at.time)}</time>
    </div>
    <div className="ov-plot" tabIndex={0} role="slider" aria-label="Phiên VNINDEX"
      aria-valuemin={1} aria-valuemax={data.length} aria-valuenow={selected+1}
      aria-valuetext={formatVnSession(at.time)+' · '+fmt(at.close,2)+' điểm'}
      onKeyDown={e=>{
        const next=({ArrowLeft:selected-1,ArrowRight:selected+1,ArrowDown:selected-1,ArrowUp:selected+1,Home:0,End:end} as Record<string,number>)[e.key];
        if(next==null)return;
        e.preventDefault();setCursor(Math.max(0,Math.min(end,next)));
      }}
      onPointerMove={inspect} onPointerDown={inspect}
      onPointerLeave={e=>{if(e.pointerType!=='touch')setCursor(null)}} onBlur={()=>setCursor(null)}>
      <svg viewBox="0 -10 720 185" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".28"/><stop offset="1" stopColor="currentColor" stopOpacity=".015"/>
        </linearGradient></defs>
        {[0,40,80,120,160].map(y=><line key={y} x2="720" y1={y} y2={y} stroke="#2a384a" strokeDasharray="4 5"/>)}
        {positions.map(i=><line key={i} x1={points[i].x} x2={points[i].x} y2="175" stroke="#283444" strokeDasharray="4 5"/>)}
        <polygon points={'0,175 '+path+' 720,175'} fill={'url(#'+id+')'}/>
        <polyline points={path} stroke="currentColor" strokeWidth="2.4" vectorEffect="non-scaling-stroke" fill="none" strokeLinejoin="round"/>
        <path d={'M'+point.x+' 0 V175'} stroke="currentColor" strokeDasharray="4 3" vectorEffect="non-scaling-stroke"/>
      </svg>
      <i style={{left:point.x/720*100+'%',top:(point.y+10)/185*100+'%'}}/>
      <span className="ov-scale">{[high,(high+low)/2,low].map((value,i)=><span key={i}>{fmt(value,1)}</span>)}</span>
    </div>
    <div className="ov-dates">{positions.map(i=><span key={i}>{formatVnSession(data[i].time).slice(0,5)}</span>)}</div>
    <div className="ov-index-foot"><span>{data.length} phiên · Đóng cửa</span><span>Thấp <b>{fmt(low,2)}</b></span><span>Cao <b>{fmt(high,2)}</b></span></div>
  </section>;
}
