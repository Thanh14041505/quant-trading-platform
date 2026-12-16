import {useMemo,useRef,useState,useLayoutEffect} from 'react';
import {ArrowUpRight,LayoutGrid} from 'lucide-react';
import {marketCarpet,type CarpetPeriod} from '../market-map/market-carpet';
import {matchedMetric,matchedRows} from '../workspace/matched-activity';
import {fmt,type Feed} from '../model';
import {signed,tint} from './IndexChart';
import type {Props} from './Insights';
import {treemap,weightedOrder,type Rect} from './treemap';
import {LiquidityFilter,minimum} from './LiquidityFilter';
import {passesLiquidity,type Quote} from './market';

const modes={volume:'Khối lượng',cash:'GTGD khớp',rvol:'RVOL20'};
type Mode=keyof typeof modes;
function matched(feed:Feed,date:string){
  if(!feed.activity||feed.activity.fetchedAt>feed.fetchedAt)return null;
  return matchedMetric(matchedRows(feed.activity,[date]).get(date),'matchedValue');
}
function heatColor(change:number|null,period:number){
  if(change==null)return '#314157';
  if(change===0)return '#e9b538';
  const level=Math.min(4,Math.floor(Math.abs(change)/Math.sqrt(period)));
  return (change>0?['#14614e','#137c54','#108951','#0e9957','#0aa860']:
    ['#893b4a','#ab394c','#c43b4b','#d74450','#e45158'])[level];
}
function style(box:Rect){return {left:box.x,top:box.y,width:box.width,height:box.height};}
function formatHeat(q:Quote,cash:number|null,period:number,change:number|null){
  return [q.symbol,q.industry,period+' phiên '+(change==null?'—':signed(change)+'%'),
    'KL '+fmt(q.volume,0),'RVOL20 '+(q.rvol20===null?'—':fmt(q.rvol20,2)+'×'),
    q.avgValue20!=null?'TB20 '+(q.valueBasis==='ESTIMATED'?'≈ ':'')+fmt(q.avgValue20/1e9,2)+' tỷ':null,
    cash!==null?'GTGD '+fmt(cash/1e9,2)+' tỷ':null].filter(Boolean).join(' · ');
}

export function Periods({label,period,change}:{label:string;period:CarpetPeriod;change:(n:CarpetPeriod)=>void}){
  return <div className="ov-switch" role="group" aria-label={label}>
    {([1,5,20] as const).map(n=><button key={n} aria-label={label+' · '+n+' phiên'} aria-pressed={period===n} onClick={()=>change(n)}>{n} phiên</button>)}
  </div>;
}

export function heatLeaders(rows:{q:Quote;name:string;cash:number|null}[],mode:Mode,floor:number|null){
  const limit=mode==='rvol'?40:mode==='volume'?100:60;
  return rows.filter(r=>passesLiquidity(r.q,floor)).map(r=>({...r,
    weight:(mode==='cash'?r.cash:mode==='rvol'?r.q.rvol20:r.q.volume)??0,
  })).filter(r=>r.weight>0&&Number.isFinite(r.weight)).sort(weightedOrder).slice(0,limit);
}

export function Heat({filter,onFilter,market,feeds,membership,demo,ready,onOpen}:Props){
  const [period,setPeriod]=useState<CarpetPeriod>(1);
  const [mode,setMode]=useState<Mode>('volume');
  const [hover,setHover]=useState('');
  const frame=useRef<HTMLDivElement>(null);
  const [size,setSize]=useState({width:960,height:450});
  useLayoutEffect(()=>{
    if(!frame.current)return;
    const observer=new ResizeObserver(([{contentRect:{width,height}}])=>{
      if(width&&height)setSize({width,height});
    });
    observer.observe(frame.current);
    return ()=>observer.disconnect();
  },[]);
  const rows=useMemo(()=>market.quotes.filter(q=>q.volume>0).map(q=>({
    q,name:q.symbol,cash:demo?null:matched(feeds[q.symbol],market.asOf),
  })),[market,demo,feeds]);
  const hasCash=rows.some(r=>r.cash!=null&&r.cash>0);
  const floor=minimum(filter);
  const leaders=useMemo(()=>heatLeaders(rows,mode,floor),[rows,mode,floor]);
  const returns=useMemo(()=>{
    const carpet=marketCarpet(feeds,leaders.map(q=>q.name),membership,period,demo?'demo':'live');
    if(carpet.asOf!==market.asOf||carpet.calendarSource!=='VNINDEX')return new Map<string,number|null>();
    return new Map(carpet.groups.flatMap(group=>group.stocks.map(s=>[s.symbol,s.returnPct] as const)));
  },[market,feeds,leaders,membership,period,demo]);
  const groups=useMemo(()=>{
    const buckets=new Map<string,typeof leaders>();
    for(const row of leaders){
      const key=row.q.industry||'Chưa phân ngành';
      const items=buckets.get(key)??[];
      items.push(row);
      buckets.set(key,items);
    }
    return treemap(Array.from(buckets,([name,items])=>({
      name,items,weight:items.reduce((s,r)=>s+r.weight,0),
    })),{x:0,y:0,...size}).map(({item,box})=>{
      const header=box.width>=68&&box.height>=68?23:0;
      const cells=treemap(item.items,{x:0,y:header,width:box.width,height:box.height-header});
      return {name:item.name,box,header,cells};
    });
  },[leaders,size]);
  const focus=leaders.find(r=>r.name===hover)??leaders[0];
  return <section className="ov-card ov-wide ov-heat">
    <div className="ov-head">
      <h2><LayoutGrid size={18}/> Bản đồ nhiệt thị trường</h2>
      <a href="#market-map">T+ Market Map <ArrowUpRight size={14}/></a>
    </div>
    <div className="ov-head ov-heat-controls">
      <div className="ov-switch" role="group" aria-label="Diện tích ô">
        {(Object.keys(modes) as Mode[]).map(key=><button key={key} aria-pressed={mode===key}
          title={key==='cash'&&!hasCash?'Thiếu GTGD khớp cùng phiên từ VNDirect':undefined}
          onClick={()=>setMode(key)} disabled={key==='cash'&&!hasCash}>{modes[key]}</button>)}
      </div>
      <Periods label="Biến động trên bản đồ" period={period} change={setPeriod}/>
    </div>
    <LiquidityFilter {...{filter,onFilter}} label="Thanh khoản bản đồ" estimated={leaders.filter(r=>r.q.valueBasis==='ESTIMATED').length}/>
    <div className="ov-head ov-heat-key">
      <small>Top {leaders.length}/{market.quotes.length} mã · Diện tích theo {modes[mode]} phiên chốt · Màu theo giá {period} phiên</small>
      <span>Giảm {[-4,-2,-.5,0,.5,2,4].map(n=><i key={n} style={{background:heatColor(n,1)}}/>)} Tăng</span>
    </div>
    <div className="ov-tiles" data-dense={leaders.length>60} ref={frame} onMouseLeave={()=>setHover('')}>
      {groups.map(g=><div key={g.name} className="ov-heat-group" style={style(g.box)}>
        {!!g.header&&<h3 title={g.name}>{g.name}</h3>}
        {g.cells.map(({item:{q,name,cash},box})=>{
          const value=returns.get(name)??null;
          const font=Math.min(32,box.width/4.6,box.height/2.8);
          const details=formatHeat(q,cash,period,value);
          return <button key={name} disabled={!ready.has(name)} onClick={()=>onOpen(name)}
            aria-label={details} title={details} onMouseEnter={()=>setHover(name)} onFocus={()=>setHover(name)}
            className={value===0?'ov-unchanged':''}
            style={{...style(box),background:heatColor(value,period),fontSize:Math.max(10,font)}}>
            {box.width>=29&&box.height>=16&&<strong>{name}</strong>}
            {box.width>=48&&box.height>=37&&<b>{value==null?'—':signed(value)+'%'}</b>}
            {box.width>90&&box.height>92&&q.rvol20!=null&&<span>{fmt(q.rvol20,2)}×</span>}
          </button>;
        })}
      </div>)}
    </div>
    {focus?<div className="ov-heat-detail"><b className={tint(returns.get(focus.name)??0)}>{focus.name}</b>
      {formatHeat(focus.q,focus.cash,period,returns.get(focus.name)??null).slice(focus.name.length+3)}</div>:
      <p>Chưa có mã đủ dữ liệu cho thước đo này.</p>}
  </section>;
}
