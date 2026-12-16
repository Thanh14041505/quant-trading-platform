import {useEffect,useState} from 'react';
import {fmt,type Feed} from '../model';
import {sessionIndex,vnDateFromUnix} from '../quant/dates';
import {daily} from '../overview/market';
import {marketInternals} from './market-health';
import {inferCycle,phases} from './cycle';

type Props={feeds:Record<string,Feed>;scope:string[];demo:boolean};
const palette=['#f47d96','#e2ad69','#6fcce8','#4ad9b1','#b295ec'];
type Point={date:string;phase:number;why:string;breadth:number|null;delta:number|null;high:number;low:number};

export async function recentPhases({feeds,scope,demo}:Props,signal:AbortSignal){
  const bars=daily(feeds.VNINDEX,demo);
  const history:Point[]=[];
  const stocks=scope.map(symbol=>({symbol,bars:daily(feeds[symbol],demo)}));
  for(let i=Math.max(199,bars.length-60);i<bars.length;i++){
    if(signal.aborted)return [];
    const date=vnDateFromUnix(bars[i].time);
    const through=bars.slice(i-199,i+1);
    const sample:Record<string,Feed>={VNINDEX:{...feeds.VNINDEX,candles:through}};
    for(const stock of stocks){
      const end=sessionIndex(stock.bars,date);
      if(end>=20)sample[stock.symbol]={...feeds[stock.symbol],candles:stock.bars.slice(Math.max(0,end-199),end+1)};
    }
    const m=marketInternals(sample,scope,{},demo);
    const {phase,why}=inferCycle(m,through);
    history.push({date,phase,why,breadth:m.breadth[1].pct,delta:m.delta50,high:m.newHigh20,low:m.newLow20});
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  return history;
}

export function CycleHistory({feeds,scope,demo}:Props){
  const [open,setOpen]=useState(false),[history,setHistory]=useState<Point[]>();
  const [period,setPeriod]=useState(60),[cursor,setCursor]=useState<number>();
  useEffect(()=>{
    setHistory(undefined);setCursor(undefined);
    if(!open)return;
    const controller=new AbortController();
    recentPhases({feeds,scope,demo},controller.signal).then(rows=>{
      if(!controller.signal.aborted)setHistory(rows);
    }).catch(()=>{if(!controller.signal.aborted)setHistory([]);});
    return ()=>controller.abort();
  },[feeds,scope,demo,open]);
  const rows=history?.slice(-period)??[],last=rows.at(-1);
  const selected=rows[cursor??-1]??last;
  let streak=0;
  for(let i=rows.length-1;i>=0&&rows[i].phase===last?.phase;i--)streak++;
  const name=(p:Point)=>phases[p.phase]?.name??'Chưa rõ pha';
  return <details className="phase-history" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Lịch sử chuyển pha · 20–60 phiên</summary>
    {selected&&last?<div>
      <label>Khoảng xem <select value={period} onChange={e=>{setPeriod(+e.target.value);setCursor(undefined);}}>
        <option value={20}>20 phiên</option><option value={60}>60 phiên</option></select></label>
      <span> {name(last)} · {streak===rows.length?'ít nhất ':''}{streak} phiên liên tiếp</span>
      <div className="phase-strip">{rows.map((p,i)=><button key={p.date} aria-pressed={p===selected}
        aria-label={p.date+' · '+name(p)} title={p.date+' · '+name(p)} onClick={()=>setCursor(i)}
        onFocus={()=>setCursor(i)} style={{background:palette[p.phase]??'#506079'}}/>)}</div>
      <small>{rows[0].date} → {last.date} · Rổ hiện tại · Xám khi chưa rõ pha</small>
      <p><b>{selected.date} · {name(selected)}</b> · Trên MA50 {fmt(selected.breadth,1)}% · Δ 5 phiên {fmt(selected.delta,1)} đ.% · Đỉnh / đáy {selected.high}/{selected.low}<br/>{selected.why}</p>
    </div>:<p>{history?'Cần 200 phiên VNINDEX hợp lệ.':'Đang tính từng phiên…'}</p>}
  </details>;
}
