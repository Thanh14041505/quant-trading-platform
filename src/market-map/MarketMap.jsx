import {FlowTurns} from './FlowTurns.jsx';
import {MarketCarpet} from './MarketCarpet';
import {GROUPS,RECIPES,PRESET_VERSION} from './presets.mjs';
import {SectorRow} from './SectorList';
import {RESEARCH_FILTERS,matchesResearchFilter,readResearchMember,researchBreadth} from './research-filters.mjs';
import {demoIndustryMembership,demoMapSymbols} from './demo-industry.mjs';
import {PresetRead} from './PresetRead';
import {createMapPipeline} from './map-pipeline.mjs';
import {useEffect,useMemo,useRef,useState,useId} from 'react';
import {SectorWaveBoard,SymbolSectorWave,SECTOR_WAVE_PHASES} from '../recommend/SectorWaveRead';
import {tradingIndustryMembership} from '../workspace/sector-context';
import {marketCapLabel,marketCapLanes,waveForMembers} from './cap-lanes';
import {Spark} from '../Spark';
import './map.css';
import {supplyDirection} from './direction.mjs';
import {INITIAL_VIEW,zoomView,panView} from './viewport.mjs';
import {alignTrail,TrailLayer} from './TrailLayer.jsx';

const num=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('vi-VN',{maximumFractionDigits:d}):'N/A';
const pct=v=>Number.isFinite(v)?(v>0?'+':'')+num(v)+'%':'N/A';
const colors={LEADING:'#4dd6a6',IMPROVING:'#74bfff',WEAKENING:'#e3bd73',LAGGING:'#ee8494',TRANSITION:'#a4adc3'};
const labels={LEADING:'Dẫn dắt',IMPROVING:'Đang cải thiện',WEAKENING:'Đang suy yếu',LAGGING:'Yếu tương đối'};
const flowLabels={LEADING:'RS mạnh · CMF dương',IMPROVING:'RS mạnh · CMF âm',WEAKENING:'RS yếu · CMF dương',LAGGING:'RS yếu · CMF âm'};
const supplyLabels={LEADING:'Leading · giá/cầu thuận',IMPROVING:'Kéo / test cung? · giá mạnh, cầu yếu',WEAKENING:'Gom? · cầu dương, giá còn dưới MA20',LAGGING:'Áp lực xả · giá/cầu yếu',TRANSITION:'Sát trục · chưa rõ'};
const namesFor=view=>view==='rotation'?labels:view==='supply'?supplyLabels:flowLabels;
const coords=(p,view)=>view==='rotation'?{x:p.rs,y:p.momentum}:view==='supply'?{x:p.demand,y:p.stretch}:{x:p.flow,y:p.rs};
function sectorDelta(p,kind){
 const b=p.presetBreadth;
 if(!b?.comparable) return -Infinity;
 return (kind==='leader'?b.incoming-b.outgoing:b.newExit-b.leftExit)/b.comparable;
}
function stateOf(p,view){return view==='rotation'?p.rotationState:view==='supply'?p.supplyState:p.flowState;}
function mapPrefs(){try{const p=JSON.parse(localStorage.getItem('tplus.map.preferences')||'{}');return {tab:['turns','sectors','stocks','wave','carpet','correlation'].includes(p.tab)?p.tab:'sectors',view:['flow','rotation','supply'].includes(p.view)?p.view:'flow',horizon:[20,60,120].includes(p.horizon)?p.horizon:20,level:['1','2','3','4'].includes(p.level)?p.level:'3',researchFilter:Object.hasOwn(RESEARCH_FILTERS,p.researchFilter)?p.researchFilter:'all',sector:typeof p.sector==='string'?p.sector:'all'};}catch{return {tab:'sectors',view:'flow',horizon:20,level:'3',researchFilter:'all',sector:'all'};}}
function Metric({name,value,note}){return <div className="mm-metric"><span>{name}</span><strong>{value}</strong><small>{note}</small></div>;}
function Empty({children}){return <div className="mm-empty">{children}</div>;}
function sectorWaveLabel(group,sectorContext,asOf){
 const wave=waveForMembers(group.id,group.members,asOf,sectorContext);
 return wave?{label:SECTOR_WAVE_PHASES[wave.phase],reason:wave.reason,phase:wave.phase}:undefined;
}
export function DirectionBadge({point}){const d=point.supplyDirection||supplyDirection(point);return <span className="mm-direction" style={{color:d.color}} title={d.available?`${d.first} → ${d.last} · Δcầu ${num(d.dx,3)} · Δgiá/MA20 ${num(d.dy,3)} TR14`:d.label}><b>{d.glyph}</b> {d.label}{d.available&&<small>5 phiên · Δcầu {num(d.dx,3)} · Δgiá {num(d.dy,2)} TR14</small>}</span>;}
function Scatter({points,view,labelsOn,trail,trailSessions,onSelect,selected,horizon}){
 const [viewport,setViewport]=useState(INITIAL_VIEW),svgRef=useRef(null),drag=useRef(null),clipId=useId().replace(/:/g,''),[hover,setHover]=useState(null);
 const w=1000,h=540,l=76,r=35,t=55,b=55;
 const valid=useMemo(()=>points.filter(point=>{
  const {x,y}=coords(point,view);
  return Number.isFinite(x)&&Number.isFinite(y);
 }),[points,view]);
 const hasPoints=valid.length>0;
 const localPoint=e=>{const svg=svgRef.current,m=svg?.getScreenCTM();if(!m)return null;return new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());};
 useEffect(()=>{const svg=svgRef.current;if(!svg)return;const wheel=e=>{const p=localPoint(e);if(!p||p.x<76||p.x>965||p.y<55||p.y>485)return;e.preventDefault();const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?540:1);setViewport(v=>zoomView(v,Math.exp(-Math.max(-300,Math.min(300,delta))*.002),p.x-76,p.y-55));};svg.addEventListener('wheel',wheel,{passive:false});return()=>svg.removeEventListener('wheel',wheel);},[hasPoints]);
 const pointerDown=e=>{if(e.button!==0||e.target.closest('[data-point]'))return;const p=localPoint(e);if(!p||p.x<76||p.x>965||p.y<55||p.y>485)return;drag.current={id:e.pointerId,x:p.x,y:p.y};svgRef.current.setPointerCapture(e.pointerId);e.preventDefault();};
 const pointerMove=e=>{const d=drag.current,p=localPoint(e);if(!d||!p)return;setViewport(v=>panView(v,p.x-d.x,p.y-d.y));drag.current={...d,x:p.x,y:p.y};};
 const pointerEnd=e=>{if(drag.current?.id!==e.pointerId)return;drag.current=null;if(svgRef.current.hasPointerCapture(e.pointerId))svgRef.current.releasePointerCapture(e.pointerId);};
 const trails=useMemo(()=>trail?valid.map(point=>({
  id:point.id,color:colors[stateOf(point,view)]||'#8ea3b9',
  samples:alignTrail(point.trail,trailSessions,history=>coords(history,view)),
 })).filter(track=>track.samples.slice(0,-1).some(Boolean)):[],[trail,trailSessions,valid,view]);
 const {xmin,xmax,ymin,ymax,x,y,maxValue}=useMemo(()=>{
  const history=trails.flatMap(track=>track.samples.filter(Boolean));
  const xs=[...valid.map(point=>coords(point,view).x),...history.map(point=>point.x)];
  const ys=[...valid.map(point=>coords(point,view).y),...history.map(point=>point.y)];
  const xe=Math.max(.15,...xs.map(Math.abs))*1.15,ye=Math.max(1,...ys.map(Math.abs))*1.15;
  const bxmin=view==='supply'?-xe:Math.min(view==='rotation'?-1:-.05,...xs)*1.15;
  const bxmax=view==='supply'?xe:Math.max(view==='rotation'?1:.05,...xs)*1.15;
  const bymin=view==='supply'?-ye:Math.min(-1,...ys)*1.15;
  const bymax=view==='supply'?ye:Math.max(1,...ys)*1.15;
  const width=w-l-r,height=h-t-b;
  const xmin=bxmin-viewport.tx/width/viewport.k*(bxmax-bxmin),xmax=xmin+(bxmax-bxmin)/viewport.k;
  const ymax=bymax+viewport.ty/height/viewport.k*(bymax-bymin),ymin=ymax-(bymax-bymin)/viewport.k;
  return {xmin,xmax,ymin,ymax,x:value=>l+(value-xmin)/(xmax-xmin)*width,
   y:value=>t+(ymax-value)/(ymax-ymin)*height,maxValue:Math.max(1,...valid.map(point=>point.avgValue||0))};
 },[valid,trails,view,viewport]);
 const top=useMemo(()=>new Set(points.slice(0,15).map(point=>point.id)),[points]);
 if(!hasPoints)return <Empty>Chưa đủ mẫu để vẽ. Quét OHLCV ở T+ Scanner; ma trận ngành cần đủ số mã và độ phủ. Mã thiếu CMF không có điểm ở chế độ dòng tiền.</Empty>;
 const names=namesFor(view),current=valid.find(p=>p.id===(hover||selected)),xName=view==='rotation'?`RS${horizon} so với VNINDEX (%)`:view==='supply'?'Cầu tổng hợp20 = 0.6×CMF + 0.4×cân bằng volume':'CMF20 · áp lực giá–volume',yName=view==='rotation'?'Thay đổi RS trong 5 phiên (điểm %)':view==='supply'?'(Close − MA20) / TR bình quân14':`RS${horizon} so với VNINDEX (%)`;
 const order=[...valid].sort((a,b)=>(b.avgValue||0)-(a.avgValue||0));
 return <div className="mm-chart"><div className="mm-control-row"><button className="button subtle" onClick={()=>setViewport(INITIAL_VIEW)}>Về toàn cảnh</button><span>Lăn chuột để zoom · kéo chuột trái trên vùng trống để pan · {num(viewport.k,1)}×</span></div><svg ref={svgRef} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={()=>{drag.current=null;}} viewBox={`0 0 ${w} ${h}`} role="group" aria-label={view==='rotation'?'Ma trận sức mạnh tương đối và đà cải thiện':view==='supply'?'Ma trận giả thuyết cầu cung và vị trí giá':'Ma trận CMF và sức mạnh tương đối'}>
  <defs><clipPath id={clipId}><rect x={l} y={t} width={w-l-r} height={h-t-b}/></clipPath></defs><g clipPath={`url(#${clipId})`}><rect x={l} y={t} width={w-l-r} height={h-t-b} fill="#0a1520"/>
  <rect x={Math.max(l,Math.min(w-r,x(0)))} y={t} width={w-r-Math.max(l,Math.min(w-r,x(0)))} height={Math.max(t,Math.min(h-b,y(0)))-t} fill="#4dd6a609"/><rect x={l} y={t} width={Math.max(l,Math.min(w-r,x(0)))-l} height={Math.max(t,Math.min(h-b,y(0)))-t} fill="#74bfff08"/><rect x={Math.max(l,Math.min(w-r,x(0)))} y={Math.max(t,Math.min(h-b,y(0)))} width={w-r-Math.max(l,Math.min(w-r,x(0)))} height={h-b-Math.max(t,Math.min(h-b,y(0)))} fill="#e3bd7308"/><rect x={l} y={Math.max(t,Math.min(h-b,y(0)))} width={Math.max(l,Math.min(w-r,x(0)))-l} height={h-b-Math.max(t,Math.min(h-b,y(0)))} fill="#ee849408"/>
  </g>{[0,.25,.5,.75,1].map(k=>{const xv=xmin+(xmax-xmin)*k,yv=ymin+(ymax-ymin)*k;return <g key={k}><line x1={x(xv)} x2={x(xv)} y1={t} y2={h-b} stroke="#223247"/><line x1={l} x2={w-r} y1={y(yv)} y2={y(yv)} stroke="#223247"/><text x={x(xv)} y={h-b+20} textAnchor="middle">{num(xv)}</text><text x={l-9} y={y(yv)+4} textAnchor="end">{num(yv)}</text></g>;})}
  <g clipPath={`url(#${clipId})`}><line x1={x(0)} x2={x(0)} y1={t} y2={h-b} stroke="#6f9bac" strokeDasharray="5 4"/><line x1={l} x2={w-r} y1={y(0)} y2={y(0)} stroke="#6f9bac" strokeDasharray="5 4"/>
  </g><text x={l+12} y={t+20}>{names.IMPROVING}</text><text x={w-r-12} y={t+20} textAnchor="end">{names.LEADING}</text><text x={l+12} y={h-b-12}>{names.LAGGING}</text><text x={w-r-12} y={h-b-12} textAnchor="end">{names.WEAKENING}</text>
  <text x={l} y={24}>{yName}</text><text x={w/2} y={h-9} textAnchor="middle">{xName}</text>
  <TrailLayer trails={trails} x={x} y={y} highlight={hover||selected} clipId={clipId} enabled={trail}/>
  <g clipPath={`url(#${clipId})`}>{order.map(p=>{const px=coords(p,view).x,py=coords(p,view).y,color=colors[stateOf(p,view)]||'#8ea3b9',radius=4+13*Math.sqrt((p.avgValue||0)/maxValue),show=labelsOn==='all'||p.id===(hover||selected)||labelsOn==='top'&&top.has(p.id),d=p.supplyDirection||supplyDirection(p),directionOn=view==='supply'&&p.supplyState==='TRANSITION';return <g data-point="true" key={p.id} tabIndex={0} role="button" aria-label={'Xem '+p.name} aria-pressed={p.id===selected} onMouseEnter={()=>setHover(p.id)} onMouseLeave={()=>setHover(null)} onFocus={()=>setHover(p.id)} onBlur={()=>setHover(null)} onClick={()=>onSelect(p)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(p);}}}>
   {directionOn&&d.available&&d.kind!=='FLAT'&&(()=>{const prev=p.trail.at(-6),vx=x(px)-x(prev.demand),vy=y(py)-y(prev.stretch),length=Math.hypot(vx,vy);if(!length)return null;const ux=vx/length,uy=vy/length,sx=x(px)+ux*(radius+4),sy=y(py)+uy*(radius+4),ex=sx+ux*24,ey=sy+uy*24;return <g className="mm-direction-arrow" pointerEvents="none" aria-label={d.label}><line x1={sx} y1={sy} x2={ex} y2={ey} stroke={d.color} strokeWidth="2.5"/><path d={`M ${ex-ux*7-uy*4} ${ey-uy*7+ux*4} L ${ex} ${ey} L ${ex-ux*7+uy*4} ${ey-uy*7-ux*4}`} fill="none" stroke={d.color} strokeWidth="2.5"/></g>;})()}
   {directionOn&&(d.kind==='FLAT'||!d.available)&&<text pointerEvents="none" x={x(px)-radius-7} y={y(py)-radius-3} textAnchor="end" style={{fill:d.color,fontSize:17,fontWeight:700}}>{d.glyph}</text>}
   <circle cx={x(px)} cy={y(py)} r={radius} fill={color} fillOpacity={p.id===selected ? .9 : .55} stroke={p.accumulation?'#d6bdff':color} strokeWidth={p.accumulation?3:1.2}><title>{p.name}{directionOn?` · ${d.glyph} ${d.label}${d.available?` · ${d.first} → ${d.last} · Δcầu ${num(d.dx,3)} · Δgiá ${num(d.dy)} TR14`:''}`:''} · RS {pct(p.rs)} · ΔRS5 {num(p.momentum)} · CMF20 {num(p.flow)} · GTGD20 {num(p.avgValue/1e9)} tỷ</title></circle>{show&&<text className="mm-point-label" x={x(px)+radius+4} y={y(py)+4}>{p.name}</text>}
  </g>;})}</g>
 </svg><div className="mm-chart-footer">{current?<><b>{current.name}</b><span>RS {pct(current.rs)}</span><span>ΔRS5 {num(current.momentum)} điểm %</span><span>CMF20 {num(current.flow)}</span><span>GTGD20 {num(current.avgValue/1e9)} tỷ/ngày</span>{view==='supply'&&<><span>Cầu {num(current.demand)}</span><span>Giá/MA20 {num(current.stretch)} TR14</span><DirectionBadge point={current}/></>}</>:<span>Di chuột hoặc dùng Tab để xem. Bấm chọn ngành hoặc mã.</span>}</div>{trail&&<p>Đuôi 5 phiên · {trails.length}/{valid.length} điểm có lịch sử. Chấm mờ hơn là phiên cũ. Thiếu tọa độ một phiên thì đường ngắt.</p>}<p>Kích thước bong bóng tăng theo GTGD trung bình20; viền tím là ứng viên nền kỹ thuật hoặc ngành có mã nền. Dấu ở bốn vùng là số đo quan sát, không phải khuyến nghị mua.</p></div>;
}
function Corr({data,onSelect}){
 if(!data?.labels?.length||data.labels.length<2)return <Empty>{data?.reason||'Chưa có mẫu tương quan.'}</Empty>;
 return <><p>Pearson trên <b>{data.n} lợi suất ngày</b> cùng phiên, {data.first} → {data.last}. Không tính tương quan trên mức giá. Gần +1: thường cùng chiều; gần −1: thường ngược chiều; không xác nhận gom/xả.</p><div className="table-scroll mm-correlation"><table><thead><tr><th>r</th>{data.labels.map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{data.labels.map((s,i)=><tr key={s}><th><button onClick={()=>s!=='VNINDEX'&&onSelect(s)}>{s}</button></th>{data.cells[i].map((r,j)=><td key={j} style={{background:r==null?'#152230':r>=0?`rgba(77,214,166,${Math.abs(r)*.5})`:`rgba(238,132,148,${Math.abs(r)*.5})`}} title={`${s} / ${data.labels[j]} · n=${data.n}`}>{num(r)}</td>)}</tr>)}</tbody></table></div><p>Đang xem tối đa24 mã theo GTGD20 trong bộ lọc. Danh sách mã nhập tay được giao với ngành đang chọn. {data.truncated?'Đã giới hạn hiển thị; nhập danh sách mã để chọn mẫu riêng. ':''}{data.omitted||0} mã thiếu phiên chung bị loại; chuỗi lợi suất có phương sai0 cho r=N/A. Beta so VNINDEX là hiệp phương sai / phương sai chỉ số.</p></>;
}
export function Groups({data,onSelect,onInspect}){
 if(!data)return null;
 return <section className="mm-groups"><h3>Nhóm đồng hành · mọi cặp r ≥ {num(data.threshold)}</h3><p>Tìm trên {data.eligible} mã đủ {data.n} lợi suất cùng phiên ({data.first} → {data.last}) trong ngành/list đang chọn; {data.omitted} mã thiếu phiên bị loại. {data.pairCount} cặp đạt ngưỡng. Không bị giới hạn bởi top24 của bảng trên.</p><p>r ≥0,55: đạt ngưỡng · ≥0,65: ưu tiên · ≥0,70: mạnh theo mức lọc của bạn. Ghép tham lam complete-link, không vét cạn mọi nhóm; nhóm có thể chồng mã. Xếp theo số thành viên rồi r thấp nhất, r trung bình. Tương quan cao không xác nhận gom hàng hay điểm mua; các mã có thể cùng giảm.</p>{!data.groups.length?<Empty>Không có cặp đạt ngưỡng trong cửa sổ này. Thử cửa sổ khác hoặc mở rộng ngành/list.</Empty>:<div className="table-scroll"><table><thead><tr><th>Nhóm (tối đa30)</th><th>r thấp nhất</th><th>r trung bình</th><th>Số cặp</th><th>Đối chiếu</th></tr></thead><tbody>{data.groups.map(g=><tr key={g.symbols.join(',')}><td>{g.symbols.map(s=><button className="ticker" key={s} onClick={()=>onSelect(s)}>{s} </button>)}</td><td>{num(g.min)}</td><td>{num(g.mean)}</td><td>{g.pairs}</td><td><button className="button subtle" disabled={g.symbols.length>30} onClick={()=>onInspect(g.symbols)}>{g.symbols.length>30?'Nhóm >30 mã · xem audit':'Xem ma trận nhóm'}</button></td></tr>)}</tbody></table></div>}<details><summary>Các cặp mạnh nhất · top100/{data.pairCount}</summary><div className="table-scroll"><table><thead><tr><th>Cặp</th><th>r Pearson</th><th>Đối chiếu</th></tr></thead><tbody>{data.pairs.map(p=><tr key={p.symbols.join(',')}><td>{p.symbols.join(' – ')}</td><td>{num(p.r)}</td><td><button className="button subtle" onClick={()=>onInspect(p.symbols)}>Xem cặp</button></td></tr>)}</tbody></table></div></details></section>;
}
const emptyResult={map:{stocks:[],sectors:[],errors:[],scope:0,trailSessions:[]},corr:null};
const emptyCatalog=[];
const pageSize=40;

export default function MarketMap({feeds,symbols,participantRows,sectorContext,mode,onOpenStock,active=true,scanWorking=false,onPendingChange}){
 const [prefs]=useState(mapPrefs);
 const [tab,setTab]=useState(prefs.tab),[view,setView]=useState(prefs.view),[horizon,setHorizon]=useState(prefs.horizon),[level,setLevel]=useState(prefs.level),[sector,setSector]=useState(prefs.sector),[state,setState]=useState('all'),[onlyBase,setOnlyBase]=useState(false),[minMembers,setMinMembers]=useState(3),[labelMode,setLabelMode]=useState('top'),[trail,setTrail]=useState(true),[selected,setSelected]=useState(null),[query,setQuery]=useState(''),[corrList,setCorrList]=useState(''),[corrWindow,setCorrWindow]=useState(60),[corrThreshold,setCorrThreshold]=useState(.55),[page,setPage]=useState(0),[mapError,setMapError]=useState(''),[computing,setComputing]=useState(false),[latest,setLatest]=useState(null);
 const [capFilter,setCapFilter]=useState('all');
 const [drilldown,setDrilldown]=useState(null),[updateMessage,setUpdateMessage]=useState('');
 const memberButton=useRef(null),wasInactive=useRef(false);
 const [sectorOrder,setSectorOrder]=useState('rs');
 const [preset,setPreset]=useState("all"),[changesOnly,setChangesOnly]=useState(false);
 const [researchFilter,setResearchFilter]=useState(prefs.researchFilter);
 const selectedResearch=RESEARCH_FILTERS[researchFilter];
 const pipeline=useRef(null);
 const catalog=sectorContext?.catalog??emptyCatalog, loading=sectorContext?.loadingIndustries??false;
 const error=sectorContext?.industryError||mapError;
 const syncIndustries=sectorContext?.syncIndustries;
 useEffect(()=>{try{localStorage.setItem('tplus.map.preferences',JSON.stringify({tab,view,horizon,level,sector,researchFilter}));}catch{}},[tab,view,horizon,level,sector,researchFilter]);
 const membership=useMemo(()=>{
  const live=tradingIndustryMembership(catalog,level);
  return mode==='demo'?{...live,map:{...live.map,...demoIndustryMembership(level)}}:live;
 },[catalog,level,mode]);
 const mapSymbols=useMemo(()=>mode==='demo'?demoMapSymbols(symbols):symbols,[mode,symbols]);
 const chosen=useMemo(()=>[...new Set(corrList.toUpperCase().split(/[\s,;]+/).filter(Boolean))],[corrList]);
 const corrInvalid=chosen.length>30||chosen.some(s=>!/^[A-Z][A-Z0-9]{1,7}$/.test(s));
 useEffect(()=>{
  const worker=new Worker(new URL('./map.worker.js',import.meta.url),{type:'module'});
  const mapPipeline=createMapPipeline(job=>worker.postMessage(job),(status,input)=>{
   setComputing(status.computing);
   if(status.result)setLatest({result:status.result,input});
   if('error' in status)setMapError(status.error);
  });
  pipeline.current=mapPipeline;
  worker.onmessage=event=>mapPipeline.receive(event.data);
  worker.onerror=()=>mapPipeline.fail('Worker Market Map lỗi. Kết quả đã tính vẫn còn. Tải lại trang để thử lại.');
  return()=>{mapPipeline.dispose();worker.terminate();pipeline.current=null;};
 },[]);
 useEffect(()=>{
  pipeline.current?.update({feeds,symbols:mapSymbols,membership:membership.map,options:{horizon,minMembers,allowDemo:mode==='demo'},correlation:{sector,window:corrWindow,selected:corrInvalid?[]:chosen,threshold:corrThreshold}});
 },[feeds,mapSymbols,membership,horizon,minMembers,mode,sector,corrWindow,chosen,corrInvalid,corrThreshold]);
 useEffect(()=>{
  if(!active)wasInactive.current=true;
  else if(wasInactive.current){wasInactive.current=false;memberButton.current?.focus({preventScroll:true});}
 },[active]);
 useEffect(()=>{setPage(0);},[sector,capFilter,state,onlyBase,query,tab,view,preset,changesOnly,horizon,level,minMembers,sectorOrder,researchFilter]);
 const snapshot=drilldown?.snapshot??latest;
 const result=snapshot?.result??emptyResult,map=result.map;
 const availableSnapshot=Boolean(drilldown||snapshot?.input.membership===membership.map&&map.horizon===horizon&&map.minMembers===minMembers);
 useEffect(()=>{
  if(availableSnapshot&&!drilldown&&map.asOf&&(catalog.length||mode==='demo')&&sector!=='all'&&!map.sectors.some(row=>row.id===sector)){
   setSector('all');setCapFilter('all');setSelected(null);
  }
 },[availableSnapshot,drilldown,catalog,mode,sector,map.asOf,map.sectors]);
 const stocksBySymbol=useMemo(()=>new Map(map.stocks.map(stock=>[stock.symbol,stock])),[map.stocks]);
 const matchesFilter=p=>(state==='all'||stateOf(p,view)===state)&&(!onlyBase||Boolean(p.accumulation))&&(!query||p.name.toUpperCase().includes(query.toUpperCase()));
 const matchesSector=p=>matchesFilter(p)&&(!selectedResearch||p.researchBreadth[researchFilter].matched>0);
 const sectorPoints=data=>{
  const ready=data.sectors.filter(p=>p.ready&&matchesSector(p));
  return sectorOrder==='rs'?ready:ready.sort((a,b)=>sectorDelta(b,sectorOrder)-sectorDelta(a,sectorOrder)||b.rs-a.rs);
 };
 const sectorRows=data=>[...sectorPoints(data),...data.sectors.filter(p=>!p.ready&&matchesSector(p))];
 const focusSector=map.sectors.find(s=>s.id===sector);
 const capLanes=marketCapLanes(focusSector?.members??[],symbol=>symbol,map.asOf,sectorContext?.capBySymbol);
 const selectedCap=tab==='stocks'?capLanes.find(lane=>lane.tier===capFilter):undefined;
 const sectorStocks=sector==='all'?map.stocks:map.stocks.filter(s=>s.industry?.id===sector);
 const scopedStocks=selectedCap?sectorStocks.filter(stock=>sectorContext.capBySymbol[stock.symbol]?.tier===selectedCap.tier):sectorStocks;
 const basePoints=tab==='sectors'?[]:scopedStocks.filter(matchesFilter);
 const points=tab==='sectors'?sectorPoints(map):basePoints.filter(p=>(preset==='all'||p.preset.current.group===preset)&&(!changesOnly||p.preset.changed)&&(!selectedResearch||matchesResearchFilter(p,researchFilter)));
 const focus=tab==='stocks'?points.find(s=>s.id===selected):undefined;
 const statsRows=tab==='sectors'?map.stocks:scopedStocks;
 const researchScope=tab==='sectors'?null:focusSector;
 const researchCounts=(selectedCap?researchBreadth(scopedStocks):researchScope?.researchBreadth??map.researchBreadth)?.[researchFilter];
 const researchUniverse=selectedCap?.stocks.length??researchScope?.members.length??map.scope;
 const focusResearch=focus&&selectedResearch?readResearchMember(focus,researchFilter,map.horizon):null;
 const above=statsRows.filter(s=>s.above20!=null),baseCount=statsRows.filter(s=>s.accumulation).length;
 const list=tab==='sectors'?sectorRows(map):points;
 const visiblePage=Math.min(page,Math.max(0,Math.ceil(list.length/pageSize)-1));

 const freshResult=drilldown&&latest&&latest!==snapshot?latest.result:null;
 const pendingComputing=Boolean(drilldown&&(scanWorking||computing));
 const hasPending=Boolean(freshResult||pendingComputing);
 const pendingAsOf=freshResult?.map.asOf??undefined;
 const visited=drilldown?.visited;
 const researchOrigin=RESEARCH_FILTERS[drilldown?.group];
 const settled=Boolean(visited&&freshResult&&!pendingComputing);
 const refreshed=settled?freshResult.map.stocks.find(stock=>stock.symbol===visited):undefined;
 const newGroup=settled&&!researchOrigin?(refreshed?.preset.current.group??'UNKNOWN'):undefined;
 const moved=Boolean(newGroup&&newGroup!==drilldown?.group);
 const researchValue=refreshed?.research?.current.evidence[drilldown?.group];
 const researchChange=settled&&researchOrigin&&researchValue!==true?
  (researchValue===false?`${visited} đã rời bộ lọc ${researchOrigin.name}.`:`${visited} thiếu đầu vào ${researchOrigin.name} ở lượt mới.`):'';
 useEffect(()=>{
  onPendingChange?.(hasPending?{asOf:pendingAsOf,computing:pendingComputing,...(moved?{moved:{symbol:visited,groupName:GROUPS[newGroup]}}:{})}:null);
 },[onPendingChange,hasPending,pendingAsOf,pendingComputing,moved,visited,newGroup]);
 const pending=hasPending?{asOf:pendingAsOf,computing:pendingComputing,moved:moved?{symbol:visited,groupName:GROUPS[newGroup]}:undefined,researchChange}:null;

 const closeGroup=()=>{setDrilldown(null);setUpdateMessage('');};
 const chooseLevel=next=>{closeGroup();setLevel(next);setSector('all');setCapFilter('all');setSelected(null);};
 const selectSector=(p,symbol=null)=>{
  closeGroup();setSector(p.id);setCapFilter('all');setTab('stocks');setPreset('all');setChangesOnly(false);setState('all');setOnlyBase(false);setQuery('');setSelected(symbol);
 };
 const selectPoint=p=>tab==='sectors'?selectSector(p):setSelected(p.id);
 const openGroup=(sectorId,group)=>{
  if(drilldown?.sectorId===sectorId&&drilldown.group===group){closeGroup();return;}
  setUpdateMessage('');setDrilldown({snapshot,sectorId,group,visited:null});
 };
 const applyNewResult=()=>{
  if(!freshResult||pendingComputing)return;
  if(tab==='stocks'){
   setUpdateMessage(researchChange);
   setDrilldown({...drilldown,snapshot:latest});
   return;
  }
  const nextRows=sectorRows(freshResult.map);
  const nextIndex=nextRows.findIndex(row=>row.id===drilldown.sectorId);
  if(nextIndex<0){
   closeGroup();setUpdateMessage(researchChange||'Đã chuyển sang lượt mới. Ngành đang xem đã ra khỏi bộ lọc hoặc phạm vi quét.');
   return;
  }
  setPage(Math.floor(nextIndex/pageSize));
  setUpdateMessage(moved?`${visited} ở lượt mới thuộc nhóm ${GROUPS[newGroup]}.`:researchChange);
  setDrilldown({...drilldown,snapshot:latest});
 };
 const openMember=(symbol,evidence,stock,origin=drilldown)=>{
  const industry=map.sectors.find(row=>row.id===origin.sectorId)??stock?.industry;
  const filter=RESEARCH_FILTERS[origin.group];
  const feedFor=(code)=>{
   const feed=snapshot.input.feeds[code];
   return map.mode==='live'&&/DEMO/i.test(feed?.source??'')?undefined:feed;
  };
  const feed=feedFor(symbol);
  setDrilldown({...origin,visited:symbol});
  onOpenStock(symbol,{
   sectorId:industry?.id??'unclassified',sectorName:industry?.name??'Chưa phân ngành',group:origin.group,groupName:filter?.name??GROUPS[origin.group],
   horizon:map.horizon,view,asOf:map.asOf??undefined,previousAsOf:evidence.previousAsOf??undefined,
   reason:evidence.reason,change:evidence.change,missing:evidence.missing,mode:map.mode,
   price:stock?.price,source:stock?.source??feed?.source,provisional:stock?.provisional,
   fetchedAt:feed?.fetchedAt,feedSession:feed?.sessionDate,feed,benchmark:feedFor('VNINDEX')
  });
 };
 const openStock=stock=>{
  if(!selectedResearch){onOpenStock(stock.symbol);return;}
  if(!availableSnapshot)return;
  const origin={snapshot,sectorId:stock.industry?.id,group:researchFilter};
  openMember(stock.symbol,readResearchMember(stock,researchFilter,map.horizon),stock,origin);
 };
 const download=()=>{
  const body=JSON.stringify({version:'1.59.0',presetVersion:PRESET_VERSION,preset,researchFilter,changesOnly,capturedAt:new Date().toISOString(),mode:map.mode,scope:snapshot?.input.symbols??mapSymbols,membershipLevel:level,membershipSource:map.mode==='demo'?'Phân ngành mẫu DEMO':'VNDirect và phân nhóm BĐS theo hồ sơ doanh nghiệp',horizon:map.horizon,minMembers:map.minMembers,map,corr:result.corr,groups:result.groups},null,2);
  const url=URL.createObjectURL(new Blob([body],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='tplus-market-map.json';a.click();URL.revokeObjectURL(url);
 };
 return <div className="market-map"><div className="mm-intro">
  {(tab==='stocks'||tab==='sectors')&&<div className="mm-jumps">
    <button className="button subtle" onClick={()=>document.getElementById('map-chart')?.scrollIntoView()}>Đến biểu đồ ↓</button>
    <button className="button subtle" onClick={()=>document.getElementById('map-results')?.scrollIntoView()}>Bảng kết quả ↓</button>
  </div>}<span className="eyebrow">T+ · MARKET RELATIONSHIPS</span><h2>Nhìn ngành. Tìm mã dẫn dắt.</h2><p>Dùng giá và giao dịch của <b>danh sách đang quét</b>. Phân ngành VNDirect kết hợp hồ sơ doanh nghiệp BĐS.</p></div>
 <div className="mm-tabs" role="tablist" aria-label="Market Map">{[['turns','Dòng tiền đổi chiều'],['sectors','Ma trận ngành'],['stocks','Ma trận cổ phiếu'],['wave','Sóng ngành'],['carpet','MarketCarpets'],['correlation','Tương quan lợi suất']].map(([id,name])=><button key={id} role="tab" aria-selected={tab===id} className={tab===id?'active':''} onClick={()=>{if(id!==tab)closeGroup();setTab(id);}}>{name}</button>)}</div>
 {tab==='turns'?<FlowTurns feeds={feeds} symbols={mapSymbols} participantRows={participantRows} membership={membership.map} mode={mode} active={active} busy={scanWorking} onOpen={onOpenStock} syncIndustries={syncIndustries} loading={loading}/>:tab==='wave'?<SectorWaveBoard context={sectorContext} onOpen={onOpenStock}/>:tab==='carpet'?<MarketCarpet
 feeds={feeds} symbols={symbols} membership={membership.map} mode={mode} level={level} setLevel={chooseLevel}
 syncIndustries={syncIndustries} loading={loading} error={error} scanning={scanWorking} onOpen={onOpenStock} sectorContext={sectorContext}/>:<>
 <section className="panel mm-controls"><div className="mm-control-row"><label>Cấp phân ngành<select value={level} onChange={e=>chooseLevel(e.target.value)}>{['1','2','3','4'].map(l=><option key={l} value={l}>Cấp {l}</option>)}</select></label><button className="button ghost" disabled={loading} onClick={syncIndustries}>{loading?'Đang tải…':'Đồng bộ phân ngành'}</button><label>Lọc cổ phiếu / tương quan<select disabled={tab==='sectors'} value={tab==='sectors'?'all':sector} onChange={e=>{setSector(e.target.value);setCapFilter('all');setSelected(null);}}><option value="all">Toàn bộ danh sách</option>{map.sectors.map(s=><option key={s.id} value={s.id}>{s.name} ({s.n}/{s.members.length})</option>)}</select></label><label>RS so VNINDEX<select value={horizon} onChange={e=>{closeGroup();setHorizon(Number(e.target.value));}}>{[20,60,120].map(n=><option key={n} value={n}>{n} phiên</option>)}</select></label><label>Mẫu tối thiểu / ngành<select value={minMembers} onChange={e=>{closeGroup();setMinMembers(Number(e.target.value));}}>{[2,3,5,10].map(n=><option key={n}>{n}</option>)}</select></label><button className="button subtle" disabled={!map.stocks.length} onClick={download}>Xuất audit JSON</button></div><div className="mm-status" role="status">{computing&&!drilldown?'Đang tính trong worker…':`Phiên ${map.asOf||'N/A'} · ${map.stocks.length}/${map.scope} mã đủ cửa sổ · ${map.unclassified||0} mã chưa phân ngành${map.mode==='demo'?' · DEMO':''}`}{membership.ambiguous.length>0&&` · ${membership.ambiguous.length} mã trùng ngành bị loại khỏi nhóm`}</div>{error&&<div className="warning negative" role="alert">{error}</div>}{!computing&&map.asOf&&map.blockedReason&&<p className="warning" role="status">{map.blockedReason}</p>}{map.mode==='demo'?<p>Phân ngành mẫu DEMO. Với danh sách mặc định, chọn RS 120 phiên để thử nhóm Ngân hàng.</p>:!catalog.length&&<p>Bấm Đồng bộ phân ngành để có bộ lọc ngành. Giá lấy từ lượt quét T+.</p>}</section>
 <div className="mm-kpis"><Metric name="Độ rộng MA20 · mẫu đang xem" value={above.length?num(above.filter(s=>s.above20).length/above.length*100,0)+'%':'N/A'} note={`${above.length} mã đủ mẫu`}/><Metric name="Ứng viên nền kỹ thuật" value={baseCount} note="CMF20&gt;0 + BB nén + giữ MA20"/><Metric name="Ngành đủ điều kiện" value={map.sectors.filter(s=>s.ready).length} note={`≥${minMembers} mã · phủ ≥70% nhóm trong list`}/><Metric name="Dẫn dắt RS + đà RS" value={statsRows.filter(s=>s.rotationState==='LEADING').length} note="RS≥0 và ΔRS5≥0 · không phải điểm mua"/></div>
 {tab!=='correlation'?<><section className="panel mm-panel">
  <fieldset className="mm-research-filters"><legend>Bộ lọc nghiên cứu</legend>
   <div className="mm-group-buttons">{[['all','Tất cả'],...Object.entries(RESEARCH_FILTERS).map(([id,item])=>[id,item.name])].map(([id,name])=><button key={id} type="button" className="mm-group-button" aria-pressed={researchFilter===id} onClick={()=>{if(researchFilter!==id){closeGroup();setSelected(null);setResearchFilter(id);}}}>{name}</button>)}</div>
   {selectedResearch&&<p>{selectedResearch.rule} {researchCounts&&<><b>{researchCounts.matched}/{researchCounts.eligible} mã đạt</b> · Đủ dữ liệu {researchCounts.eligible}/{researchUniverse} mã {researchScope?`trong ${researchScope.name}`:'trong danh sách quét'}.</>}</p>}
  </fieldset>
  <div className="mm-control-row">{tab==='stocks'&&<>{capLanes.length>0&&<label>Lớp vốn hóa<select value={selectedCap?.tier??'all'} onChange={e=>{setCapFilter(e.target.value);setSelected(null);}}><option value="all">Cả ngành</option>{capLanes.map(lane=><option key={lane.tier} value={lane.tier}>{lane.label} ({lane.stocks.length})</option>)}</select></label>}<label>Nhóm dòng tiền<select value={preset} onChange={e=>{setPreset(e.target.value);setSelected(null);}}><option value="all">Mọi nhóm</option>{Object.entries(GROUPS).map(([k,v])=><option key={k} value={k}>{v} ({basePoints.filter(p=>p.preset.current.group===k && (!changesOnly||p.preset.changed)).length})</option>)}</select></label><label className="mm-check"><input type="checkbox" checked={changesOnly} onChange={e=>setChangesOnly(e.target.checked)}/> Chỉ mã vừa đổi nhóm</label></>}{tab==='sectors'&&<label>Xếp ngành theo<select value={sectorOrder} onChange={e=>setSectorOrder(e.target.value)}><option value="rs">RS so VNINDEX</option><option value="leader">Tỷ lệ leader tăng ròng</option><option value="exit">Tỷ lệ áp lực rút tăng ròng</option></select></label>}<label>Hai trục<select value={view} onChange={e=>{setView(e.target.value);setState('all');}}><option value="flow">CMF20 × sức mạnh tương đối</option><option value="rotation">RS × đà RS5 · luân chuyển</option><option value="supply">Cầu–cung × giá/MA20 · Leading / Gom / Test / Xả</option></select></label><label>Vùng<select value={state} onChange={e=>setState(e.target.value)}><option value="all">Tất cả vùng</option>{Object.entries(namesFor(view)).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Nhãn<select value={labelMode} onChange={e=>setLabelMode(e.target.value)}><option value="top">Top15 + điểm đang chọn</option><option value="all">Tất cả</option><option value="hover">Chỉ điểm đang chọn</option></select></label><label>Tìm<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={tab==='sectors'?'Tên ngành':'Mã cổ phiếu'}/></label><label className="mm-check"><input type="checkbox" checked={trail} onChange={e=>setTrail(e.target.checked)}/> Đuôi 5 phiên</label><label className="mm-check"><input type="checkbox" checked={onlyBase} onChange={e=>setOnlyBase(e.target.checked)}/> Có nền kỹ thuật</label></div><p>{tab==='sectors'?'Bấm nhóm ở dòng ngành để xem mã và thay đổi qua phiên. Chỉ số ngành là mẫu thành viên cố định trong danh sách, bình quân đều tái cân bằng mỗi phiên.':'Bấm bong bóng để xem giải thích, rồi mở chart và kế hoạch T+ của mã.'} {focusSector&&tab==='stocks'&&<b>Đang lọc: {focusSector.name}.</b>}</p>{view==='supply'&&<p><b>Cách đọc:</b> phải trên: Leading; phải dưới: ứng viên gom; trái trên: kéo/test cung hoặc cầu chưa xác nhận; trái dưới: áp lực xả. Leading ở đây là giá/cầu thuận, chưa mặc nhiên vượt VNINDEX. Mũi tên ở điểm sát trục chỉ hướng dịch chuyển 5 phiên: xanh = hai trục cải thiện/không giảm đáng kể; đỏ = yếu đi; vàng = hai trục trái chiều; dấu · = ít đổi, ? = thiếu mẫu. Vẫn hiện khi tắt đuôi. Đây là giả thuyết OHLCV, không quan sát lệnh tổ chức. Giá &gt;3TR trên MA20 có thể đã giãn, chưa phải điểm mua; đối chiếu BB, SMC và ticket T+.</p>}{tab==='stocks'&&<><p>{RECIPES[preset]||'Phân nhóm dùng đồng thời RS, đà RS, CMF20, cầu tổng hợp và vị trí giá so với MA20.'} Dữ liệu so phiên trước được tính lại trên cùng lịch sử giá. Nến trong phiên có thể đổi nhóm khi chốt.</p>{!points.length&&<Empty>Không có mã khớp tổ hợp bộ lọc hiện tại. Thử bỏ lọc vùng hoặc “Chỉ mã vừa đổi nhóm”.</Empty>}</>}<div id="map-chart"><Scatter key={`${tab}:${view}:${sector}:${capFilter}:${horizon}:${state}:${onlyBase}:${query}:${researchFilter}`} points={points} view={view} labelsOn={labelMode} trail={trail} trailSessions={map.trailSessions} onSelect={selectPoint} selected={tab==='sectors'?drilldown?.sectorId:selected} horizon={horizon}/></div></section>
 {focus&&tab==='stocks'&&<section className="panel mm-focus"><div><span className="eyebrow">{focus.industry?.name||'Chưa phân ngành'}</span><h3>{focus.symbol} · {num(focus.price/1000)}k</h3><SymbolSectorWave context={sectorContext} symbol={focus.symbol} asOf={map.asOf} detail/>{focusResearch?<><h3>{selectedResearch.name}</h3><p>{focusResearch.reason}</p><p>So với {focusResearch.previousAsOf} · {focusResearch.change}</p></>:<PresetRead stock={focus} horizon={map.horizon}/>}<p>{focus.reason}</p><p>RS{horizon}: {pct(focus.rs)} · ΔRS5 {num(focus.momentum)} điểm % · CMF20 {num(focus.flow)} · RVOL {num(focus.rvol)}x · BB percentile {num(focus.bbPercentile,0)}</p>{view==='supply'&&<p>Cầu tổng hợp {num(focus.demand)} · giá cách MA20 {num(focus.stretch)} TR14 · {supplyLabels[focus.supplyState]||'Thiếu dữ liệu'}. <DirectionBadge point={focus}/></p>}</div><button className="button primary" onClick={()=>openStock(focus)}>Mở chart & kế hoạch T+</button></section>}
 <section className="panel mm-panel mm-results" id="map-results">
  <h3>{tab==='sectors'?'Ngành trong mẫu':'Các mã trong bộ lọc'} · {list.length}</h3>
  {updateMessage&&<p role="status">{updateMessage}</p>}
  {tab==='sectors'&&selectedResearch&&!list.length&&<Empty>Chưa có mã đã phân ngành đạt bộ lọc trong mẫu đang xem.</Empty>}
  {tab==='stocks'&&pending&&<div className="mm-update" role="status"><div><b>{pending.computing?'Đang tính lượt quét mới':'Có kết quả Market Map mới'}</b><p>{pending.researchChange} Danh sách này đang giữ theo lượt bạn mở.</p></div><button type="button" className="button subtle" disabled={pending.computing} onClick={applyNewResult}>Xem kết quả mới</button></div>}
  {tab==='sectors'?<ul className="mm-sector-list">
   {list.slice(visiblePage*pageSize,(visiblePage+1)*pageSize).map(p=><SectorRow key={p.id} data={p} map={map} view={view} DirectionBadge={DirectionBadge} stocksBySymbol={stocksBySymbol} activeGroup={drilldown?.sectorId===p.id?drilldown.group:null} visited={visited} pending={pending} onApply={applyNewResult} onOpen={openMember} onMemberButton={memberButton} onGroup={openGroup} onSelect={selectSector} disabled={!availableSnapshot} researchFilter={researchFilter} waveLabel={sectorWaveLabel(p,sectorContext,map.asOf)}/>)}
  </ul>:<div className="table-scroll"><table><thead><tr>{['Mã','20 phiên','RS / ΔRS5','CMF20','GTGD20 tỷ','MA20','Nền kỹ thuật','Chi tiết'].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>
   {list.slice(visiblePage*pageSize,(visiblePage+1)*pageSize).map(p=>{const capLabel=marketCapLabel(sectorContext?.capBySymbol[p.symbol],map.asOf);return <tr key={p.id} className={visited===p.id?'mm-visited-stock':undefined}><td><button className="ticker" onClick={()=>selectPoint(p)}>{p.name}</button>{view==='supply'&&p.supplyState==='TRANSITION'&&<DirectionBadge point={p}/>}<small>{p.industry?.name||'Chưa phân ngành'}{capLabel&&` · ${capLabel}`}</small>{visited===p.id&&<small className="mm-visited-label">Vừa xem</small>}<small>{GROUPS[p.preset.current.group]}{p.preset.changed?' · vừa đổi nhóm':''}{p.provisional?' · tạm tính':''}</small></td><td><Spark values={p.spark}/></td><td>{pct(p.rs)}<small>Δ {num(p.momentum)} điểm %</small></td><td>{num(p.flow)}</td><td>{num(p.avgValue/1e9)}</td><td>{p.above20==null?'N/A':p.above20?'Trên MA20':'Dưới MA20'}</td><td>{p.accumulation?'Ứng viên nền':p.bbSqueeze?'BB nén · thiếu xác nhận':'Chưa đủ dấu hiệu'}</td><td><button className="button subtle" ref={visited===p.id?memberButton:undefined} onClick={()=>openStock(p)}>Chart T+</button></td></tr>;})}
   </tbody></table></div>}
   <div className="mm-pagination"><button disabled={visiblePage===0} onClick={()=>setPage(visiblePage-1)}>Trước</button><span>Trang {visiblePage+1}</span><button disabled={(visiblePage+1)*pageSize>=list.length} onClick={()=>setPage(visiblePage+1)}>Sau</button></div>
 </section></>:<section className="panel mm-panel"><div className="mm-control-row"><label>Cửa sổ tương quan<select value={corrWindow} onChange={e=>setCorrWindow(Number(e.target.value))}>{[20,60,120].map(n=><option key={n} value={n}>{n} phiên</option>)}</select></label><label>Ngưỡng liên kết<select value={corrThreshold} onChange={e=>setCorrThreshold(Number(e.target.value))}>{[.55,.65,.7,.8,.9].map(v=><option key={v} value={v}>{num(v)}{v===.7?" · mạnh":v===.65?" · ưu tiên":""}</option>)}</select></label><label className="mm-symbol-input">Mã tùy chọn · tối đa30<input value={corrList} onChange={e=>setCorrList(e.target.value)} placeholder="Để trống: top24 GTGD trong ngành/list"/></label></div>{corrInvalid?<div className="warning negative">Nhập tối đa30 mã hợp lệ, cách nhau bằng dấu phẩy.</div>:<><Corr data={result.corr} onSelect={onOpenStock}/>{!computing&&<Groups data={result.groups} onSelect={onOpenStock} onInspect={list=>setCorrList(list.join(", "))}/>}</>}</section>}
 <details className="panel mm-method"><summary>Công thức, phạm vi và mã chưa đủ dữ liệu</summary><p>Bộ lọc nghiên cứu có thể giao nhau. Độ phủ tính riêng từng bộ lọc trên mã thuộc danh sách quét hoặc ngành đã chọn. Số mã vào/rời lọc dùng những mã đủ đầu vào cả hai phiên. RVOL20 lấy khối lượng phiên hiện tại chia trung bình 20 phiên trước.</p><p>Nhóm MAP-1 được tính cho từng mã ở hai phiên liên tiếp cùng cửa sổ RS. Tỷ lệ tăng ròng của một nhóm trong ngành bằng (số mã vào nhóm − số mã rời nhóm) / số mã so được cả hai phiên. Mã thiếu dữ liệu được ghi riêng. CMF đã góp 60% vào proxy cầu; các điều kiện là một bộ lọc, không cộng thành các phiếu xác suất.</p><p>RSn = [(Close/Close n phiên trước) / (VNINDEX/VNINDEX n phiên trước) −1] ×100. ΔRS5 = RS hiện tại − RS5 phiên trước. CMF20 = Σ[((2C−H−L)/(H−L))×V]/ΣV; H=L đóng góp0. CMF là proxy OHLCV, không đo tiền tổ chức thật. CMF ngành cần đủ số mã tối thiểu và ≥70% thành viên hợp lệ có volume; không lấy một mã đại diện cả nhóm.</p><p>BB dùng20 nến, ±2 độ lệch chuẩn; nén khi width nằm dưới percentile20 và≤0.75 median120 điểm trước, hoặc width≤4% và≤median. Nền = CMF20&gt;0, BB nén, close≥98%MA20. Điều kiện này chưa xác nhận breakout, thanh khoản thoát lệnh hay điểm mua T+.</p><p>Map dùng cấp phân ngành VNDirect đang chọn và tách BĐS theo hồ sơ doanh nghiệp. Nguồn VNDirect chưa xác minh phiên bản ICB. Chỉ những mã trong danh sách được tính. Thành viên lịch sử chưa được tái dựng; rank/trail là tính lại từ OHLCV theo membership hiện tại. Không có Maker/SLong/forecast hoặc xác suất giả. Giá là snapshot D1 mới nhất nguồn trả về, có thể đang trong phiên; dùng T+ chart và kế hoạch để kiểm tra xác nhận.</p><p>Cầu tổng hợp20 =0.6×CMF20 +0.4×Σ[sign(C−C trước)×V]/ΣV. Vị trí giá =(C−SMA20)/mean(TrueRange14); biên độ0 cho N/A. Ngành dùng mean hai tọa độ trên cùng cohort, cần≥số mã tối thiểu và≥70% cohort đủ cả hai trục; không coi là ATR của chỉ số ngành. Vùng sát trục: |cầu|&lt;0.03 hoặc |giá/TR|&lt;0.1 được đánh dấu chưa rõ. “Gom/test/xả” chưa xác nhận Wyckoff hay hành vi tổ chức.</p><p>Hướng 5 phiên = tọa độ hiện tại trừ tọa độ cách5 phiên, cần đủ6 điểm hợp lệ cùng cohort ngành. Màu bỏ qua |Δcầu|&lt;0.005 và |Δgiá/TR14|&lt;0.05; mũi tên hình học vẫn theo hướng thực trên hai trục hiển thị. Tăng vị trí giá/MA20 có thể đi kèm giá đã giãn, không mặc định nên mua. Đây là hướng gần đây, không dự báo phiên sau. Vùng “RS mạnh · CMF âm” vẫn có thể tăng giá; “RS yếu · CMF dương” chưa đồng nghĩa đang gom. Chế độ luân chuyển dùng RS tự tính, không phải RRG/JdK chuẩn.</p>{map.sectors.filter(s=>!s.ready).map(s=><p key={s.id}>{s.name}: {s.n}/{s.members.length} mã · {s.reason}</p>)}{map.errors.map(e=><p key={e}>{e}</p>)}</details>
 </>}
 </div>;
}
