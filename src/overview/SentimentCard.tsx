import {useEffect,useMemo,useState} from 'react';
import {Gauge} from 'lucide-react';
import {fmt,type Feed} from '../model';
import {formatVnSession} from '../quant/dates';
import type {Candle} from '../quant/types';
import {moodIndex,moods,sentimentSeries,type Sentiment} from './sentiment';

const colors=['#f16e86','#ff9b59','#efc653','#9ad66d','#4ae3b3'];
const color=(v:number|null)=>v==null?'#93a5bd':colors[moodIndex(v)];
const windows=[[63,'3 tháng'],[126,'6 tháng'],[252,'1 năm'],[0,'Tất cả']] as const;
function Dial({score}:{score:number|null}){
  const polar=(value:number,r:number)=>{
    const a=Math.PI*value/100;
    return [114-r*Math.cos(a),110-r*Math.sin(a)];
  };
  return <div className="mood-dial">
    <svg viewBox="0 0 228 122" aria-hidden="true">
      {[0,25,45,56,76].map((start,i)=><path key={start} fill="none" stroke={colors[i]} strokeWidth={score!=null&&i===moodIndex(score)?17:11}
        opacity={score==null||i!==moodIndex(score)?.5:1}
        d={'M'+polar(start+.7,98)+' A98 98 0 0 1 '+polar([25,45,56,76,100][i]-.7,98)}/>)}
      {score!=null&&<g transform={'rotate('+(score*1.8)+' 114 110)'}>
        <path d="M26 110 L114 106 L114 114Z" fill="#edf7ff"/><circle cx="114" cy="110" r="6" fill="#edf7ff"/>
      </g>}
    </svg>
    <div style={{color:color(score)}}><strong>{score??'—'}</strong>{score==null?'Thiếu mẫu':moods[moodIndex(score)]}</div>
  </div>;
}
function History({data,at,select}:{data:Sentiment[];at:number;select:(i:number|null)=>void}){
  const last=data.length-1;
  const {low,high,indexPath,moodPath}=useMemo(()=>{
    const values=data.map(d=>d.close),low=Math.min(...values),high=Math.max(...values);
    const xy=(i:number,v:number)=>+(i*700/Math.max(1,data.length-1)).toFixed(2)+','+(200-2*v).toFixed(2);
    const indexPath=values.map((v,i)=>(i?'L':'M')+xy(i,high===low?50:100*(v-low)/(high-low))).join('');
    const moodPath=data.map(({score},i)=>score==null?'':(data[i-1]?.score==null?'M':'L')+xy(i,score)).join('');
    return {low,high,indexPath,moodPath};
  },[data]);
  const point=data[at],x=at*700/Math.max(1,last);
  const read=formatVnSession(point.time)+' · '+(point.score??'—')+' điểm · VNINDEX '+fmt(point.close,2);
  return <div className="mood-history">
    <div className="mood-legend"><span>━ Tâm lý</span> ━ VNINDEX <b>{read}</b></div>
    <div className="mood-plot" role="slider" aria-label="Phiên tâm lý" tabIndex={0}
      aria-valuemin={1} aria-valuemax={data.length} aria-valuenow={at+1} aria-valuetext={read}
      onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();select(Math.max(0,Math.min(last,Math.round(last*(e.clientX-r.left)/r.width))));}}
      onPointerLeave={()=>select(null)} onBlur={()=>select(null)}
      onKeyDown={e=>{
        const next=({ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:last} as Record<string,number>)[e.key];
        if(next!=null){e.preventDefault();select(Math.max(0,Math.min(last,next)));}
      }}>
      <svg viewBox="0 0 700 200" preserveAspectRatio="none" aria-hidden="true">
        <rect width="700" height="48" fill="#49e19d0e"/><rect y="150" width="700" height="50" fill="#ff6d8610"/>
        {[0,50,100,150,200].map(y=><path key={y} d={'M0 '+y+'H700'} stroke="#293a50"/>)}
        <path d={indexPath} stroke="#8399b8" strokeWidth="1.4" fill="none" vectorEffect="non-scaling-stroke"/>
        <path d={moodPath} stroke="#ffb15a" strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke"/>
        <path d={'M'+x+' 0V200'} stroke="#ebf4ffa8" strokeDasharray="4 3"/>
      </svg>
      {point.score!=null&&<i style={{left:x/7+'%',top:100-point.score+'%'}}/>}
      {[100,75,50,25,0].map(v=><small className="mood-axis" key={v} style={{top:100-v+'%'}}>{v}</small>)}
      {[100,50,0].map(v=><small className="mood-axis right" key={v} style={{top:100-v+'%'}}>{fmt(low+(high-low)*v/100,0)}</small>)}
    </div>
    <div className="mood-dates">{[0,.5,1].map(p=><small key={p}>{formatVnSession(data[Math.round(last*p)].time)}</small>)}</div>
  </div>;
}
export function SentimentCard({bars,feeds,scope,demo,onMood,onPrior}:{onPrior?:(score:number|null)=>void;onMood?:(score:number|null)=>void;bars:Candle[];feeds:Record<string,Feed>;scope:string[];demo:boolean}){
  const input=useMemo(()=>({bars,feeds,scope,demo}),[bars,feeds,scope,demo]);
  const [result,setResult]=useState<{input:typeof input;history:Sentiment[]}>();
  useEffect(()=>{
    onMood?.(null);onPrior?.(null);
    const controller=new AbortController();
    void sentimentSeries(input.bars,input.feeds,input.scope,input.demo,controller.signal).then(history=>{
      if(!controller.signal.aborted){setResult({input,history});onPrior?.(history.at(-6)?.score??null);onMood?.(history.at(-1)?.score??null);}
    }).catch(()=>{if(!controller.signal.aborted)setResult({input,history:[]});});
    return ()=>controller.abort();
  },[input]);
  if(result?.input!==input||!result.history.length)return <section className="ov-card ov-wide ov-mood">
    <div className="ov-head"><h2><Gauge size={18}/> Tham lam – Sợ hãi</h2></div>
    <p role="status">{result?.input===input?'Không tính được lịch sử tâm lý.':'Đang tính theo các phiên đã chốt…'}</p>
  </section>;
  return <SentimentHistory history={result.history}/>;
}

function SentimentHistory({history}:{history:Sentiment[]}){
  const [period,setPeriod]=useState(252),[cursor,setCursor]=useState<number|null>(null);
  const data=useMemo(()=>history.slice(-period),[history,period]);
  const at=Math.min(cursor??data.length-1,data.length-1);
  const point=data[at],i=history.length-data.length+at;
  const observed=data.flatMap(d=>d.score??[]);
  const prev=history[i-1]?.score;
  return <section className="ov-card ov-wide ov-mood">
    <div className="ov-head">
      <h2><Gauge size={18}/> Tham lam – Sợ hãi</h2>
      <div className="ov-switch" role="group" aria-label="Lịch sử tâm lý">
        {windows.map(([n,label])=><button key={n} aria-pressed={period===n}
          onClick={()=>{setPeriod(n);setCursor(null);}}>{label}</button>)}
      </div>
    </div>
    <div className="mood-body">
      <div>
        <Dial score={point.score}/>
        <div className="mood-past">{['Phiên trước','5 phiên','21 phiên','252 phiên'].map((label,j)=>{
          const value=history[i-[1,5,21,252][j]]?.score??null;
          return <div key={label}><small>{label}</small><b style={{color:color(value)}}>{value??'—'}</b></div>;
        })}</div>
      </div>
      <History data={data} at={at} select={setCursor}/>
    </div>
    <div className="ov-note">{point.score!=null&&prev!=null&&<b>Δ phiên {point.score-prev>0?'+':''}{point.score-prev} điểm · </b>}
      {observed.length}/{data.length} phiên đủ mẫu{observed.length>0&&' · Cực kỳ sợ hãi '+fmt(100*observed.filter(v=>v<25).length/observed.length,1)+'% · Cực kỳ tham lam '+fmt(100*observed.filter(v=>v>=76).length/observed.length,1)+'%'}
    </div>
    <details open>
      <summary>Thành phần ngày {formatVnSession(point.time)} · {point.n}/7 có dữ liệu</summary>
      <div className="mood-factors">{point.components.map(c=><div key={c.name}>
        <div>{c.name}<b style={{color:color(c.score)}}>{c.score==null?'—':Math.round(c.score)}</b></div>
        <div className="mood-bar"><i style={{width:(c.score??0)+'%',background:color(c.score)}}/></div>
        <small>{c.detail}</small>
      </div>)}</div>
      <p>Chỉ số nội bộ 0–100, bình quân đều từ 5 thành phần trở lên. Cần MA50 của ít nhất 5 mã và 70% rổ.
        Động lượng và biến động dùng phân vị tối đa 252 phiên, tối thiểu 60 quan sát. Biến động cao làm giảm điểm.
        Lịch sử dùng danh sách hiện tại, có thể thiên lệch khi đổi rổ. Điểm cực đoan không tự kích hoạt mua bán.</p>
    </details>
  </section>;
}
