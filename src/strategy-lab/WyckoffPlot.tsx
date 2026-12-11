import {price} from '../model';
import {formatVnSession} from '../quant/dates';
import type {Candle} from '../quant/types';
import type {WyckoffPhaseRead} from './wyckoff-phase';
import {WYCKOFF_PHASE_COLORS,wyckoffPhaseStarts} from './wyckoff-display';

export function WyckoffPlot({read,bars,left,right,top,y,clip}:{
  read:WyckoffPhaseRead;bars:Candle[];left:number;right:number;top:number;y:(value:number)=>number;clip:string;
}) {
  const range=read.range;
  const starts=wyckoffPhaseStarts(read);
  if(!bars.length||!read.asOf)return null;
  const until=(read.endedAt??read.asOf)+1;
  const barWidth=(right-left)/bars.length;
  const edge=(time:number)=>{
    const at=bars.findIndex(bar=>bar.time>=time);
    return at<0?right:left+at*barWidth;
  };
  const stop=edge(until);
  const start=range&&edge(range.knownAt);
  return <g clipPath={clip} pointerEvents="none" aria-label="Dải pha Wyckoff theo ngày xác nhận">
    {range&&start!=null&&stop>start&&<g>
      <title>{`Đáy ${price(range.low)} · đỉnh ${price(range.high)} · biên biết từ ${formatVnSession(range.knownAt)}`}</title>
      <rect x={start} y={y(range.high)} width={stop-start} height={Math.max(1,y(range.low)-y(range.high))}
        fill="#7dbbd9" fillOpacity=".05" stroke="#7dbbd9" strokeOpacity=".65" strokeDasharray="5 4"/>
    </g>}
    {starts.map(({phase,from},i)=>{
      const begin=edge(from),end=Math.min(stop,edge(starts[i+1]?.from??until));
      if(end<=begin)return null;
      const color=WYCKOFF_PHASE_COLORS[phase];
      return <g key={phase} data-wyckoff-phase={phase}>
        <title>{`Pha ${phase} · biết từ ${formatVnSession(from)}`}</title>
        <rect x={begin} y={top+4} width={end-begin} height={16} fill={color} fillOpacity=".78"/>
        {end-begin>=14&&<text x={(begin+end)/2} y={top+16} fill="#10212e" textAnchor="middle" fontSize="11" fontWeight="700">{phase}</text>}
      </g>;
    })}
  </g>;
}
