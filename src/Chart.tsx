import {darvasAt} from './structure/boxes.mjs';
import {channel,formations} from './structure/engine.mjs';
import {FormationDetail,FormationOverlay,FormationPicker,formationId as shapeId,formationPrices,formationStart} from './structure/FormationOverlay';
import type {ChartFormation} from './structure/FormationOverlay';
import {confirmedPivots as structurePivots} from './quant/pivots';
import {chartZones} from './quant/chart-zones';
import {sessionIndex,vnDateFromUnix as sessionDate} from './quant/dates';
import {CANDLE_PATTERN_GROUPS, candlePatternsAt} from './quant/candle-patterns';
import {approximateVolumeZone, closedChartFrame, trendLines, VOLUME_ZONE_MIN, VOLUME_ZONE_WINDOW, type TrendLineStatus} from './quant/chart-structure';
import {matchResistance,RESISTANCE_LABELS} from './resistance';
import type {ResistanceRead} from './resistance';
import {smcSwingFraction,smcSwingPercent} from './quant/smc-config';
import {chartValues} from './chart-values';
import {rangeContextAt} from './money-flow/range-context';
import {SCALE_NAMES} from './money-flow/range';
import type {Scale} from './money-flow/range';
import { sma } from './quant/math';
import {resample} from './quant/indicators';
import {significantZigZag} from './quant/smc';
import {prepareFrame,wyckoffAt} from './research';
import type {Frame} from './technical';
import type {SmartReadResult} from './strategy-lab/rules';
import {DIV_NAMES,PHASE_NAMES} from './ResearchPanel';
import { useEffect, useId, useMemo, useState } from 'react';
import type { Analysis } from './model';
import { price,fmt } from './model';

const TREND_LINE_LABELS:Record<TrendLineStatus,string> = {
  INTACT:'Chưa phá',NEAR:'Đang gần đường',TESTED:'Test giữ đường',BROKEN:'Đã phá',
  RETESTED:'Đã phá và retest từ phía kia',RECLAIMED:'Đã quay lại phía ban đầu',
};
const PATTERN_LOOKBACK = 20;
const VSA_SEQUENCES = {
  VSA_STOP_TEST_SOS:'Stopping Volume',VSA_PULLBACK_NS:'Pullback',WYCKOFF_SPRING_TEST:'Spring',VSA_BREAKOUT_RETEST:'Phá nền',
} as const;
export function Spark({values}:{values:number[]}) {if(values.length<2)return <span>—</span>;const lo=Math.min(...values),span=Math.max(...values)-lo||1;const points=values.map((v,i)=>`${i*86/(values.length-1)},${28-(v-lo)/span*24}`).join(' ');const up=values.at(-1)!>=values[0];return <svg width="88" height="34" viewBox="0 0 88 34" aria-label="Giá đóng cửa 20 phiên"><polyline points={points} fill="none" stroke={up?'#4dd6a6':'#f17c88'} strokeWidth="1.6"/></svg>;}
export function Chart({a,resistance,resistanceWindow=40,methodLevels,planTicket=a.ticket,formationId,formationBreakoutAt,structureLayer,supportZone}:{a:Analysis;planTicket?:Analysis['ticket'];resistance?:ResistanceRead[];resistanceWindow?:20|40;methodLevels?:readonly {label:string;value:number;frame:Frame}[];formationId?:string;formationBreakoutAt?:string;structureLayer?:'channel'|'darvas'|'wyckoff';supportZone?:'OB'|'FVG'}) {
 const [frame,setFrame]=useState<Frame>('D');
 const series=useMemo(()=>frame==='D'?a.feed.candles:resample(a.feed.candles,frame==='W'?'week':'month'),[a,frame]);
 const pack=useMemo(()=>prepareFrame(series,frame,a.technical.config),[a,frame,series]);
 const [wyckoffScale,setWyckoffScale]=useState<Scale>(structureLayer==='wyckoff'?'SHORT':'MEDIUM');
 const wyckoff=useMemo(()=>wyckoffAt(series,series.length-1,40,wyckoffScale),[series,wyckoffScale]);
 const rangeContext=useMemo(()=>rangeContextAt(series,series.length-1,wyckoffScale),[series,wyckoffScale]);
 const wyckoffEvents=useMemo(()=>series.slice(-countSafe()).map((b,j)=>({b,w:wyckoffAt(series,Math.max(0,series.length-countSafe())+j,40,wyckoffScale)})),[series,wyckoffScale]);
 function countSafe(){return Math.min(series.length,250);}
 const [count,setCount]=useState(160),[layers,setLayers]=useState({major:true,fib:true,plan:true,pivots:false,ichi:true,tkD:false,tkW:false,tkM:false,dgD:false,dgW:false,dgM:false,kumo:false,ma:false,bb:false,wyckoff:structureLayer==='wyckoff',divergence:false,ob:supportZone==='OB',fvg:supportZone==='FVG',patterns:true,trend:true,volumeArea:false,vsaSequence:false,darvas:structureLayer==='darvas',channel:structureLayer==='channel',formations:!!formationId}),[hover,setHover]=useState<number|null>(null);
 const [formationChoice,setFormationChoice]=useState(formationId??'');
 useEffect(()=>{
  if(!formationId&&!structureLayer&&!supportZone)return;
  setFrame('D');
  setHover(null);
  if(formationId)setFormationChoice(formationId);
  if(structureLayer==='wyckoff'||structureLayer==='darvas')setWyckoffScale(structureLayer==='wyckoff'?'SHORT':'MEDIUM');
  setLayers(previous=>({...previous,...(formationId?{formations:true}:{}),
   ...(structureLayer?{[structureLayer]:true}:{}),...(supportZone?{[supportZone==='OB'?'ob':'fvg']:true}:{})}));
 },[formationId,formationBreakoutAt,structureLayer,supportZone]);
 const plotId=useId().replace(/:/g,'');
 const clipPlot=`url(#${plotId})`;
 const closed=useMemo(()=>closedChartFrame(a.feed.candles,frame,a.feed.fetchedAt),[a.feed,frame]);
 const chartDivergences=useMemo(()=>{
  if(!layers.divergence)return [];
  return closed.pending?prepareFrame(closed.bars,frame,a.technical.config).divergences:pack.divergences;
 },[layers.divergence,closed,frame,a.technical.config,pack]);
 const patterns=useMemo(()=>closed.bars.slice(-PATTERN_LOOKBACK).flatMap((_,index,window)=>{
  const at=closed.bars.length-window.length+index;
  return candlePatternsAt(closed.bars,at).map(pattern=>({...pattern,known:closed.knownAt[at]}));
 }),[closed]);
 const trends=useMemo(()=>trendLines(closed.bars),[closed]);
 const box=useMemo(()=>layers.darvas?darvasAt(closed.bars,{SHORT:20,MEDIUM:60,LARGE:120}[wyckoffScale]):null,[closed,layers.darvas,wyckoffScale]);
 const priceChannel=useMemo(()=>layers.channel?channel(closed.bars,closed.knownAt):null,[closed,layers.channel]);
 const currentShapes=useMemo<ChartFormation[]>(()=>layers.formations&&closed.bars.length>=6?formations(closed.bars,structurePivots(closed.bars.slice(0,-1)),closed.knownAt) as ChartFormation[]:[],[closed,layers.formations]);
 const frozenShape=useMemo<ChartFormation|undefined>(()=>{
  if(!layers.formations||frame!=='D'||!formationId||!formationBreakoutAt)return undefined;
  const index=sessionIndex(closed.bars,formationBreakoutAt);
  if(index<5)return undefined;
  const prefix=closed.bars.slice(0,index+1);
  const recorded=formations(prefix,structurePivots(prefix.slice(0,-1)),closed.knownAt.slice(0,index+1)) as ChartFormation[];
  return recorded.find(shape=>shapeId(shape)===formationId&&shape.phase==='CONFIRMED'&&shape.breakoutIndex===index);
 },[closed,frame,formationBreakoutAt,formationId,layers.formations]);
 const shapes=frozenShape?[frozenShape,...currentShapes.filter(shape=>shapeId(shape)!==formationId)]:currentShapes;
 const requestedShape=shapes.find(shape=>shapeId(shape)===formationChoice);
 const selectedShape=requestedShape??shapes[0];
 const showingFrozen=!!frozenShape&&selectedShape===frozenShape;
 const missingRequestedShape=layers.formations&&formationId!=null&&formationChoice===formationId&&!requestedShape;
 const shapeStart=selectedShape?formationStart(selectedShape):null;
 const volumeArea=useMemo(()=>approximateVolumeZone(closed.bars),[closed]);
 const allZones=useMemo(()=>layers.ob||layers.fvg?chartZones(a.feed.candles,frame,a.feed.fetchedAt,smcSwingFraction(a.technical.config)):[],[a,frame,layers.ob,layers.fvg]);
 const shownZones=allZones.filter(z=>z.kind==='OB'?layers.ob:layers.fvg);
 const vsaMarks=useMemo(()=>{
  const reads=a.smartSnapshot?.reads.D as Record<string,SmartReadResult>|undefined;
  if(frame!=='D'||!layers.vsaSequence||!reads)return [];
  const marks=new Map<string,Set<string>>();
  for(const [id,name] of Object.entries(VSA_SEQUENCES)){
   const sequence=reads[id]?.sequence;
   if(!sequence)continue;
   for(const [date,label] of [[sequence.setupDate,name],[sequence.testDate,'Test'],[sequence.triggerDate,'Xác nhận']] as const){
    if(!date)continue;
    const names=marks.get(date)??new Set<string>();names.add(label);marks.set(date,names);
   }
  }
  return [...marks].map(([date,names])=>({date,label:[...names].join(' / ')}));
 },[a.smartSnapshot,frame,layers.vsaSequence]);
 const c=series.slice(-count),zz=frame==='D'?a.row.smc?.zigzag??[]:significantZigZag(series,smcSwingFraction(a.technical.config)),lastH=zz.filter(z=>z.kind==='H').at(-1),lastL=zz.filter(z=>z.kind==='L').at(-1),rangeHigh=lastH?.price,rangeLow=lastL?.price,smc=frame==='D'?a.row.smc:(rangeHigh!=null&&rangeLow!=null&&rangeHigh>rangeLow?{fib236:rangeHigh-(rangeHigh-rangeLow)*.236,fib382:rangeHigh-(rangeHigh-rangeLow)*.382,fib500:(rangeHigh+rangeLow)/2,fib618:rangeHigh-(rangeHigh-rangeLow)*.618,fib786:rangeHigh-(rangeHigh-rangeLow)*.786}:null),t=frame==='D'?planTicket:null,W=1100,H=470,L=20,R=resistance?.length&&frame==='D'?155:108,T=30,B=88,end=W-R,pw=end-L,ph=H-T-B;
 const visible=new Map(c.map((x,i)=>[x.time,i]));
 const major=zz.filter(x=>visible.has(x.time));
 const offset=series.length-c.length;
 const touches=frame==='D'?a.research.touches:series.flatMap((b,i)=>{if(i<series.length-count)return [];const levels=[...([9,20,50,200] as const).map(p=>({v:pack.ma[p][i],label:`MA${p} ${frame}`})),{v:pack.tenkan[i],label:`Tenkan ${frame}`},{v:pack.kijun[i],label:`Kijun ${frame}`},{v:pack.dg65[i],label:`DG65 ${frame}`},{v:pack.dg129[i],label:`DG129 ${frame}`},{v:pack.cloudTop[i],label:`Kumo↑ ${frame}`},{v:pack.cloudBot[i],label:`Kumo↓ ${frame}`}];return (['SUPPORT_TEST','RESISTANCE_REJECT'] as const).flatMap(kind=>{const hit=levels.filter(l=>l.v!=null&&(kind==='SUPPORT_TEST'?Math.abs(b.low/l.v-1)<=a.technical.tolerance/100&&b.close>=l.v:Math.abs(b.high/l.v-1)<=a.technical.tolerance/100&&b.close<=l.v));const value=kind==='SUPPORT_TEST'?b.low:b.high;const confirmed=i>=3&&i+3<series.length&&series.slice(i-3,i+4).every(x=>kind==='SUPPORT_TEST'?x.low>=value:x.high<=value);return hit.length?[{i,time:b.time,price:value,kind,labels:hit.map(l=>l.label),pivotConfirmed:confirmed,confirmedAt:confirmed?i+3:null}]:[];});}).filter(t=>visible.has(t.time));
 const planExtras=layers.plan&&t?[t.sl,t.tp1,t.tp2,t.low,t.high,t.tp1Zone?.high,t.tp2Zone?.high].filter((v):v is number=>v!=null):[];
 const extras=[...planExtras,...(selectedShape?formationPrices(selectedShape,true,offset,closed.bars.length-1):[]),...(box?[box.low,box.high]:[]),...(layers.wyckoff?[rangeContext?.low,rangeContext?.high].filter((v):v is number=>v!=null):[])];
 const lo=Math.min(...c.map(x=>x.low),...extras)*.98,hi=Math.max(...c.map(x=>x.high),...extras)*1.02,span=hi-lo||1;
 const x=(i:number)=>L+(i+.5)/c.length*pw,y=(v:number)=>T+(hi-v)/span*ph;
 const maxVol=Math.max(...c.map(x=>x.volume),1),barW=Math.max(1,pw/c.length*.65);
 const at=hover==null?c.at(-1)!:c[Math.min(hover,c.length-1)];
 const hoverIndex=offset+(hover==null?c.length-1:Math.min(hover,c.length-1)),values=chartValues(series,hoverIndex);
 const lines:{label:string;value:number;color:string;tip?:string}[]=[];
 if(layers.fib&&smc){for(const [label,value] of [['0.236',smc.fib236],['0.382',smc.fib382],['0.500',smc.fib500],['0.618',smc.fib618],['0.786',smc.fib786]] as [string,number|null][])if(value!=null)lines.push({label,value,color:'#a9a0d9'});}
 if(layers.plan&&t){lines.push({label:'SL',value:t.sl,color:'#f17c88'},{label:'TP1',value:t.tp1,color:'#4dd6a6'});if(t.maxBuyPrice>=t.low&&t.maxBuyPrice<t.high)lines.push({label:'Giá mua tối đa',value:t.maxBuyPrice,color:'#e4af4b'});if(t.tp2)lines.push({label:t.tp2Projected?'TP2 DỰ PHÓNG':t.tp2Conditional?'TP2 *':'TP2',value:t.tp2,color:'#4dd6a6'});}
 if(layers.plan&&t?.obstacles){for(const [i,z] of t.obstacles.slice(0,3).entries()){const e=matchResistance(resistance,z),retired=e&&(e.status==='ABOVE'||e.status==='RETIRED'),badge=!e?'':retired?' · Đã vượt':e.grade==='STRONG'?' · Mạnh':e.grade==='MODERATE'?' · Có phản ứng':e.grade==='UNTESTED'?' · Chưa test':e.grade==='INSUFFICIENT'?' · N/A':' · Ít chứng cứ';lines.push({label:`Cản ${i+1}${badge}`,value:z.low,color:retired?'#a2b1c3':e?.grade==='STRONG'?'#f092a3':'#d9a569',tip:e?`${resistanceWindow}D · ${RESISTANCE_LABELS[e.grade]} · ${e.reason} ${e.against.join(' ')}`:`Cản ${i+1}`});}}
 if(layers.tkD||layers.tkW||layers.tkM)for(const level of a.technical.levels){if((level.kind==='TENKAN'||level.kind==='KIJUN')&&layers[('tk'+level.frame) as 'tkD'|'tkW'|'tkM'])lines.push({label:level.label+' hiện tại'+(level.frame==='D'?'':' · đã đóng'),value:level.value,color:level.kind==='TENKAN'?'#5ccebc':'#d6a1ed'});}
 if(layers.dgD||layers.dgW||layers.dgM){const pool=[...a.technical.levels].sort((a,b)=>b.strength-a.strength);for(const l of pool){if((l.kind!=='DG65'&&l.kind!=='DG129')||!layers[('dg'+l.frame) as 'dgD'|'dgW'|'dgM']||l.value<lo||l.value>hi)continue;if(lines.some(x=>Math.abs(x.value/l.value-1)<.002))continue;lines.push({label:l.label,value:l.value,color:l.role==='SUPPORT'?'#5faacc':'#d9a569'});}}
 for(const level of methodLevels??[]){
  if(level.frame!==frame||lines.some(line=>line.label===level.label&&line.value===level.value))continue;
  lines.push({label:level.label,value:level.value,color:'#8ec8f3',tip:'Mốc cấu trúc · '+level.label});
 }
 if(layers.volumeArea&&volumeArea){
  lines.push({label:'POC ước lượng',value:volumeArea.poc,color:'#8eaedc'});
  if(volumeArea.up)lines.push({label:'POC nến tăng',value:volumeArea.up.poc,color:'#4dd6a6'});
  if(volumeArea.down)lines.push({label:'POC nến giảm',value:volumeArea.down.poc,color:'#f17c88'});
 }
 lines.push({label:'C',value:a.row.price,color:'#e6edf5'});
 const closes=series.map(c=>c.close);
 const maPoints=(period:number,shift=0)=>c.map((_,i)=>{const mid=sma(closes,period,offset+i);if(mid==null)return null;let value=mid;if(shift){let variance=0;for(let k=offset+i-period+1;k<=offset+i;k++)variance+=(closes[k]-mid)**2;value+=shift*2*Math.sqrt(variance/period);}return `${x(i)},${y(value)}`;}).filter(v=>v!=null).join(' ');
 const labelPositions=new Map<string,number>();
 const ordered=lines.filter(ln=>ln.value>=lo&&ln.value<=hi).sort((a,b)=>y(a.value)-y(b.value));
 let lastLabel=T-15;
 for(const ln of ordered){const at=Math.max(y(ln.value),lastLabel+14);labelPositions.set(ln.label,at);lastLabel=at;}
 const overflow=Math.max(0,lastLabel-(H-B));
 if(overflow) for(const [key,value] of labelPositions)labelPositions.set(key,value-overflow);
 const zone=(low:number,high:number,color:string,label:string)=>{const top=y(high),bottom=y(low);return <g key={label}><rect x={L} y={top} width={pw} height={Math.max(2,bottom-top)} fill={color} fillOpacity=".09"/><text x={L+8} y={top+14} fill={color} fontSize="10">{label} · {price(low)}–{price(high)}</text></g>;};
 const trendEventDate=(time:number)=>{
  const known=closed.knownAt[closed.bars.findIndex(bar=>bar.time===time)];
  return `${sessionDate(time)}${known!=null&&known!==time?` (biết từ ${sessionDate(known)})`:''}`;
 };
 return <section className="chart panel"><div className="chart-head"><div><span className="eyebrow">PRICE STRUCTURE</span><h3>{a.row.symbol} <span>· {frame} · nghìn VNĐ</span></h3></div><div className="segmented">{(['D','W','M'] as Frame[]).map(f=><button key={f} className={frame===f?'active':''} aria-pressed={frame===f} onClick={()=>{setFrame(f);setHover(null);}}>{f}</button>)}{[...new Set([80,160,250,series.length])].map(n=><button className={count===n?'active':''} key={n} onClick={()=>{setCount(n);setHover(null);}}>{n===series.length?'Tất cả':n+' nến'}</button>)}</div></div><div className="chart-tools"><label>Quy mô Wyckoff <select aria-label="Quy mô Wyckoff" value={wyckoffScale} onChange={e=>setWyckoffScale(e.target.value as Scale)}>{Object.entries(SCALE_NAMES).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>{rangeContext?.startTime!=null&&<button className="button subtle" onClick={()=>{setLayers(v=>({...v,wyckoff:true}));setCount(Math.min(series.length,series.length-series.findIndex(b=>b.time===rangeContext.startTime)+10));setHover(null);}}>Xem trọn vùng Wyckoff</button>}{Object.entries(layers).filter(([key])=>key!=='vsaSequence'||frame==='D').map(([key,v])=><label key={key}><input type="checkbox" checked={v} onChange={()=>setLayers({...layers,[key]:!v})}/>{{ob:'Order Block',fvg:'Fair Value Gap',major:'SMC swing lớn',fib:'Fibonacci / OTE',plan:'Kế hoạch T+',pivots:'Test MA/Tenkan/Kijun/DG/Kumo & pivot',ichi:'Tenkan/Kijun · khung đang xem',tkD:'TK/KJ D · mức hiện tại',tkW:'TK/KJ W · đã đóng',tkM:'TK/KJ M · đã đóng',dgD:'DG ngày',dgW:'DG tuần',dgM:'DG tháng',kumo:'Kumo lịch sử',ma:'MA9/20/50/200',bb:'BB20×2σ',wyckoff:'Wyckoff biên / sự kiện',divergence:'Phân kỳ sớm và xác nhận',darvas:'Hộp Darvas',channel:'Kênh song song',formations:'Mẫu hình giá',patterns:'Mẫu nến đã chốt',trend:'Trendline từ pivot đã chốt',volumeArea:'Vùng thanh khoản ước lượng',vsaSequence:'Chuỗi VSA / Wyckoff đã ghi nhận'}[key]}</label>)}<span className="muted">Tenkan{a.technical.config.tenkanPeriod} / Kijun{a.technical.config.kijunPeriod} không dịch26; đường W/M đang vẽ có thể còn hình thành. BB {frame}: {a.research.frames[frame].bbSqueeze?'đang bóp':'chưa bóp'}</span></div><div className="ohlc"><b>{new Date(at.time*1000).toLocaleDateString('vi-VN')}</b> <span>O {price(at.open)}</span><span>H {price(at.high)}</span><span>L {price(at.low)}</span><span>C <b className={at.close>=at.open?'positive':'negative'}>{price(at.close)}</b></span><span>Vol {fmt(at.volume/1e6,2)}M</span>{layers.ichi&&<><span style={{color:"#5ccebc"}}>Tenkan {price(pack.tenkan[offset+(hover==null?c.length-1:Math.min(hover,c.length-1))])}</span><span style={{color:"#d6a1ed"}}>Kijun {price(pack.kijun[offset+(hover==null?c.length-1:Math.min(hover,c.length-1))])}</span></>}{layers.ma&&([9,20,50,200] as const).map((period,i)=><span key={period} style={{color:['#74b2e8','#ce9d79','#bca9e2','#f4d46d'][i]}}>MA{period} {price(values.ma[period])}</span>)}{layers.bb&&<><span style={{color:'#9dbdaf'}}>BB trên {price(values.bb.upper)}</span><span style={{color:'#9dbdaf'}}>BB giữa {price(values.bb.mid)}</span><span style={{color:'#9dbdaf'}}>BB dưới {price(values.bb.lower)}</span></>}</div>{selectedShape&&<div className="formation-chart-actions"><FormationPicker shapes={shapes} selected={selectedShape} onChange={setFormationChoice}/>
  {shapeStart!=null&&shapeStart<offset&&<button type="button" className="button ghost" onClick={()=>{setCount(Math.min(series.length,series.length-shapeStart+5));setHover(null);}}>Xem trọn mẫu hình</button>}
 </div>}{layers.wyckoff&&<p className="chart-range-status">{rangeContext?rangeContext.confirmedRange?'Trading range đã đủ quy tắc; xem biên và tuổi cấu trúc.':'Khung swing tham chiếu · CHƯA XÁC NHẬN trading range.':'Chưa đủ swing được xác nhận ở quy mô này; thử quy mô khác hoặc khung D/W. Không vẽ hộp tùy ý.'} {rangeContext&&`${price(rangeContext.low)}–${price(rangeContext.high)} nghìn VNĐ. `}{rangeContext?.reason}</p>}<svg viewBox={`0 0 ${W} ${H}`} className="price-chart" role="img" aria-label={`Biểu đồ nến ${a.row.symbol} ${frame}, swing lớn, Fibonacci và vùng entry`} onMouseLeave={()=>setHover(null)} onMouseMove={e=>{const rect=e.currentTarget.getBoundingClientRect();setHover(Math.max(0,Math.min(c.length-1,Math.floor(((e.clientX-rect.left)/rect.width*W-L)/pw*c.length))));}}>
 <defs><clipPath id={plotId}><rect x={L} y={T} width={pw} height={ph}/></clipPath></defs>
 {[0,.25,.5,.75,1].map(f=><g key={f}><line x1={L} x2={end} y1={T+f*ph} y2={T+f*ph} stroke="#202b3a"/><text x={L+4} y={T+f*ph-5} fill="#728197" fontSize="11">{price(hi-f*span)}</text></g>)}
 {shownZones.map(z=>{
   if(z.low>hi||z.high<lo)return null;
   const i=c.findIndex(b=>b.time>=z.known);if(i<0)return null;
   const start=z.known<c[0].time?L:x(i),top=Math.max(T,y(z.high)),bottom=Math.min(H-B,y(z.low));
   const color=z.side==='tăng'?'#4dd6a6':'#f17c88',focused=frame==='D'&&supportZone===z.kind&&z.side==='tăng';
   return <g key={z.kind+z.side+z.origin} data-support-zone={focused?z.kind:undefined}><title>{`${z.kind} ${z.side} · ${price(z.low)}–${price(z.high)} · xác nhận ${sessionDate(z.known)}`}</title><rect x={start} y={top} width={end-start} height={Math.max(1,bottom-top)} stroke={color} fill={color} fillOpacity={focused ? .17 : .11} strokeOpacity={focused ? .95 : .7} strokeWidth={focused?1.8:1} strokeDasharray={z.kind==='FVG'?'3 4':undefined}/></g>;
 })}
 {layers.fib&&smc?.fib618&&smc.fib786?zone(Math.min(smc.fib786,smc.fib618),Math.max(smc.fib786,smc.fib618),'#a9a0d9','OTE 0.618–0.786'):null}
 {layers.volumeArea&&volumeArea&&<g clipPath={clipPlot}>{zone(volumeArea.val,volumeArea.vah,'#8eaedc','Vùng 70% KL ước lượng')}</g>}
 {layers.plan&&t?zone(t.low,t.high,'#4dd6a6','ENTRY'):null}
 {layers.plan&&t?.tp1Zone?zone(t.tp1Zone.low,t.tp1Zone.high,'#4dd6a6','VÙNG TP1'):null}
 {layers.plan&&t?.tp2Zone?zone(t.tp2Zone.low,t.tp2Zone.high,'#4dd6a6',t.tp2Projected?'VÙNG TP2 · DỰ PHÓNG':t.tp2Conditional?'VÙNG TP2 · có điều kiện':'VÙNG TP2'):null}
 {lines.filter(ln=>ln.value>=lo&&ln.value<=hi).map(ln=><g key={ln.label}><title>{ln.tip??ln.label}</title><line x1={L} x2={end} y1={y(ln.value)} y2={y(ln.value)} stroke={ln.color} strokeOpacity=".5" strokeDasharray="4 5"/><text x={end+7} y={(labelPositions.get(ln.label) ?? y(ln.value))+4} fill={ln.color} fontSize="10">{ln.label} {price(ln.value)}</text></g>)}
 {c.map((v,i)=>{const color=v.close>=v.open?'#4dd6a6':'#f17c88';return <g key={v.time}><line x1={x(i)} x2={x(i)} y1={y(v.high)} y2={y(v.low)} stroke={color}/><rect x={x(i)-barW/2} y={Math.min(y(v.close),y(v.open))} width={barW} height={Math.max(1,Math.abs(y(v.close)-y(v.open)))} fill={color}/><rect x={x(i)-barW/2} y={H-32-v.volume/maxVol*42} width={barW} height={v.volume/maxVol*42} fill={color} opacity=".3"/></g>;})}
 {box&&<rect clipPath={clipPlot} x={x(Math.max(0,box.startIndex-offset))} y={y(box.high)} width={Math.max(0,x(closed.bars.length-1-offset)-x(Math.max(0,box.startIndex-offset)))} height={y(box.low)-y(box.high)} fill="#e4af4b18" stroke="#e4af4b"><title>{`Darvas ${price(box.low)} – ${price(box.high)} · xác lập ${sessionDate(closed.knownAt[box.knownAt])}`}</title></rect>}
 {priceChannel&&[priceChannel.low,priceChannel.high].map(v=>{const last=closed.bars.length-1,start=Math.max(offset,priceChannel.start);return <line key={v} clipPath={clipPlot} x1={x(start-offset)} x2={x(last-offset)} y1={y(v+priceChannel.slope*(start-last))} y2={y(v)} stroke="#ba9afa"><title>{priceChannel.state}</title></line>;})}
 {selectedShape&&<FormationOverlay shape={selectedShape} x={i=>x(i-offset)} y={y} first={offset} last={closed.bars.length-1} left={L} right={end} top={T} bottom={T+ph} clipPath={clipPlot}/>}
 {showingFrozen&&frozenShape.breakoutIndex!=null&&<line data-role="retest-level" clipPath={clipPlot}
   x1={x(Math.max(frozenShape.breakoutIndex,offset)-offset)} x2={end} y1={y(frozenShape.level)} y2={y(frozenShape.level)}
   stroke="#f4c68c" strokeDasharray="4 4"><title>{`Mốc kiểm thử giữ từ phiên phá biên ${formationBreakoutAt}`}</title></line>}
 {layers.trend&&trends.map(line=>{
   const last=closed.bars.length-1;
   const start=Math.max(offset,line.first.index);
   if(last<=start)return null;
   const known=closed.knownAt[line.confirmedIndex];
   const firstDraw=series.findIndex(bar=>bar.time>=known);
   const split=Math.min(last,Math.max(start,firstDraw<0?last:firstDraw));
   const value=(index:number)=>line.value+line.slope*(index-last);
   const color=line.side==='RISING'?'#68cdb5':'#edab82';
   const name=line.side==='RISING'?'Trendline tăng':'Trendline giảm';
   return <g key={line.side} clipPath={clipPlot}>
    <title>{`${name} · ${sessionDate(line.first.time)} → ${sessionDate(line.second.time)} · biết từ ${sessionDate(known)} · ${TREND_LINE_LABELS[line.status]}`}</title>
    {split>start&&<line x1={x(start-offset)} y1={y(value(start))} x2={x(split-offset)} y2={y(value(split))} stroke={color} strokeWidth="1.6" strokeDasharray="3 5" opacity=".7"/>}
    {last>split&&<line x1={x(split-offset)} y1={y(value(split))} x2={x(last-offset)} y2={y(line.value)} stroke={color} strokeWidth="1.8"/>}
    {[line.first,line.second].filter(anchor=>anchor.index>=start).map(anchor=><circle key={anchor.index} cx={x(anchor.index-offset)} cy={y(anchor.price)} r="3" fill={color}/>)}
   </g>;
 })}
 {layers.patterns&&patterns.slice(-8).map((pattern,j)=>{
   const index=visible.get(pattern.time);
   if(index==null)return null;
   const bull=pattern.group.startsWith('BULL');
   const level=bull?c[index].low:c[index].high;
   const before=patterns.slice(-8).slice(0,j).filter(other=>other.time===pattern.time).length;
   return <text key={pattern.id+pattern.time} x={x(index)} y={y(level)+(bull?11:-12)+(bull?9:-9)*before} textAnchor="middle" fontSize="10" fill={bull?'#80e0c2':'#f6a1ac'}>
    <title>{`${pattern.label} · ${CANDLE_PATTERN_GROUPS[pattern.group]} · biết từ ${sessionDate(pattern.known)}`}</title>{bull?'▲':'▼'}
   </text>;
 })}
 {vsaMarks.map(mark=>{
   const index=c.findIndex(bar=>sessionDate(bar.time)===mark.date);
   if(index<0)return null;
   return <text key={mark.date} x={x(index)} y={y(c[index].high)-26} textAnchor="middle" fontSize="9" fill="#e4c381">
    <title>{`${mark.date} · ${mark.label} · mốc quan sát`}</title>{mark.label}
   </text>;
 })}
 {layers.ichi&&(['tenkan','kijun'] as const).map((key,j)=><polyline key={key} clipPath={clipPlot} points={c.map((_,i)=>pack[key][offset+i]==null?null:`${x(i)},${y(pack[key][offset+i]!)}`).filter(Boolean).join(' ')} fill="none" stroke={j?'#d6a1ed':'#5ccebc'} strokeWidth="1.6"><title>{`${key==='tenkan'?'Tenkan':'Kijun'} ${frame} · midpoint high/low`}</title></polyline>)}
 {layers.ma&&[9,20,50,200].map((period,i)=><polyline key={period} clipPath={clipPlot} points={maPoints(period)} fill="none" stroke={['#74b2e8','#ce9d79','#bca9e2','#f4d46d'][i]} strokeWidth="1.2"/>)}
 {layers.bb&&<polyline clipPath={clipPlot} points={maPoints(20)} fill="none" stroke="#9dbdaf" strokeDasharray="2 3" opacity=".65"><title>BB giữa · SMA20</title></polyline>}
 {layers.bb&&[-1,1].map(shift=><polyline key={shift} clipPath={clipPlot} points={maPoints(20,shift)} fill="none" stroke="#77978b" strokeDasharray="4 3" opacity=".7"/>)}
 {layers.major&&<polyline points={major.map(v=>`${x(visible.get(v.time)!)},${y(v.price)}`).join(' ')} fill="none" stroke="#e4c381" strokeWidth="2"/>}
 {layers.major&&major.slice(-18).map(v=><g key={v.time+v.kind}><circle cx={x(visible.get(v.time)!)} cy={y(v.price)} r="3" fill="#e4c381"><title>{`Tạo swing ${new Date(v.time*1000).toLocaleDateString('vi-VN')} · ZigZag ${smcSwingPercent(a.technical.config)}% ghi nhận tại ${v.confirmedI!=null&&series[v.confirmedI]?new Date(series[v.confirmedI].time*1000).toLocaleDateString('vi-VN'):'N/A'} · ${v.i===v.confirmedI?'cùng nến: chưa rõ thứ tự intraday':'ngày xác nhận khác ngày tạo cực trị'}`}</title></circle><text x={x(visible.get(v.time)!)} y={y(v.price)+(v.kind==='H'?-10:17)} textAnchor="middle" fill="#e4c381" fontSize="10">{v.kind} {price(v.price)}</text></g>)}
 {layers.pivots&&touches.filter(v=>visible.has(v.time)).map(v=><g key={v.time+v.kind}><circle cx={x(visible.get(v.time)!)} cy={y(v.price)} r={v.pivotConfirmed?4:2} fill={v.kind==='SUPPORT_TEST'?'#4dd6a6':'#f17c88'} fillOpacity={v.pivotConfirmed?1:.5}><title>{`${v.labels.join(' / ')} · ${v.kind} · ${v.pivotConfirmed?'Pivot xác nhận sau 3 nến phải':'Chỉ test, chưa xác nhận pivot'}`}</title></circle></g>)}
 {layers.kumo&&[pack.cloudTop,pack.cloudBot].map((values,j)=><polyline key={j} clipPath={clipPlot} points={c.flatMap((_,i)=>values[offset+i]!=null?[`${x(i)},${y(values[offset+i]!)}`]:[]).join(' ')} fill="none" stroke={j?'#b98e8e':'#7eaa8b'} strokeWidth="1.2"/>)}
 {layers.wyckoff&&rangeContext&&<g><rect x={x(Math.max(0,series.findIndex(b=>b.time===rangeContext.startTime)-offset))} y={y(rangeContext.high)} width={Math.max(1,pw*((c.length-1-Math.max(0,series.findIndex(b=>b.time===rangeContext.startTime)-offset))/c.length))} height={Math.max(1,y(rangeContext.low)-y(rangeContext.high))} fill={rangeContext.confirmedRange?'#c7b775':'#8ea3bd'} fillOpacity=".06" stroke={rangeContext.confirmedRange?'#c7b775':'#8ea3bd'} strokeDasharray={rangeContext.confirmedRange?'6 4':'2 6'}/><text x={L+5} y={T+18} fill={rangeContext.confirmedRange?'#c7b775':'#a4b7ce'} fontSize="11">{rangeContext.confirmedRange?`Wyckoff ${PHASE_NAMES[wyckoff.phase]} · ${wyckoff.event}`:'Biên swing tham chiếu · chưa đủ trading range'} · {SCALE_NAMES[wyckoffScale]}</text></g>}
 {layers.wyckoff&&wyckoffEvents.filter(v=>visible.has(v.b.time)).map(({b,w})=>{const i=visible.get(b.time)!;return w.event==='NONE'?null:<text key={b.time} x={x(i)} y={y(w.event==='SPRING_CANDIDATE'||w.event==='SOW'?b.low:b.high)+(w.event==='SPRING_CANDIDATE'||w.event==='SOW'?25:-20)} fill="#c7b775" fontSize="8" textAnchor="middle"><title>{w.reason}</title>{w.event==='SPRING_CANDIDATE'?'Spring?':w.event==='UPTHRUST_CANDIDATE'?'Upthrust?':w.event}</text>;})}
 {chartDivergences.filter(d=>visible.has(d.confirmationTime)&&visible.has(d.aTime)&&visible.has(d.bTime)).slice(-20).map((d,i)=><g key={i}><line x1={x(visible.get(d.aTime)!)} y1={y(d.aPrice)} x2={x(visible.get(d.bTime)!)} y2={y(d.bPrice)} stroke={d.kind.startsWith('bull')?'#4dd6a6':'#f17c88'} strokeDasharray="3 3"/><text x={x(visible.get(d.confirmationTime)!)} y={y(c[visible.get(d.confirmationTime)!].close)+(i%3)*12} fill="#bca9e2" fontSize="8"><title>{`${d.indicator} · ${DIV_NAMES[d.kind]} · xác nhận ${trendEventDate(d.confirmationTime)} · ${d.qualityReason??''}`}</title>{d.indicator} ✓</text></g>)}
 {layers.divergence&&a.research.frames[frame].earlyDivergences?.map((d)=>{
   const session=closed.bars[d.earlyAt],i=session?visible.get(session.time):undefined;
   if(i==null)return null;
   const bullish=d.kind.startsWith('bull'),color=bullish?'#4dd6a6':'#f17c88',offset=bullish?16:-16;
   return <circle key={d.id} cx={x(i)+(d.indicator==='RSI'?-6:d.indicator==='MACD'?-2:d.indicator==='MFI'?2:6)} cy={y(c[i].close)+offset} r="3" fill="#111923" stroke={color}>
    <title>{`${d.indicator} · ${DIV_NAMES[d.kind]} · ${d.transitions[0]?.status==='FORMING'?'hình thành':'đã phản ứng'} ngày ${sessionDate(d.earlyTime)} · ${d.statusReason}`}</title>
   </circle>;
 })}
 {[0,.25,.5,.75,1].map(f=>{const i=Math.round(f*(c.length-1));return <text key={f} x={x(i)} y={H-8} textAnchor="middle" fill="#728197" fontSize="10">{new Date(c[i].time*1000).toLocaleDateString('vi-VN',{month:'2-digit',year:'2-digit'})}</text>;})}
 {hover!=null&&<g><line x1={x(hover)} x2={x(hover)} y1={T} y2={H-30} stroke="#aebbd0" strokeDasharray="3 4"/><circle cx={x(hover)} cy={y(c[Math.min(hover,c.length-1)].close)} r="4" fill="#dfe7f3"/></g>}
 </svg><details className="chart-foot chart-structure" open={layers.patterns||layers.trend||layers.volumeArea||layers.formations}>
  <summary>Cấu trúc đã chốt · {frame}</summary>
  {layers.darvas&&<p>Darvas · {box?price(box.low)+' – '+price(box.high)+' nghìn VNĐ':'Chưa xác lập hộp'}</p>}
  {layers.channel&&<p>{priceChannel?priceChannel.state+' · '+price(priceChannel.low)+' – '+price(priceChannel.high)+' nghìn VNĐ':'Chưa đủ pivot cho kênh'}</p>}
  {missingRequestedShape&&<p>Mẫu hình đã chọn không có trong kết quả khung {frame} hiện tại.</p>}
  {showingFrozen&&<p>Mẫu hình theo phiên phá biên {formationBreakoutAt}. Đường ngang kéo dài là mốc dùng để kiểm tra retest.</p>}
  {layers.formations&&(selectedShape?<FormationDetail shape={selectedShape}/>:<p>Chưa có mẫu hình giá đủ điều kiện.</p>)}
  {layers.divergence&&<p>Chấm rỗng đánh dấu nến có thể quan sát sớm. Dấu ✓ đánh dấu nến xác nhận.</p>}
  <p>{closed.bars.length?`Đọc đến nến ${sessionDate(closed.bars.at(-1)!.time)}.`:'Chưa có nến đã chốt ở khung này.'} {closed.pending&&'Nến đang hình thành nằm ngoài phần đọc cấu trúc.'}</p>
  {layers.patterns&&<div><b>Mẫu nến gần nhất</b>{patterns.length?<ul>
   {[...patterns].reverse().slice(0,4).map(pattern=><li key={pattern.id+pattern.time}>{pattern.label} · {CANDLE_PATTERN_GROUPS[pattern.group]} · {sessionDate(pattern.time)}{pattern.known!==pattern.time?` · biết từ ${sessionDate(pattern.known)}`:''}</li>)}
  </ul>:<p>{closed.bars.length<7?'Cần ít nhất 7 nến đã chốt để kiểm tra mẫu hai nến và xu hướng trước đó.':`Chưa gặp mẫu trong ${Math.min(PATTERN_LOOKBACK,closed.bars.length)} nến đã chốt gần nhất.`}</p>}</div>}
  {layers.trend&&<div><b>Trendline</b>{trends.length?<ul>{trends.map(line=><li key={line.side}>
   {line.side==='RISING'?'Tăng từ đáy':'Giảm từ đỉnh'} · <b>{TREND_LINE_LABELS[line.status]}</b> · {price(line.value)} nghìn VNĐ · close {Math.abs(line.distancePct)<.005?'tại đường':`${line.distancePct>0?'trên':'dưới'} đường ${fmt(Math.abs(line.distancePct),2)}%`}.
   {' '}Neo {sessionDate(line.first.time)} ({price(line.first.price)}) và {sessionDate(line.second.time)} ({price(line.second.price)}) · biết từ {sessionDate(closed.knownAt[line.confirmedIndex])} · {line.tests?`${line.tests} đợt test giữ sau hai neo`:'hai neo, chờ test giữ thêm'}.
   {line.breakTime&&` Phá ${trendEventDate(line.breakTime)}.`}{line.retestTime&&` Retest ${trendEventDate(line.retestTime)}.`}{line.reclaimTime&&` Quay lại ${trendEventDate(line.reclaimTime)}.`}
  </li>)}</ul>:<p>Chưa có cặp pivot đã chốt phù hợp ở khung này.</p>}</div>}
  {layers.volumeArea&&<div><b>Vùng thanh khoản ước lượng</b>{volumeArea?<>
   <p>{volumeArea.bars} nến {frame} từ {sessionDate(volumeArea.start)} đến {sessionDate(volumeArea.end)} · POC {price(volumeArea.poc)} · vùng 70% {price(volumeArea.val)}–{price(volumeArea.vah)} nghìn VNĐ.</p>
   <p>Nến tăng {volumeArea.up?`· POC ${price(volumeArea.up.poc)} · vùng ${price(volumeArea.up.val)}–${price(volumeArea.up.vah)} nghìn VNĐ`:'· chưa đủ mẫu'}. Nến giảm {volumeArea.down?`· POC ${price(volumeArea.down.poc)} · vùng ${price(volumeArea.down.val)}–${price(volumeArea.down.vah)} nghìn VNĐ`:'· chưa đủ mẫu'}. Mỗi nhóm cần ít nhất ba nến có khối lượng.</p>
  </>:<p>Cần {VOLUME_ZONE_MIN}–{VOLUME_ZONE_WINDOW} nến có ít nhất 80% số nến có khối lượng dương để ước lượng.</p>}</div>}
  <details><summary>Cách đọc</summary><p>Mẫu nến xác định hướng từ năm nến trước cụm, với ít nhất ba trên bốn bước giá đóng cùng chiều và tổng thay đổi từ 0,5%. Nhấn chìm cần thân nến sau phủ thân trước. Búa và sao băng cần nến sau đóng vượt biên theo hướng đảo chiều. Inside bar và ba nến nghỉ cần đóng ra ngoài biên theo xu hướng trước.</p><p>Trendline nối cặp pivot cùng loại mới nhất còn phù hợp trong 120 nến. Mỗi pivot cần ba nến phải đã chốt. Nét đứt đánh dấu phần nối trước khi biết. Đóng vượt đệm max(0,3% mốc, 0,25 ATR14) ghi nhận phá. “Gần” dùng max(1% mốc, 0,5 ATR14). Khi thiếu ATR dùng phần trăm. Cặp neo quá 40 nến kể từ xác nhận được bỏ khỏi lần đọc hiện tại.</p><p>Ước lượng thanh khoản chia biên giá thành 30 khoảng. Toàn bộ khối lượng mỗi nến được xếp theo giá đóng. POC là khoảng có khối lượng ước lượng cao nhất. Nến tăng/giảm phân nhóm theo close so với open, phản ánh OHLCV tổng hợp của riêng khung đang xem.</p></details>
 </details>{(layers.ob||layers.fvg)&&<details className="chart-foot"><summary>Vùng SMC còn hiệu lực · {frame} · {shownZones.length} vùng</summary><p>Xanh là vùng tăng, đỏ là vùng giảm. Viền liền là OB, viền đứt là FVG. Mỗi vùng bắt đầu từ phiên xác nhận. Bảng gồm cả vùng ngoài thang giá đang xem.</p>{shownZones.length>0&&<div className="table-scroll"><table><thead><tr>{['Vùng','Biên giá','Nến gốc','Phiên xác nhận','Trạng thái'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{shownZones.map(z=><tr key={z.kind+z.side+z.origin}><td>{z.kind} {z.side}</td><td>{price(z.low)}–{price(z.high)}</td><td>{sessionDate(z.origin)}</td><td>{sessionDate(z.known)}</td><td>{z.touched?'Đã chạm':'Chưa test'}</td></tr>)}</tbody></table></div>}</details>}<div className="chart-foot">Giá trị MA/BB trên đầu chart đi theo nến đang rê chuột, thiếu lịch sử hiện —. Khung swing tham chiếu màu xám chỉ hỗ trợ quan sát, không dùng sinh sự kiện Wyckoff. MA: xanh MA9 · cam MA20 · tím MA50 · vàng MA200. Chấm nhỏ: test đường; chấm lớn: pivot có 3 nến phải xác nhận (rê chuột xem mức test). DG ngang/Fib là bản đồ hiện tại; Kumo và MA là đường lịch sử. Wyckoff là giả thuyết OHLCV, không khẳng định pha gom/xả. {layers.wyckoff&&wyckoff.reason} Sự kiện Wyckoff hiển thị tối đa250 nến gần nhất; mũi tên Spring?/Upthrust? là ứng viên. Nến D hôm nay trước16h VN và W/M cuối có thể chưa hoàn tất; chỉ xác nhận sau khi đóng.</div></section>;
}
