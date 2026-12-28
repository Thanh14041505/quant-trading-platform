import {TechnicalEvidence} from './TechnicalEvidence';
import {EffortReadout} from '../workspace/EffortReadout';
import {structureView} from './technical-context';
import React,{useEffect,useId,useMemo,useState} from 'react';
import {FormationDetail,FormationOverlay,FormationPicker,FORMATION_PHASE_LABELS,formationId,formationPhase,formationPhaseLabel,formationPrices,formationStart} from './FormationOverlay';
import './structure.css';

// Hiển thị theo quy ước toàn app: giá chia 1000, 2 chữ số thập phân (nghìn VNĐ).
const k=n=>Number.isFinite(n)?(n/1000).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const pct=n=>Number.isFinite(n)?(n>=0?'+':'')+n.toFixed(1)+'%':'—';
const SCALE_NAMES={SHORT:'Ngắn',MEDIUM:'Trung',LARGE:'Dài'};
const dir=s=>/tăng|lên|đảo tăng|Lấy lại/i.test(s)?'up':/giảm|xuống|Dưới|mất/i.test(s)?'down':'';

// ---- Biểu đồ nến chuyên nghiệp: nến + khối lượng + hộp + kênh + mẫu hình + pivot ----
function CandleChart({row,preferredId}){
 const [layers,setLayers]=useState({boxes:true,channel:true,patterns:true,pivots:true,targets:true});
 const [hover,setHover]=useState(null);
 const [selectedId,setSelectedId]=useState('');
 const clipId=useId().replace(/:/g,'');
 const {bars,boxes,trend,patterns,pivots}=row;
 const shape=patterns.find(p=>formationId(p)===selectedId)??patterns.find(p=>formationId(p)===preferredId)??patterns[0];
 const W=1120,H=540,L=56,R=118,T=20,priceH=360,gap=26,volH=96,plotW=W-L-R;
 const end=bars.length-1;
 // Cửa sổ hiển thị: bao trùm cấu trúc liên quan, tối thiểu 70 nến.
 const anchors=[end-90,...(layers.boxes?boxes.map(b=>b.startIndex):[]),layers.patterns&&shape?formationStart(shape)??end:end,layers.channel?trend?.start??end:end];
 const start=Math.max(0,Math.min(end-70,...anchors.filter(Number.isFinite)));
 const view=bars.slice(start);
 const n=view.length;
 const extra=[];
 if(layers.boxes)for(const b of boxes)extra.push(b.low,b.high);
 if(layers.channel&&trend){extra.push(trend.low,trend.high,trend.low+trend.slope*(trend.start-end),trend.high+trend.slope*(trend.start-end));}
 if(layers.patterns&&shape)extra.push(...formationPrices(shape,layers.targets,start,end));
 const lo=Math.min(...view.map(b=>b.low),...extra.filter(Number.isFinite))*0.995;
 const hi=Math.max(...view.map(b=>b.high),...extra.filter(Number.isFinite))*1.005;
 const span=hi-lo||1;
 const cw=Math.max(1.4,plotW/n*0.62);
 const x=i=>L+(i-start+0.5)/n*plotW;
 const y=v=>T+(hi-v)/span*priceH;
 const maxVol=Math.max(...view.map(b=>b.volume),1);
 const volTop=T+priceH+gap;
 const vy=v=>volTop+volH-(v/maxVol)*volH;
 const gridVals=[0,.25,.5,.75,1].map(f=>hi-f*span);
 const at=hover==null?view.at(-1):view[Math.max(0,Math.min(hover,n-1))];
 const boxColors=['#48c7b4','#eabb54'];
 const legendItems=[['boxes','#48c7b4','Hộp giá'],['channel','#a79bfd','Kênh xu hướng'],['patterns','#f28dac','Mẫu hình'],['pivots','#7fb2e6','Đỉnh/đáy swing'],['targets','#5bd6a0','Mục tiêu / stop']];
 return <div style={{position:'relative'}}>
  <div className="st-legend">
   {legendItems.map(([key,color,label])=><label key={key}><input type="checkbox" checked={layers[key]} onChange={()=>setLayers(v=>({...v,[key]:!v[key]}))}/><span className="swatch" style={{background:color}}/>{label}</label>)}
  </div>
  {layers.patterns&&shape&&<FormationPicker shapes={patterns} selected={shape} onChange={setSelectedId}/>}
  <svg className="st-cand-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={'Biểu đồ nến và cấu trúc '+row.symbol}
   onMouseLeave={()=>setHover(null)}
   onMouseMove={e=>{const r=e.currentTarget.getBoundingClientRect();const px=(e.clientX-r.left)/r.width*W;setHover(Math.round((px-L)/plotW*n-0.5));}}>
   <defs><clipPath id={clipId}><rect x={L} y={T} width={plotW} height={priceH}/></clipPath></defs>
   {/* lưới + nhãn giá */}
   {gridVals.map((v,i)=><g key={i}><line x1={L} x2={L+plotW} y1={y(v)} y2={y(v)} stroke="#1b2838"/><text x={L+plotW+6} y={y(v)+4} fill="#7f93a6" fontSize="11">{k(v)}</text></g>)}
   {/* hộp giá tô vùng + nhãn */}
   {layers.boxes&&boxes.map((b,i)=>{const top=y(b.high),bot=y(b.low),c=boxColors[i%2];return <g key={b.name}>
     <rect x={x(b.startIndex)} y={top} width={L+plotW-x(b.startIndex)} height={Math.max(2,bot-top)} fill={c} fillOpacity={i?0.07:0.1} stroke={c} strokeOpacity=".5" strokeDasharray={i?'5 4':undefined}/>
     <text x={L+plotW-4} y={top+13} textAnchor="end" fill={c} fontSize="10">{b.name} đỉnh {k(b.high)}</text>
     <text x={L+plotW-4} y={bot-5} textAnchor="end" fill={c} fontSize="10">{b.name} đáy {k(b.low)}</text>
    </g>;})}
   {/* kênh xu hướng: 2 biên + đường giữa + nhãn giá tại nến cuối */}
   {layers.channel&&trend&&(()=>{const lowAt=v=>trend.low+trend.slope*(v-end),highAt=v=>trend.high+trend.slope*(v-end);const from=Math.max(start,trend.start),midS=(lowAt(from)+highAt(from))/2,midE=(trend.low+trend.high)/2;return <g>
     <line x1={x(from)} y1={y(lowAt(from))} x2={x(end)} y2={y(trend.low)} stroke="#a79bfd" strokeWidth="1.5"/>
     <line x1={x(from)} y1={y(highAt(from))} x2={x(end)} y2={y(trend.high)} stroke="#a79bfd" strokeWidth="1.5"/>
     <line x1={x(from)} y1={y(midS)} x2={x(end)} y2={y(midE)} stroke="#a79bfd" strokeDasharray="3 5" strokeOpacity=".6"/>
     <text x={L+plotW+6} y={y(trend.high)+4} fill="#b9affb" fontSize="10">Biên {k(trend.high)}</text>
     <text x={L+plotW+6} y={y(trend.low)+4} fill="#b9affb" fontSize="10">Biên {k(trend.low)}</text>
    </g>;})()}
   {/* nến */}
   {view.map((b,j)=>{const i=start+j,up=b.close>=b.open,c=up?'#4dd6a6':'#f17c88';return <g key={b.time}>
     <line x1={x(i)} x2={x(i)} y1={y(b.high)} y2={y(b.low)} stroke={c} strokeWidth="1"/>
     <rect x={x(i)-cw/2} y={y(Math.max(b.open,b.close))} width={cw} height={Math.max(1,Math.abs(y(b.open)-y(b.close)))} fill={c}/>
    </g>;})}
   {/* pivots swing */}
   {layers.pivots&&pivots.filter(p=>p.i>=start).map(p=>{const high=p.kind==='H';return <g key={p.i+p.kind}>
     <circle cx={x(p.i)} cy={y(p.price)+(high?-7:7)} r="3" fill={high?'#7fb2e6':'#e6c879'}/>
     <text x={x(p.i)} y={y(p.price)+(high?-13:19)} textAnchor="middle" fill={high?'#9ec6f0':'#f0d78f'} fontSize="9">{high?'Đỉnh':'Đáy'} {k(p.price)}</text>
    </g>;})}
   {layers.patterns&&shape&&<FormationOverlay shape={shape} x={x} y={y} first={start} last={end}
    left={L} right={L+plotW} top={T} bottom={T+priceH} clipPath={`url(#${clipId})`} showTargets={layers.targets}/>}
   {/* khối lượng */}
   <text x={L} y={volTop-6} fill="#7f93a6" fontSize="10">Khối lượng</text>
   {view.map((b,j)=>{const i=start+j,up=b.close>=b.open;return <rect key={'v'+b.time} x={x(i)-cw/2} y={vy(b.volume)} width={cw} height={volTop+volH-vy(b.volume)} fill={up?'#2f6b55':'#7a3b45'}/>;})}
   {/* đường chỉ hover */}
   {hover!=null&&at&&<line x1={x(start+Math.max(0,Math.min(hover,n-1)))} x2={x(start+Math.max(0,Math.min(hover,n-1)))} y1={T} y2={volTop+volH} stroke="#5f7384" strokeDasharray="3 3"/>}
  </svg>
  {layers.patterns&&shape&&<FormationDetail shape={shape} showTargets={layers.targets}/>}
  <div className="st-context">
   <div>
    <strong>{shape?.name??'Xu hướng'} · {row.frame}</strong>
    <TechnicalEvidence context={shape?.context??row.context}/>
    {shape&&row.pv.effort&&<p>{shape.phase==='CONFIRMED'?structureView(shape.context,row.pv.effort,shape.sign==='tăng'):
       'Mẫu chưa xác nhận. Chờ giá đóng qua mốc với khối lượng phù hợp.'}</p>}
   </div>
   <div><strong>Giá và khối lượng đến {row.pv.session}</strong>
    {row.pv.ready?<EffortReadout read={row.pv}/>:<p>{row.pv.reason}</p>}
   </div>
  </div>
  {hover!=null&&at&&<div className="st-tooltip" style={{left:`min(78%,${(x(start+Math.max(0,Math.min(hover,n-1)))/W*100).toFixed(1)}%)`,top:12}}>
   <b>{new Date(at.time*1000).toLocaleDateString('vi-VN')}</b><br/>
   O {k(at.open)} · H {k(at.high)}<br/>L {k(at.low)} · C {k(at.close)}<br/>Vol {(at.volume/1e6).toFixed(2)}M
  </div>}
 </div>;
}

function StructureDetail({row,onOpen,preferredId}){
 const box=row.boxes[0];
 return <div className="st-detail">
  <div className="st-detail-head">
   <div><span className="eyebrow">CẤU TRÚC GIÁ</span><h3>{row.symbol} · {row.frame} · {row.date}</h3></div>
   {onOpen&&<button className="button primary" onClick={()=>onOpen(row.symbol)}>Mở chart & kế hoạch T+</button>}
  </div>
  <CandleChart key={`${row.symbol}:${row.frame}:${preferredId}`} row={row} preferredId={preferredId}/>
  <div className="st-facts">
   {row.boxes.map(b=><div className="st-fact" key={b.name}><span>Hộp {b.name}</span><b>{k(b.low)} – {k(b.high)}</b><small>{b.state} · vị trí {Math.round(100*b.position)}% chiều cao hộp</small></div>)}
   {!row.boxes.length&&<div className="st-fact"><span>Hộp giá</span><b>—</b><small>Chưa xác lập hộp ở quy mô đã chọn.</small></div>}
   {row.trend&&<div className="st-fact"><span>Kênh xu hướng</span><b className={dir(row.trend.state)==='up'?'positive':dir(row.trend.state)==='down'?'negative':''}>{row.trend.state}</b><small>Hai biên tại nến cuối {k(row.trend.low)} / {k(row.trend.high)}</small></div>}
  </div>
  <p className="st-note" style={{marginTop:12}}>Nến xanh/đỏ theo đóng–mở · hộp giá vùng tô · kênh tím 2 biên + đường giữa · mẫu hình hồng theo các biên và điểm của từng loại, đường cổ hoặc mốc phá màu hổ phách, mục tiêu đo lường xanh và mốc vô hiệu đỏ · chấm xanh/vàng là đỉnh/đáy swing đã xác nhận. Rê chuột để xem OHLC/volume.</p>
 </div>;
}

export function StructureModule({feeds,settings,onOpen,embedded=false}){
 const [frame,setFrame]=useState('D'),[scale,setScale]=useState('MEDIUM');
 const [boxState,setBoxState]=useState(''),[channelState,setChannelState]=useState(''),[pattern,setPattern]=useState(''),[patternState,setPatternState]=useState(''),[signal,setSignal]=useState('');
 const [chosen,setChosen]=useState('');
 const [query,setQuery]=useState('');
 const [result,setResult]=useState(null);
 useEffect(()=>{
  setResult(null);
  const w=new Worker(new URL('./scan.worker.js',import.meta.url),{type:'module'});
  w.onmessage=e=>setResult(e.data);
  w.onerror=e=>setResult({rows:[],errors:[e.message]});
  const config=settings&&{tenkanPeriod:settings.tenkanPeriod,kijunPeriod:settings.kijunPeriod,
   spanBPeriod:settings.spanBPeriod,displacement:settings.displacement};
  w.postMessage({feeds,frame,scale,config,swing:(settings?.smcSwingPct??6.5)/100});
  return ()=>w.terminate();
 },[feeds,frame,scale,settings?.smcSwingPct,settings?.tenkanPeriod,settings?.kijunPeriod,settings?.spanBPeriod,settings?.displacement]);

 const rows=result?.rows||[];
 const ref=rows.find(r=>r.symbol==='VNINDEX')?.date??rows.reduce((d,r)=>r.date>d?r.date:d,'');
 const eligible=useMemo(()=>rows.filter(r=>r.symbol!=='VNINDEX'&&r.date===ref).map(r=>({...r,frame})),[rows,ref,frame]);

 const boxStates=useMemo(()=>[...new Set(eligible.flatMap(r=>r.boxes.map(b=>b.state)))].sort(),[eligible]);
 const channelStates=useMemo(()=>[...new Set(eligible.map(r=>r.trend?.state).filter(Boolean))].sort(),[eligible]);
 const patternNames=useMemo(()=>[...new Set(eligible.flatMap(r=>r.patterns.map(p=>p.name)))].sort(),[eligible]);
 const signalTags=useMemo(()=>[...new Set(eligible.flatMap(r=>[...r.tags,...r.patterns.flatMap(p=>p.context.tags)]))].sort((a,b)=>a.localeCompare(b,'vi')),[eligible]);

 const matchingPattern=p=>(!pattern||p.name===pattern)&&(!patternState||formationPhase(p)===patternState)
  &&(!signal.startsWith('PK ')||p.context.tags.includes(signal));
 const list=useMemo(()=>eligible.filter(r=>
   r.symbol.includes(query.trim().toUpperCase())&&
   (!boxState||r.boxes.some(b=>b.state===boxState))&&
   (!channelState||r.trend?.state===channelState)&&
   (!(pattern||patternState||signal.startsWith('PK '))||r.patterns.some(matchingPattern))&&
   (!signal||signal.startsWith('PK ')||r.tags.includes(signal))
  ),[eligible,query,boxState,channelState,pattern,patternState,signal]);

 const current=list.find(r=>r.symbol===chosen)||list[0];
 const preferred=current?.patterns.find(matchingPattern);

 // Mô tả loại cấu trúc chính của mỗi dòng cho bảng.
 const readPattern=p=>({label:p.name,state:formationPhaseLabel(p),phase:formationPhase(p),dir:dir(p.sign??p.name),level:p.level,target:p.target,stop:p.stop,kind:'Mẫu hình',context:p.context});
 const primaryStructure=r=>{
  if(pattern||patternState||signal.startsWith('PK ')){const p=r.patterns.find(matchingPattern);return p?readPattern(p):null;}
  if(channelState&&r.trend)return {label:r.trend.state,state:'',dir:dir(r.trend.state),level:r.trend.low,target:r.trend.high,kind:'Kênh'};
  if(boxState){const b=r.boxes.find(b=>b.state===boxState)||r.boxes[0];return b?{label:'Hộp '+b.name,state:b.state,dir:dir(b.state),level:b.low,target:b.high,position:b.position,kind:'Hộp'}:null;}
  const p=r.patterns[0];if(p)return readPattern(p);
  if(r.trend)return {label:r.trend.state,state:'',dir:dir(r.trend.state),level:r.trend.low,target:r.trend.high,kind:'Kênh'};
  const b=r.boxes[0];return b?{label:'Hộp '+b.name,state:b.state,dir:dir(b.state),level:b.low,target:b.high,position:b.position,kind:'Hộp'}:{label:'Chưa có cấu trúc rõ',state:'',dir:'',kind:'—'};
 };
 const lastClose=r=>r.bars.at(-1)?.close;
 const distPct=(r,level)=>{const p=lastClose(r);return Number.isFinite(p)&&Number.isFinite(level)&&level>0?(level/p-1)*100:null;};

 return <section className={embedded?'panel structure-screen':'structure-screen'}>
  <div className="st-filters">
   <div className="st-group"><span>Khung · quy mô</span>
    <label>Khung nến đã đóng<select value={frame} onChange={e=>{setFrame(e.target.value);setBoxState('');setChannelState('');setPattern('');setPatternState('');setSignal('');}}>{['D','W','M'].map(f=><option key={f}>{f}</option>)}</select></label>
    <label>Quy mô hộp<select value={scale} onChange={e=>{setScale(e.target.value);setBoxState('');}}>{Object.entries(SCALE_NAMES).map(([key,v])=><option key={key} value={key}>{v}</option>)}</select></label>
   </div>
   <div className="st-group"><span>Hộp giá</span>
    <label>Trạng thái hộp<select value={boxState} onChange={e=>setBoxState(e.target.value)}><option value="">Tất cả</option>{boxStates.map(s=><option key={s}>{s}</option>)}</select></label>
   </div>
   <div className="st-group"><span>Kênh xu hướng</span>
    <label>Trạng thái kênh<select value={channelState} onChange={e=>setChannelState(e.target.value)}><option value="">Tất cả</option>{channelStates.map(s=><option key={s}>{s}</option>)}</select></label>
   </div>
   <div className="st-group"><span>Mẫu hình</span>
    <label>Loại mẫu hình<select value={pattern} onChange={e=>setPattern(e.target.value)}><option value="">Tất cả</option>{patternNames.map(s=><option key={s}>{s}</option>)}</select></label>
    <label>Trạng thái<select value={patternState} onChange={e=>setPatternState(e.target.value)}><option value="">Bất kỳ</option>{Object.entries(FORMATION_PHASE_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   </div>
   <div className="st-group"><span>Tín hiệu cùng phiên</span>
    <label>Thẻ tín hiệu<select value={signal} onChange={e=>setSignal(e.target.value)}><option value="">Tất cả</option>{signalTags.map(s=><option key={s}>{s}</option>)}</select></label>
   </div>
  </div>

  <div className="st-summary">
   <input type="search" aria-label="Tìm mã trong cấu trúc" placeholder="Tìm mã cổ phiếu…" value={query} onChange={e=>setQuery(e.target.value)}/>
   <span className="st-count">{result?`${list.length} mã khớp / ${eligible.length} đủ dữ liệu cùng phiên ${ref||'—'}`:'Đang tính cấu trúc...'}</span>
   {(query||boxState||channelState||pattern||patternState||signal)&&<button className="button subtle" onClick={()=>{setQuery('');setBoxState('');setChannelState('');setPattern('');setPatternState('');setSignal('');}}>Xóa bộ lọc</button>}
  </div>

  <details className="st-moved-note"><summary>Cách đọc thẻ tín hiệu và hợp lưu</summary>Trong <b>Thẻ tín hiệu</b>, chọn phân kỳ trùng đáy hoặc đỉnh mẫu, hướng MA và mây Ichimoku, dải BB, vị trí giá hoặc nỗ lực đa phiên. Chỉ báo theo khung đang chọn. Vị trí và khối lượng dùng nến ngày đã chốt khi biết kết quả khung đó. Bộ lọc <b>Hộp giá · Kênh xu hướng · Mẫu hình</b>, kèm <b>Tín hiệu cùng phiên</b> (gộp hộp, kênh, mẫu hình, động lượng sớm và <b>tích lũy trong FVG/Order Block tăng</b> tính từ nến). Rule SMC đầy đủ & backtest nằm ở màn <b>T+ Scanner</b> (thẻ trạng thái & SmartFilters nâng cao).</details>
  {result&&!list.length&&<p className="ws-empty">{eligible.length?'Không có mã khớp. Thử thay đổi điều kiện hoặc xóa bộ lọc.':'Chưa có mã đủ dữ liệu cùng phiên ở khung này.'}</p>}

  {list.length>0&&<div className="st-table-wrap"><div className="table-scroll" style={{maxHeight:360}}>
   <table><thead><tr><th>Mã</th><th>Loại</th><th>Cấu trúc</th><th>Trạng thái</th><th>Hợp lưu kỹ thuật</th><th>Giá</th><th>Mốc xác nhận</th><th>K/c % tới mốc</th><th>Chiều cao / mục tiêu</th></tr></thead>
   <tbody>{list.map(r=>{const s=primaryStructure(r);if(!s)return null;const d=distPct(r,s.level);return <tr key={r.symbol} className={current?.symbol===r.symbol?'active':''} onClick={()=>setChosen(r.symbol)}>
     <td><button className="ticker" type="button" aria-pressed={current?.symbol===r.symbol}>{r.symbol}</button></td>
     <td><span className="st-tag">{s.kind}</span></td>
     <td><span className={'st-tag '+s.dir}>{s.label}</span>{Number.isFinite(s.position)&&<div className="st-chip-row"><span className="st-tag">vị trí {Math.round(100*s.position)}%</span></div>}</td>
     <td>{s.state?<span className={'st-tag '+(s.phase==='CONFIRMED'?'up':s.phase==='BREAKOUT_UNCONFIRMED'||s.state==='Sát đáy'||s.state==='Lấy lại đáy'?'warn':'')}>{s.state}</span>:'—'}</td>
     <td><b>{s.context?.label??r.context.tags[0]??'Chưa rõ hướng'}</b>
       <div>{s.context?.divergences.join(' · ')}</div><div>{r.pv.effort?.context}</div>
     </td>
     <td className="st-mono">{k(lastClose(r))}</td>
     <td className="st-mono">{k(s.level)}</td>
     <td className={'st-mono '+(d==null?'':d>=0?'positive':'negative')}>{pct(d)}</td>
     <td className="st-mono">{Number.isFinite(s.target)?k(s.target):'—'}</td>
    </tr>;})}</tbody></table>
  </div></div>}

  {current&&<StructureDetail row={current} onOpen={onOpen} preferredId={preferred&&formationId(preferred)}/>}

  {result?.errors?.length>0&&<details className="error-list"><summary>Mã thiếu dữ liệu ({result.errors.length})</summary><p>{result.errors.join(' · ')}</p></details>}
 </section>;
}

// Giữ tương thích: StructurePanel giờ là module đầy đủ (không còn thu gọn trong <details>).
export function StructurePanel(props){return <StructureModule {...props}/>;}
