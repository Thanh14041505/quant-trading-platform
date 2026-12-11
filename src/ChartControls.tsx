import {useState, type ReactNode} from 'react';
import {ChevronLeft, ChevronRight, Layers3, Maximize2, Minimize2, Minus, Plus, RotateCcw} from 'lucide-react';
import {SCALE_NAMES, type Scale} from './money-flow/range';
import type {Frame} from './technical';
import {DEFAULT_CHART_WINDOW,MIN_CHART_WINDOW} from './chart-viewport';

const OVERLAYS = {
  'Cấu trúc': {
    major:'SMC swing lớn', trend:'Trendline từ pivot đã chốt', darvas:'Hộp Darvas', channel:'Kênh song song',
    formations:'Mẫu hình giá', patterns:'Mẫu nến đã chốt', wyckoff:'Biên và sự kiện Wyckoff',
  },
  'Chỉ báo': {
    ichi:'Tenkan/Kijun · khung đang xem', kumo:'Kumo lịch sử', ma:'MA9/20/50/200', bb:'BB20×2σ',
    divergence:'Phân kỳ sớm và xác nhận', pivots:'Test MA/Tenkan/Kijun/DG/Kumo & pivot',
    tkD:'TK/KJ D · mức hiện tại', tkW:'TK/KJ W · đã đóng', tkM:'TK/KJ M · đã đóng',
    dgD:'DG ngày', dgW:'DG tuần', dgM:'DG tháng',
  },
  'Vùng giá & VSA': {
    plan:'Kế hoạch T+', fib:'Fibonacci / OTE', ob:'Order Block', fvg:'Fair Value Gap',
    volumeArea:'Vùng thanh khoản ước lượng', vsaSequence:'Chuỗi VSA / Wyckoff đã ghi nhận', vsaVolume:'Màu khối lượng VSA',
  },
} as const;

type Group = keyof typeof OVERLAYS;
type Layer = {[G in Group]:keyof typeof OVERLAYS[G]}[Group];
export type ChartLayers = Record<Layer,boolean>;

interface Props {
  name:string;
  frame:Frame;
  total:number;
  count:number;
  offset:number;
  expanded:boolean;
  setExpanded:()=>void;
  setFrame:(frame:Frame)=>void;
  pickCount:(count:number)=>void;
  pan:(bars:number)=>void;
  zoom:(scale:number)=>void;
  latest:()=>void;
  layers:ChartLayers;
  toggle:(layer:Layer)=>void;
  scale:Scale;
  setScale:(scale:Scale)=>void;
  fitWyckoff?:()=>void;
  indicatorNote:ReactNode;
}

export function ChartControls({name,frame,total,count,offset,expanded,setExpanded,setFrame,pickCount,pan,zoom,latest,layers,toggle,scale,setScale,fitWyckoff,indicatorNote}:Props) {
  const [group,setGroup] = useState<Group>('Cấu trúc');
  const presets = [40, DEFAULT_CHART_WINDOW, 160, 250].filter(n => n < total);
  const step = Math.max(1,Math.round(count / 4));

  return <header className="price-chart-toolbar">
    <div className="price-chart-toolbar-row">
      <h3>{name} <span>nghìn VNĐ</span></h3>
      <div className="segmented" aria-label="Khung nến">
        {(['D','W','M'] as const).map(f => <button type="button" key={f} aria-label={{D:'Ngày (D)',W:'Tuần (W)',M:'Tháng (M)'}[f]}
          className={frame===f?'active':''} aria-pressed={frame===f} onClick={()=>setFrame(f)}>{f}</button>)}
      </div>
      <div className="price-chart-toolbar-actions">
        <button type="button" className="price-chart-button" data-chart-expand aria-expanded={expanded}
          onClick={setExpanded} title={expanded?'Thu gọn biểu đồ (Esc)':'Mở rộng biểu đồ'}>
          {expanded ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}
          <span>{expanded?'Thu gọn biểu đồ':'Mở rộng biểu đồ'}</span>
        </button>
      </div>
    </div>
    <div className="price-chart-toolbar-row price-chart-nav">
      <div className="price-chart-toolset" aria-label="Lướt lịch sử">
        <button type="button" aria-label="Lùi về quá khứ" title="Lùi về quá khứ" disabled={offset===total-count} onClick={()=>pan(step)}><ChevronLeft size={17}/></button>
        <button type="button" aria-label="Tới phiên mới hơn" title="Tới phiên mới hơn" disabled={offset===0} onClick={()=>pan(-step)}><ChevronRight size={17}/></button>
      </div>
      <div className="price-chart-toolset" aria-label="Phóng to thu nhỏ">
        <button type="button" aria-label="Thu nhỏ biểu đồ" title="Thu nhỏ biểu đồ (−)" disabled={count===total} onClick={()=>zoom(1.25)}><Minus size={17}/></button>
        <button type="button" aria-label="Phóng to biểu đồ" title="Phóng to biểu đồ (+)" disabled={count<=MIN_CHART_WINDOW} onClick={()=>zoom(.8)}><Plus size={17}/></button>
      </div>
      <select aria-label="Số nến hiển thị" value={count===total?'all':presets.includes(count)?String(count):'custom'}
        disabled={!total} onChange={e=>pickCount(e.target.value==='all'?total:Number(e.target.value))}>
        {presets.map(n => <option key={n} value={n}>{n} nến</option>)}
        {count!==total&&!presets.includes(count)&&<option value="custom" disabled>{count} nến</option>}
        <option value="all">Tất cả</option>
      </select>
      <button type="button" className="price-chart-button" onClick={latest} title="Về phiên mới nhất và số nến mặc định">
        <RotateCcw size={14}/><span>Về hiện tại</span>
      </button>
    </div>
    <details className="price-chart-layers">
      <summary><Layers3 size={16}/> Lớp biểu đồ</summary>
      <div className="price-chart-layer-groups" aria-label="Nhóm lớp biểu đồ">
        {(Object.keys(OVERLAYS) as Group[]).map(g=><button type="button" className="price-chart-button" aria-pressed={g===group}
          key={g} onClick={()=>setGroup(g)}>{g}</button>)}
      </div>
      {(Object.keys(OVERLAYS) as Group[]).map(g => <div className="price-chart-layer-options" key={g} hidden={g!==group}>
        {(Object.entries(OVERLAYS[g]) as [Layer,string][]).filter(([layer])=>frame==='D'||(layer!=='vsaSequence'&&layer!=='vsaVolume')).map(([layer,label])=>
          <label key={layer}><input type="checkbox" checked={layers[layer]} onChange={()=>toggle(layer)}/>{label}</label>)}
        {g==='Cấu trúc'&&<div className="price-chart-scale">
          <label>Quy mô Wyckoff <select value={scale} onChange={e=>setScale(e.target.value as Scale)}>
            {Object.entries(SCALE_NAMES).map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>
          {fitWyckoff&&<button type="button" className="price-chart-button" onClick={fitWyckoff}>Xem trọn vùng Wyckoff</button>}
        </div>}
        {g==='Chỉ báo'&&<small>{indicatorNote}</small>}
        {g==='Vùng giá & VSA'&&frame==='D'&&layers.vsaVolume&&<small>Màu khối lượng so với trung vị 20 nến D đã chốt trước đó. Xanh lam ≤0,75× · vàng từ 1,25× đến dưới 1,80× · hồng ≥1,80×.</small>}
      </div>)}
    </details>
  </header>;
}
