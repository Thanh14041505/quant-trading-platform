import {ticketEntry} from './execution';
import {darvasAt} from './structure/boxes.mjs';
import {channel,formations} from './structure/engine.mjs';
import {FormationDetail,FormationOverlay,FormationPicker,formationId as shapeId,formationPrices,formationStart} from './structure/FormationOverlay';
import type {ChartFormation} from './structure/FormationOverlay';
import {confirmedPivots as structurePivots} from './quant/pivots';
import {chartZones} from './quant/chart-zones';
import {formatVnSession,sessionIndex,vnDateFromUnix as sessionDate} from './quant/dates';
import {CANDLE_PATTERN_GROUPS, candlePatternsAt} from './quant/candle-patterns';
import {approximateVolumeZone, closedChartFrame, trendLines, VOLUME_ZONE_MIN, VOLUME_ZONE_WINDOW, type TrendLineStatus} from './quant/chart-structure';
import {matchResistance,RESISTANCE_LABELS} from './resistance';
import type {ResistanceRead} from './resistance';
import {smcSwingFraction,smcSwingPercent} from './quant/smc-config';
import {chartValues,measureMove} from './chart-values';
import {rangeContextAt} from './money-flow/range-context';
import {SCALE_NAMES} from './money-flow/range';
import type {Scale} from './money-flow/range';
import { sma } from './quant/math';
import {resample} from './quant/indicators';
import {significantZigZag} from './quant/smc';
import {prepareFrame,wyckoffAt} from './research';
import type {Frame} from './technical';
import {WyckoffPlot} from './strategy-lab/WyckoffPlot';
import type {SmartReadResult} from './strategy-lab/rules';
import {readVsaCandle,vsaVolumeTiers,VSA_UNRATED_VOLUME_COLOR,VSA_VOLUME_COLORS} from './strategy-lab/vsa-context';
import {VsaVolumeGuide} from './strategy-lab/VsaVolumeGuide';
import {DIV_NAMES,PHASE_NAMES} from './ResearchPanel';
import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {ChartControls,type ChartLayers} from './ChartControls';
import {DEFAULT_CHART_WINDOW,fitChart} from './chart-viewport';
import {useChartViewport} from './use-chart-viewport';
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
export {Spark} from './Spark';
export function Chart({a,resistance,resistanceWindow=40,methodLevels,planTicket=a.ticket,formationId,formationBreakoutAt,structureLayer,supportZone,phaseOnChart,onPhaseLayerChange}:{a:Analysis;planTicket?:Analysis['ticket'];resistance?:ResistanceRead[];resistanceWindow?:20|40;methodLevels?:readonly {label:string;value:number;frame:Frame}[];formationId?:string;formationBreakoutAt?:string;structureLayer?:'channel'|'darvas'|'wyckoff';supportZone?:'OB'|'FVG';phaseOnChart?:boolean;onPhaseLayerChange?:(visible:boolean)=>void}) {
 const [frame,setFrame]=useState<Frame>('D');
 const series=useMemo(()=>frame==='D'?a.feed.candles:resample(a.feed.candles,frame==='W'?'week':'month'),[a.feed.candles,frame]);
 const pack=useMemo(()=>prepareFrame(series,frame,a.technical.config),[a.technical.config,frame,series]);
 const navigation=useChartViewport(series.length,resistance?.length&&frame==='D'?158:123,`${a.row.symbol}-${frame}`);
 const {start:offset,end:windowEnd,count,offset:barsBehind}=navigation.range;
 const latest=barsBehind===0;
 const [measurement,setMeasurement]=useState<number|'pick'|null>(null);
 useEffect(()=>setMeasurement(null),[frame,a.feed,a.row.symbol]);
 const [expanded,setExpanded]=useState(false);
 const chartRef=useRef<HTMLElement>(null);
 useEffect(()=>{
  const chart=chartRef.current;
  if(!expanded||!chart)return;
  const trigger=chart.querySelector<HTMLButtonElement>('[data-chart-expand]');
  const previousOverflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  trigger?.focus();
  const onKey=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();setExpanded(false);return;}
   if(event.key!=='Tab')return;
   const focusable=[...chart.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled),input:not(:disabled),summary,[tabindex="0"]')].filter(el=>el.getClientRects().length);
   const first=focusable[0],last=focusable.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  };
  document.addEventListener('keydown',onKey);
  return ()=>{
   document.body.style.overflow=previousOverflow;
   document.removeEventListener('keydown',onKey);
   trigger?.focus({preventScroll:true});
  };
 },[expanded]);
 const [wyckoffScale,setWyckoffScale]=useState<Scale>(structureLayer==='wyckoff'?'SHORT':'MEDIUM');
 const wyckoff=useMemo(()=>wyckoffAt(series,series.length-1,40,wyckoffScale),[series,wyckoffScale]);
 const rangeContext=useMemo(()=>rangeContextAt(series,series.length-1,wyckoffScale),[series,wyckoffScale]);
 function countSafe(){return Math.min(series.length,250);}
 const [configured,setLayers]=useState<ChartLayers>({major:true,fib:true,plan:true,pivots:false,ichi:true,tkD:false,tkW:false,tkM:false,dgD:false,dgW:false,dgM:false,kumo:false,ma:false,bb:false,wyckoff:structureLayer==='wyckoff',wyckoffPhase:false,divergence:false,ob:supportZone==='OB',fvg:supportZone==='FVG',patterns:true,trend:true,volumeArea:false,vsaSequence:false,vsaVolume:true,darvas:structureLayer==='darvas',channel:structureLayer==='channel',formations:!!formationId});
 const [priceOnly,setPriceOnly]=useState(false);
 const layers=useMemo(()=>priceOnly
  ? Object.fromEntries(Object.keys(configured).map(key=>[key,false])) as ChartLayers
  : configured,[configured,priceOnly]);
 const showPhaseLayer=!priceOnly&&(phaseOnChart??layers.wyckoffPhase);
 const wyckoffEvents=useMemo(()=>!layers.wyckoff?[]:series.slice(-countSafe()).map((b,j)=>({b,w:wyckoffAt(series,Math.max(0,series.length-countSafe())+j,40,wyckoffScale)})),[series,wyckoffScale,layers.wyckoff]);
 useEffect(()=>{if(phaseOnChart){setPriceOnly(false);setFrame('D');}},[phaseOnChart]);
 const [formationChoice,setFormationChoice]=useState(formationId??'');
 useEffect(()=>{
  if(!formationId&&!structureLayer&&!supportZone)return;
  setPriceOnly(false);
  setFrame('D');
  navigation.choose({count:DEFAULT_CHART_WINDOW,offset:0});
  if(formationId)setFormationChoice(formationId);
  if(structureLayer==='wyckoff'||structureLayer==='darvas')setWyckoffScale(structureLayer==='wyckoff'?'SHORT':'MEDIUM');
  setLayers(previous=>({...previous,...(formationId?{formations:true}:{}),
   ...(structureLayer?{[structureLayer]:true}:{}),...(supportZone?{[supportZone==='OB'?'ob':'fvg']:true}:{})}));
 },[formationId,formationBreakoutAt,structureLayer,supportZone]);
 const plotId=useId().replace(/:/g,'');
 const plotHelpId=`${plotId}-help`;
 const clipPlot=`url(#${plotId})`;
 const closed=useMemo(()=>closedChartFrame(a.feed.candles,frame,a.feed.fetchedAt),[a.feed,frame]);
 const chartDivergences=useMemo(()=>{
  if(!layers.divergence)return [];
  return closed.pending?prepareFrame(closed.bars,frame,a.technical.config).divergences:pack.divergences;
 },[layers.divergence,closed,frame,a.technical.config,pack]);
 const patterns=useMemo(()=>!layers.patterns?[]:closed.bars.slice(-PATTERN_LOOKBACK).flatMap((_,index,window)=>{
  const at=closed.bars.length-window.length+index;
  return candlePatternsAt(closed.bars,at).map(pattern=>({...pattern,known:closed.knownAt[at]}));
 }),[closed,layers.patterns]);
 const trends=useMemo(()=>layers.trend?trendLines(closed.bars):[],[closed,layers.trend]);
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
 const volumeArea=useMemo(()=>layers.volumeArea?approximateVolumeZone(closed.bars):null,[closed,layers.volumeArea]);
 const allZones=useMemo(()=>layers.ob||layers.fvg?chartZones(a.feed.candles,frame,a.feed.fetchedAt,smcSwingFraction(a.technical.config)):[],[a,frame,layers.ob,layers.fvg]);
 const shownZones=allZones.filter(z=>z.kind==='OB'?layers.ob:layers.fvg);
 const volumeTiers=useMemo(()=>frame==='D'&&layers.vsaVolume?vsaVolumeTiers(a.feed.candles,a.feed.fetchedAt):null,[a.feed,frame,layers.vsaVolume]);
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
 const c=series.slice(offset,windowEnd);
 const zz=frame==='D'?a.row.smc?.zigzag??[]:significantZigZag(series,smcSwingFraction(a.technical.config));
 const lastH=zz.filter(z=>z.kind==='H').at(-1),lastL=zz.filter(z=>z.kind==='L').at(-1),rangeHigh=lastH?.price,rangeLow=lastL?.price;
 const currentFib=frame==='D'?a.row.smc:(rangeHigh!=null&&rangeLow!=null&&rangeHigh>rangeLow?{fib236:rangeHigh-(rangeHigh-rangeLow)*.236,fib382:rangeHigh-(rangeHigh-rangeLow)*.382,fib500:(rangeHigh+rangeLow)/2,fib618:rangeHigh-(rangeHigh-rangeLow)*.618,fib786:rangeHigh-(rangeHigh-rangeLow)*.786}:null);
 const smc=latest?currentFib:null,t=latest&&frame==='D'?planTicket:null,entryZone=ticketEntry(t??null);
 const {width:W,height:H}=navigation.size,L=navigation.left,end=navigation.right,T=17,B=91,pw=end-L,ph=H-T-B;
 const visible=new Map(c.map((x,i)=>[x.time,i]));
 const major=zz.filter(x=>visible.has(x.time)&&(latest||x.confirmedI!=null&&x.confirmedI<windowEnd));
 const touches=!layers.pivots?[]:frame==='D'?a.research.touches:c.flatMap((b,j)=>{const i=offset+j;const levels=[...([9,20,50,200] as const).map(p=>({v:pack.ma[p][i],label:`MA${p} ${frame}`})),{v:pack.tenkan[i],label:`Tenkan ${frame}`},{v:pack.kijun[i],label:`Kijun ${frame}`},{v:pack.dg65[i],label:`DG65 ${frame}`},{v:pack.dg129[i],label:`DG129 ${frame}`},{v:pack.cloudTop[i],label:`Kumo↑ ${frame}`},{v:pack.cloudBot[i],label:`Kumo↓ ${frame}`}];return (['SUPPORT_TEST','RESISTANCE_REJECT'] as const).flatMap(kind=>{const hit=levels.filter(l=>l.v!=null&&(kind==='SUPPORT_TEST'?Math.abs(b.low/l.v-1)<=a.technical.tolerance/100&&b.close>=l.v:Math.abs(b.high/l.v-1)<=a.technical.tolerance/100&&b.close<=l.v));const value=kind==='SUPPORT_TEST'?b.low:b.high;const confirmed=i>=3&&i+3<windowEnd&&series.slice(i-3,i+4).every(x=>kind==='SUPPORT_TEST'?x.low>=value:x.high<=value);return hit.length?[{i,time:b.time,price:value,kind,labels:hit.map(l=>l.label),pivotConfirmed:confirmed,confirmedAt:confirmed?i+3:null}]:[];});});
 if(!c.length)return <section className="chart panel"><p>Chưa có nến để vẽ biểu đồ {a.row.symbol}.</p></section>;
 const lastVisible=windowEnd-1;
 const shapeOnPlot=selectedShape&&(latest||showingFrozen&&(selectedShape.knownTime??Infinity)<=c.at(-1)!.time)?selectedShape:null;
 const planExtras=layers.plan&&t?[t.sl,t.tp1,t.tp2,t.low,t.high,t.tp1Zone?.high,t.tp2Zone?.high].filter((v):v is number=>v!=null):[];
 const extras=[...planExtras,...(shapeOnPlot?formationPrices(shapeOnPlot,true,offset,lastVisible):[]),...(latest&&box?[box.low,box.high]:[]),...(latest&&layers.wyckoff?[rangeContext?.low,rangeContext?.high].filter((v):v is number=>v!=null):[])];
 const lo=Math.min(...c.map(x=>x.low),...extras)*.98,hi=Math.max(...c.map(x=>x.high),...extras)*1.02,span=hi-lo||1;
 const x=(i:number)=>L+(i+.5)/c.length*pw,y=(v:number)=>T+(hi-v)/span*ph;
 const maxVol=Math.max(...c.map(x=>x.volume),1),barW=Math.max(.45,Math.min(30,pw/c.length*.68));
 const hovered=navigation.cursor?Math.min(navigation.cursor.index,c.length-1):null;
 const hoverIndex=offset+(hovered??c.length-1),at=series[hoverIndex],values=chartValues(series,hoverIndex);
 const move=typeof measurement==='number'?measureMove(series,measurement,hoverIndex):null;
 const previous=series[hoverIndex-1];
 const change=previous?.close>0?100*(at.close/previous.close-1):null;
 const vsaIndex=volumeTiers?closed.bars.findIndex(bar=>bar.time===at.time):-1;
 const vsaRead=vsaIndex>=0?readVsaCandle(closed.bars,vsaIndex):null;
 const cursorY=navigation.cursor&&navigation.cursor.y>=T&&navigation.cursor.y<=H-B?navigation.cursor.y:null;
 const lines:{label:string;value:number;color:string;tip?:string}[]=[];
 if(layers.fib&&smc){for(const [label,value] of [['0.236',smc.fib236],['0.382',smc.fib382],['0.500',smc.fib500],['0.618',smc.fib618],['0.786',smc.fib786]] as [string,number|null][])if(value!=null)lines.push({label,value,color:'#a9a0d9'});}
 if(layers.plan&&t&&!entryZone){lines.push({label:'Vô hiệu',value:t.sl,color:'#f17c88'},{label:t.tp1Zone?'Cản':'Dự phóng',value:t.tp1,color:'#e4af4b'});}
 if(layers.plan&&t&&entryZone){lines.push({label:'SL',value:t.sl,color:'#f17c88'},{label:'TP1',value:t.tp1,color:'#4dd6a6'});if(t.maxBuyPrice>=t.low&&t.maxBuyPrice<t.high)lines.push({label:'Giá mua tối đa',value:t.maxBuyPrice,color:'#e4af4b'});if(t.tp2)lines.push({label:t.tp2Projected?'TP2 DỰ PHÓNG':t.tp2Conditional?'TP2 *':'TP2',value:t.tp2,color:'#4dd6a6'});}
 if(layers.plan&&t?.obstacles){for(const [i,z] of t.obstacles.slice(0,3).entries()){const e=matchResistance(resistance,z),retired=e&&(e.status==='ABOVE'||e.status==='RETIRED'),badge=!e?'':retired?' · Đã vượt':e.grade==='STRONG'?' · Mạnh':e.grade==='MODERATE'?' · Có phản ứng':e.grade==='UNTESTED'?' · Chưa test':e.grade==='INSUFFICIENT'?' · N/A':' · Ít chứng cứ';lines.push({label:`Cản ${i+1}${badge}`,value:z.low,color:retired?'#a2b1c3':e?.grade==='STRONG'?'#f092a3':'#d9a569',tip:e?`${resistanceWindow}D · ${RESISTANCE_LABELS[e.grade]} · ${e.reason} ${e.against.join(' ')}`:`Cản ${i+1}`});}}
 if(latest&&(layers.tkD||layers.tkW||layers.tkM))for(const level of a.technical.levels){if((level.kind==='TENKAN'||level.kind==='KIJUN')&&layers[('tk'+level.frame) as 'tkD'|'tkW'|'tkM'])lines.push({label:level.label+' hiện tại'+(level.frame==='D'?'':' · đã đóng'),value:level.value,color:level.kind==='TENKAN'?'#5ccebc':'#d6a1ed'});}
 if(latest&&(layers.dgD||layers.dgW||layers.dgM)){const pool=[...a.technical.levels].sort((a,b)=>b.strength-a.strength);for(const l of pool){if((l.kind!=='DG65'&&l.kind!=='DG129')||!layers[('dg'+l.frame) as 'dgD'|'dgW'|'dgM']||l.value<lo||l.value>hi)continue;if(lines.some(x=>Math.abs(x.value/l.value-1)<.002))continue;lines.push({label:l.label,value:l.value,color:l.role==='SUPPORT'?'#5faacc':'#d9a569'});}}
 for(const level of latest&&!priceOnly?methodLevels??[]:[]){
  if(level.frame!==frame||lines.some(line=>line.label===level.label&&line.value===level.value))continue;
  lines.push({label:level.label,value:level.value,color:'#8ec8f3',tip:'Mốc cấu trúc · '+level.label});
 }
 if(latest&&layers.volumeArea&&volumeArea){
  lines.push({label:'POC ước lượng',value:volumeArea.poc,color:'#8eaedc'});
  if(volumeArea.up)lines.push({label:'POC nến tăng',value:volumeArea.up.poc,color:'#4dd6a6'});
  if(volumeArea.down)lines.push({label:'POC nến giảm',value:volumeArea.down.poc,color:'#f17c88'});
 }
 lines.push({label:'C',value:c.at(-1)!.close,color:'#e6edf5'});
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
 const lastDate=formatVnSession(c.at(-1)!.time);
 const tickCount=Math.min(c.length,W<500?3:W<780?4:6);
 const dateTicks=Array.from({length:tickCount},(_,i)=>Math.round(i*(c.length-1)/Math.max(1,tickCount-1)));
 const volumeBaseline=H-27;
 const tickText=(time:number)=>formatVnSession(time).slice(count>250?3:0,count>250?10:5);
 const rangeIndex=rangeContext?.startTime==null?-1:series.findIndex(b=>b.time===rangeContext.startTime);
 const shapeEnd=selectedShape?Math.max(selectedShape.knownIndex??0,selectedShape.breakoutIndex??0,...selectedShape.points):null;
 const fitShape=shapeStart!=null&&shapeEnd!=null&&(shapeStart<offset||shapeEnd>=windowEnd||!latest&&!showingFrozen)
  ?()=>navigation.choose(fitChart(series.length,shapeStart,showingFrozen?shapeEnd:series.length-1,8)):undefined;
 return <section ref={chartRef} className={`chart panel price-chart-panel${expanded?' is-expanded':''}`}
  role={expanded?'dialog':undefined} aria-modal={expanded||undefined} aria-label={`Biểu đồ ${a.row.symbol}`}>
  <ChartControls priceOnly={priceOnly} name={a.row.symbol} frame={frame} total={series.length} count={count} offset={barsBehind}
   expanded={expanded} setExpanded={()=>setExpanded(value=>!value)} setFrame={setFrame} pickCount={count=>navigation.choose({count,offset:0})}
   pan={navigation.pan} zoom={navigation.zoom} latest={()=>navigation.choose({count:DEFAULT_CHART_WINDOW,offset:0})}
   layers={{...layers,wyckoffPhase:showPhaseLayer}} toggle={layer=>{
    if(layer==='wyckoffPhase'&&onPhaseLayerChange)onPhaseLayerChange(!showPhaseLayer);
    else setLayers(current=>({...current,[layer]:!current[layer]}));
   }} scale={wyckoffScale} setScale={setWyckoffScale}
   fitWyckoff={rangeIndex<0?undefined:()=>{setLayers(current=>({...current,wyckoff:true}));navigation.choose(fitChart(series.length,rangeIndex,series.length-1,10));}}
   indicatorNote={<>Tenkan{a.technical.config.tenkanPeriod} / Kijun{a.technical.config.kijunPeriod} không dịch 26 nến. W/M cuối có thể đang hình thành. BB {frame} {a.research.frames[frame].bbSqueeze?'đang bóp':'chưa bóp'}.</>}/>
  <div className="price-chart-window" aria-live="polite">
   <button type="button" className="price-chart-button" aria-pressed={priceOnly}
    onClick={()=>setPriceOnly(value=>!value)}>{priceOnly?'Khôi phục các lớp':'Chỉ giá và khối lượng'}</button>
   <button type="button" className="price-chart-button measure-toggle" aria-pressed={measurement!==null}
    onClick={()=>setMeasurement(measurement===null?'pick':null)}>
    {measurement===null?'Đo biến động':measurement==='pick'?'Hủy đo':'Xóa mốc'}</button>
   {measurement==='pick'&&<span role="status">Chọn nến làm mốc, sau đó rê hoặc chạm vào nến khác.</span>}
   {move&&<span className="move-read" role="status">
    {formatVnSession(move.from.time)} → {formatVnSession(move.to.time)} · {move.bars} khoảng nến ·
    <b className={move.change>=0?'positive':'negative'}> {move.change>0?'+':''}{fmt(move.change,2)}%</b> theo giá đóng
    {closed.pending&&move.end===series.length-1?' · Tạm tính':''}
   </span>}
   <b className={latest?'positive':'amber-text'}>{latest?'Phiên mới nhất':'Đang xem lịch sử'}</b>
   <span>{formatVnSession(c[0].time)} – {lastDate} · {count} nến</span>
  </div>
  <div className="ohlc price-chart-ohlc">
   <b>{formatVnSession(at.time)}</b><span>O {price(at.open)}</span><span>H {price(at.high)}</span><span>L {price(at.low)}</span>
   <span>C <b className={at.close>=at.open?'positive':'negative'}>{price(at.close)}</b></span>
   {change!=null&&<b className={change>=0?'positive':'negative'}>Δ {change>0?'+':''}{fmt(change,2)}%</b>}
   <span>KL {fmt(at.volume/1e6,2)} triệu</span>
   {layers.ichi&&<><span style={{color:'#5ccebc'}}>Tenkan {price(pack.tenkan[hoverIndex])}</span><span style={{color:'#d6a1ed'}}>Kijun {price(pack.kijun[hoverIndex])}</span></>}
   {layers.ma&&([9,20,50,200] as const).map((period,i)=><span key={period} style={{color:['#74b2e8','#ce9d79','#bca9e2','#f4d46d'][i]}}>MA{period} {price(values.ma[period])}</span>)}
   {layers.bb&&<><span style={{color:'#9dbdaf'}}>BB trên {price(values.bb.upper)}</span><span style={{color:'#9dbdaf'}}>BB giữa {price(values.bb.mid)}</span><span style={{color:'#9dbdaf'}}>BB dưới {price(values.bb.lower)}</span></>}
  </div>
  {volumeTiers&&<VsaVolumeGuide time={at.time} read={vsaRead}/>}
  {selectedShape&&(shapes.length>1||fitShape)&&<div className="formation-chart-actions">
   <FormationPicker shapes={shapes} selected={selectedShape} onChange={setFormationChoice}/>
   {fitShape&&<button type="button" className="price-chart-button" onClick={fitShape}>Xem trọn mẫu hình</button>}
  </div>}
  {frame==='D'&&showPhaseLayer&&<p className="chart-range-status">{!latest?'Dải pha của chu kỳ đã ghi nhận · bắt đầu vào phiên đủ bằng chứng.':a.wyckoffPhase?.phase?`Wyckoff pha ${a.wyckoffPhase.phase} · ${a.wyckoffPhase.summary}`:'Chưa đủ bằng chứng để vẽ pha Wyckoff.'}</p>}
  {latest&&layers.wyckoff&&<p className="chart-range-status">{rangeContext?rangeContext.confirmedRange?'Trading range đã đủ quy tắc.':'Khung swing tham chiếu · chưa xác nhận trading range.':'Chưa đủ swing được xác nhận ở quy mô này. Thử quy mô khác hoặc khung D/W.'} {rangeContext&&`${price(rangeContext.low)}–${price(rangeContext.high)} nghìn VNĐ. `}{rangeContext?.reason}</p>}
  <svg ref={navigation.svgRef} viewBox={`0 0 ${W} ${H}`} className={`price-chart${navigation.dragging?' is-dragging':''}`}
   role="img" tabIndex={0} aria-label={`Biểu đồ nến ${a.row.symbol} ${frame} và khối lượng`} aria-describedby={plotHelpId} {...navigation.svgEvents}
   onKeyDown={event=>{
    if(event.key==='Enter'){
     event.preventDefault();
     setMeasurement(move?null:hoverIndex);
    }else navigation.svgEvents.onKeyDown(event);
   }}
   onPointerDown={event=>{
    navigation.svgEvents.onPointerDown(event);
    if(measurement!=='pick'||event.button!==0||!event.isPrimary)return;
    const rect=event.currentTarget.getBoundingClientRect();
    const position=((event.clientX-rect.left)/rect.width*W-L)/pw;
    if(position>=0&&position<=1)setMeasurement(offset+Math.min(c.length-1,Math.floor(position*c.length)));
   }}>
 <defs><clipPath id={plotId}><rect x={L} y={T} width={pw} height={ph}/></clipPath></defs>
 <rect x={L} y={T} width={pw} height={volumeBaseline-T} className="price-chart-plot-bg"/>
 {[0,.25,.5,.75,1].map(f=>{const row=T+f*ph;return <g key={f}>
  <line x1={L} x2={end} y1={row} y2={row} className="price-chart-grid"/>
  {[...labelPositions.values()].every(label=>Math.abs(row-label)>12)&&<text x={end+7} y={row+4} className="price-chart-axis-label">{price(hi-f*span)}</text>}
 </g>;})}
 {dateTicks.map(i=><line key={i} x1={x(i)} x2={x(i)} y1={T} y2={volumeBaseline} className="price-chart-grid"/>)}
 <line x1={L} x2={end} y1={volumeBaseline} y2={volumeBaseline} className="price-chart-grid"/>
 <text x={end+7} y={H-B+28} className="price-chart-axis-label">Khối lượng</text>
 <text x={end+7} y={H-B+43} className="price-chart-axis-label">{fmt(maxVol/1e6,2)} tr</text>
 {latest&&shownZones.map(z=>{
   if(z.low>hi||z.high<lo)return null;
   const i=c.findIndex(b=>b.time>=z.known);if(i<0)return null;
   const start=z.known<c[0].time?L:x(i),top=Math.max(T,y(z.high)),bottom=Math.min(H-B,y(z.low));
   const color=z.side==='tăng'?'#4dd6a6':'#f17c88',focused=frame==='D'&&supportZone===z.kind&&z.side==='tăng';
   return <g key={z.kind+z.side+z.origin} data-support-zone={focused?z.kind:undefined}><title>{`${z.kind} ${z.side} · ${price(z.low)}–${price(z.high)} · xác nhận ${sessionDate(z.known)}`}</title><rect x={start} y={top} width={end-start} height={Math.max(1,bottom-top)} stroke={color} fill={color} fillOpacity={focused ? .17 : .11} strokeOpacity={focused ? .95 : .7} strokeWidth={focused?1.8:1} strokeDasharray={z.kind==='FVG'?'3 4':undefined}/></g>;
 })}
 {layers.fib&&smc?.fib618&&smc.fib786?zone(Math.min(smc.fib786,smc.fib618),Math.max(smc.fib786,smc.fib618),'#a9a0d9','OTE 0.618–0.786'):null}
 {latest&&layers.volumeArea&&volumeArea&&<g clipPath={clipPlot}>{zone(volumeArea.val,volumeArea.vah,'#8eaedc','Vùng 70% KL ước lượng')}</g>}
 {layers.plan&&entryZone?zone(entryZone.low,entryZone.high,'#4dd6a6','ENTRY'):null}
 {layers.plan&&(entryZone||!t?.pricing)&&t?.tp1Zone?zone(t.tp1Zone.low,t.tp1Zone.high,'#4dd6a6','VÙNG TP1'):null}
 {layers.plan&&(entryZone||!t?.pricing)&&t?.tp2Zone?zone(t.tp2Zone.low,t.tp2Zone.high,'#4dd6a6',t.tp2Projected?'VÙNG TP2 · DỰ PHÓNG':t.tp2Conditional?'VÙNG TP2 · có điều kiện':'VÙNG TP2'):null}
 {ordered.map(ln=>{const label=W<520&&ln.label.length>6?`${ln.label.slice(0,6)}…`:ln.label;return <g key={ln.label}>
  <title>{`${ln.tip??ln.label} · ${price(ln.value)}`}</title>
  <line x1={L} x2={end} y1={y(ln.value)} y2={y(ln.value)} stroke={ln.color} strokeOpacity=".5" strokeDasharray="4 5"/>
  <text x={end+7} y={(labelPositions.get(ln.label)??y(ln.value))+4} fill={ln.color} fontSize={W<520?9:10}>{label} {price(ln.value)}</text>
 </g>;})}
 {c.map((v,i)=>{
  const color=v.close>=v.open?'#4dd6a6':'#f17c88',tier=volumeTiers?.get(v.time);
  const volumeColor=tier?VSA_VOLUME_COLORS[tier]:volumeTiers?VSA_UNRATED_VOLUME_COLOR:null;
  const volHeight=v.volume/maxVol*48;
  return <g key={v.time}>
   <line x1={x(i)} x2={x(i)} y1={y(v.high)} y2={y(v.low)} stroke={color}/>
   <rect x={x(i)-barW/2} y={Math.min(y(v.close),y(v.open))} width={barW} height={Math.max(1,Math.abs(y(v.close)-y(v.open)))} fill={color}/>
   <rect x={x(i)-barW/2} y={volumeBaseline-volHeight} width={barW} height={volHeight} fill={volumeColor??color}
    opacity={volumeColor ? .85 : .4} data-vsa-volume={volumeTiers?tier??'UNRATED':undefined}/>
  </g>;
 })}
 {latest&&box&&<rect clipPath={clipPlot} x={x(Math.max(0,box.startIndex-offset))} y={y(box.high)} width={Math.max(0,x(closed.bars.length-1-offset)-x(Math.max(0,box.startIndex-offset)))} height={y(box.low)-y(box.high)} fill="#e4af4b18" stroke="#e4af4b"><title>{`Darvas ${price(box.low)} – ${price(box.high)} · xác lập ${sessionDate(closed.knownAt[box.knownAt])}`}</title></rect>}
 {latest&&priceChannel&&[priceChannel.low,priceChannel.high].map(v=>{const last=closed.bars.length-1,start=Math.max(offset,priceChannel.start);return <line key={v} clipPath={clipPlot} x1={x(start-offset)} x2={x(last-offset)} y1={y(v+priceChannel.slope*(start-last))} y2={y(v)} stroke="#ba9afa"><title>{priceChannel.state}</title></line>;})}
 {shapeOnPlot&&<FormationOverlay shape={shapeOnPlot} x={i=>x(i-offset)} y={y} first={offset} last={Math.min(lastVisible,closed.bars.length-1)} left={L} right={end} top={T} bottom={T+ph} clipPath={clipPlot}/>}
 {shapeOnPlot&&showingFrozen&&frozenShape.breakoutIndex!=null&&<line data-role="retest-level" clipPath={clipPlot}
   x1={x(Math.max(frozenShape.breakoutIndex,offset)-offset)} x2={end} y1={y(frozenShape.level)} y2={y(frozenShape.level)}
   stroke="#f4c68c" strokeDasharray="4 4"><title>{`Mốc kiểm thử giữ từ phiên phá biên ${formationBreakoutAt}`}</title></line>}
 {latest&&layers.trend&&trends.map(line=>{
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
 {layers.pivots&&touches.filter(v=>visible.has(v.time)).map(v=>{
  const confirmed=v.pivotConfirmed&&(v.confirmedAt??Infinity)<windowEnd;
  return <g key={v.time+v.kind}><circle cx={x(visible.get(v.time)!)} cy={y(v.price)} r={confirmed?4:2} fill={v.kind==='SUPPORT_TEST'?'#4dd6a6':'#f17c88'} fillOpacity={confirmed?1:.5}><title>{`${v.labels.join(' / ')} · ${v.kind} · ${confirmed?'Pivot xác nhận sau 3 nến phải':'Chỉ test, chưa xác nhận pivot'}`}</title></circle></g>;
 })}
 {layers.kumo&&[pack.cloudTop,pack.cloudBot].map((values,j)=><polyline key={j} clipPath={clipPlot} points={c.flatMap((_,i)=>values[offset+i]!=null?[`${x(i)},${y(values[offset+i]!)}`]:[]).join(' ')} fill="none" stroke={j?'#b98e8e':'#7eaa8b'} strokeWidth="1.2"/>)}
 {latest&&layers.wyckoff&&rangeContext&&<g clipPath={clipPlot}><rect x={x(Math.max(0,rangeIndex-offset))} y={y(rangeContext.high)} width={Math.max(1,end-x(Math.max(0,rangeIndex-offset)))} height={Math.max(1,y(rangeContext.low)-y(rangeContext.high))} fill={rangeContext.confirmedRange?'#c7b775':'#8ea3bd'} fillOpacity=".06" stroke={rangeContext.confirmedRange?'#c7b775':'#8ea3bd'} strokeDasharray={rangeContext.confirmedRange?'6 4':'2 6'}/><text x={L+5} y={T+18} fill={rangeContext.confirmedRange?'#c7b775':'#a4b7ce'} fontSize="11">{rangeContext.confirmedRange?`Wyckoff ${PHASE_NAMES[wyckoff.phase]} · ${wyckoff.event}`:'Biên swing tham chiếu · chưa đủ trading range'} · {SCALE_NAMES[wyckoffScale]}</text></g>}
 {frame==='D'&&showPhaseLayer&&a.wyckoffPhase&&<WyckoffPlot read={a.wyckoffPhase} bars={c} left={L} right={end} top={T} y={y} clip={clipPlot}/>}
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
 {dateTicks.map(i=><text key={i} x={Math.max(L+21,Math.min(end-21,x(i)))} y={H-8} textAnchor="middle" className="price-chart-axis-label">{tickText(c[i].time)}</text>)}
 {move&&typeof measurement==='number'&&<g clipPath={clipPlot} pointerEvents="none">
   <rect x={x(move.start-offset)} width={x(move.end-offset)-x(move.start-offset)} y={T} height={ph} fill="#a296ff" opacity=".09"/>
   <line x1={x(move.start-offset)} x2={x(move.end-offset)} y1={y(move.from.close)} y2={y(move.to.close)} stroke="#c2baff" strokeDasharray="5 3" strokeWidth="2"/>
   <circle cx={x(measurement-offset)} cy={y(series[measurement].close)} r="5" fill="#b4a7ff" stroke="#f6f7ff"/>
 </g>}
 {hovered!=null&&<g className="price-chart-crosshair">
  <line x1={x(hovered)} x2={x(hovered)} y1={T} y2={volumeBaseline} className="price-chart-crosshair-line"/>
  {cursorY!=null&&<>
   <line x1={L} x2={end} y1={cursorY} y2={cursorY} className="price-chart-crosshair-line"/>
   <rect x={end+2} y={cursorY-10} width="61" height="20" rx="4"/>
   <text x={end+9} y={cursorY+4}>{price(hi-(cursorY-T)/ph*span)}</text>
  </>}
  <circle cx={x(hovered)} cy={y(at.close)} r="3"/>
  <rect x={Math.max(L,Math.min(end-82,x(hovered)-41))} y={H-23} width="82" height="21" rx="4"/>
  <text x={Math.max(L+41,Math.min(end-41,x(hovered)))} y={H-8} textAnchor="middle">{formatVnSession(at.time)}</text>
 </g>}
 </svg>
 <p className="price-chart-help" id={plotHelpId}>Kéo ngang để lướt · Cuộn để zoom · Phím ← →, +/−, Home/End. Dùng ↓ và ↑ để đọc từng nến, Enter để ghim hoặc xóa mốc đo.
  {!latest&&<span> Lớp chỉ có ở phiên mới nhất, như kế hoạch T+, tạm ẩn.</span>}
 </p>
 <details className="chart-foot chart-structure">
  <summary>Cấu trúc đã chốt · {frame}{!latest&&' · phiên mới nhất'}</summary>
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
  <details><summary>Cách đọc</summary><p>Mẫu nến xác định hướng từ năm nến trước cụm, với ít nhất ba trên bốn bước giá đóng cùng chiều và tổng thay đổi từ 0,5%. Nhấn chìm cần thân nến sau phủ thân trước. Búa và sao băng cần nến sau đóng vượt biên theo hướng đảo chiều. Inside bar và ba nến nghỉ cần đóng ra ngoài biên theo xu hướng trước.</p><p>Trendline nối cặp pivot cùng loại mới nhất còn phù hợp trong 120 nến. Mỗi pivot cần ba nến phải đã chốt. Nét đứt đánh dấu phần nối trước khi biết. Đóng vượt đệm max(0,3% mốc, 0,25 ATR14) ghi nhận phá. “Gần” dùng max(1% mốc, 0,5 ATR14). Khi thiếu ATR dùng phần trăm. Cặp neo quá 40 nến kể từ xác nhận được bỏ khỏi lần đọc hiện tại.</p><p>Ước lượng thanh khoản chia biên giá thành 16 khoảng. Khối lượng phân bổ đều theo biên thấp–cao của mỗi nến. POC là khoảng có khối lượng ước lượng cao nhất. Nến tăng/giảm phân nhóm theo close so với open, phản ánh OHLCV tổng hợp của riêng khung đang xem.</p></details>
 </details>{(layers.ob||layers.fvg)&&<details className="chart-foot"><summary>Vùng SMC còn hiệu lực · {frame} · {shownZones.length} vùng</summary><p>Xanh là vùng tăng, đỏ là vùng giảm. Viền liền là OB, viền đứt là FVG. Mỗi vùng bắt đầu từ phiên xác nhận. Bảng gồm cả vùng ngoài thang giá đang xem.</p>{shownZones.length>0&&<div className="table-scroll"><table><thead><tr>{['Vùng','Biên giá','Nến gốc','Phiên xác nhận','Trạng thái'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{shownZones.map(z=><tr key={z.kind+z.side+z.origin}><td>{z.kind} {z.side}</td><td>{price(z.low)}–{price(z.high)}</td><td>{sessionDate(z.origin)}</td><td>{sessionDate(z.known)}</td><td>{z.touched?'Đã chạm':'Chưa test'}</td></tr>)}</tbody></table></div>}</details>}<details className="chart-foot">
  <summary>Ghi chú các lớp biểu đồ</summary>
  <p>MA/BB trên đầu biểu đồ đi theo nến đang chọn. MA9 xanh · MA20 cam · MA50 tím · MA200 vàng. DG ngang và Fibonacci phản ánh phiên mới nhất.</p>
  <p>Chấm nhỏ là nến test đường. Chấm lớn là pivot đã có ba nến xác nhận bên phải. Rê chuột vào chấm để xem mức test.</p>
  <p>Wyckoff là giả thuyết từ OHLCV. Biên swing màu xám hỗ trợ quan sát. Các sự kiện hiển thị trong tối đa 250 nến gần nhất, dấu hỏi đánh dấu ứng viên. {layers.wyckoff&&wyckoff.reason}</p>
  <p>Nến D trước 16h giờ Việt Nam và nến W/M cuối có thể đang hình thành. Phần đọc cấu trúc dùng nến đã chốt.</p>
 </details></section>;
}
