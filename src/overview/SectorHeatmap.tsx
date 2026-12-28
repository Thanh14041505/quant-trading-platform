import {useState} from 'react';
import './sector-heatmap.css';
import {sortSectorNames,type Horizon,type HorizonView} from './horizons';

const labels:Record<Horizon,string>={1:'1 phiên',5:'5 phiên',20:'20 phiên',60:'60 phiên'};
const fmt=(n:number,suffix:string)=>(n>0?'+':'')+n.toFixed(1)+suffix;
export function SectorHeatmap({views,names,limit}:{limit?:number;views:HorizonView[];names:string[]}){
 const [metric,choose]=useState<'change'|'shareDelta'>('shareDelta');
 const [selection,select]=useState<{name:string;horizon:Horizon}>();
 const [sort,setSort]=useState<{column:Horizon|'name';ascending:boolean}>({column:20,ascending:false});
 const visible=sortSectorNames(names,views,metric,sort.column,sort.ascending).slice(0,limit);
 const header=(column:Horizon|'name',label:string)=>{
   const active=sort.column===column;
   const ascending=active?!sort.ascending:column==='name';
   return <button key={column} className="heat-sort" type="button" data-active={active}
     aria-label={label+' · '+(active?(sort.ascending?'đang tăng dần':'đang giảm dần'):'sắp xếp')}
     onClick={()=>setSort({column,ascending})}>{label} {active?(sort.ascending?'↑':'↓'):'↕'}</button>;
 };
 const selected=views.find(view=>view.h===selection?.horizon)?.sectors.find(sector=>sector.name===selection?.name);
 const scale=Math.max(.1,...views.flatMap(view=>view.sectors.filter(sector=>names.includes(sector.name))
  .map(sector=>Math.abs(sector[metric]))));
 const unit=metric==='shareDelta'?' đpt':'%';
 return <div className="sector-heatmap">
  <div role="group" aria-label="Thước đo bản đồ ngành">
   <button type="button" aria-pressed={metric==='shareDelta'} onClick={()=>choose('shareDelta')}>Đổi tỷ trọng GTGD</button>
   <button type="button" aria-pressed={metric==='change'} onClick={()=>choose('change')}>Biến động giá</button>
  </div>
  <p><small>Đỏ giảm · xanh tăng · độ đậm theo mức thay đổi. Ô trống dữ liệu có dấu —.</small></p>
  {names.length?<div className="sector-heat-grid" style={{gridTemplateColumns:`minmax(10rem,1.5fr) repeat(${views.length},minmax(6rem,1fr))`}}>
   {header('name','Ngành')}{views.map(view=>header(view.h,labels[view.h]))}
   {visible.flatMap(name=>[
    <span key={name}>{name}</span>,
    ...views.map(view=>{
     const sector=view.sectors.find(row=>row.name===name),value=sector?.[metric];
     const tone=value!=null&&value!==0?(value>0?'32 169 139':'218 71 112'):null;
     const background=tone?`rgb(${tone} / ${.12+.65*Math.abs(value!)/scale})`:undefined;
     const text=value==null?'Thiếu dữ liệu':fmt(value,unit);
     return <button type="button" key={name+view.h} aria-label={`${name} · ${labels[view.h]} · ${text}`}
      disabled={value==null} aria-pressed={selection?.name===name&&selection.horizon===view.h}
      onClick={()=>select({name,horizon:view.h})} style={{background}}>{value==null?'—':text}</button>;
    }),
   ])}
  </div>:<p>Chưa có ngành phù hợp.</p>}
  {selected&&selection&&visible.includes(selected.name)&&<p role="status"><b>{selected.name} · {labels[selection.horizon]}</b>
    {' · '}GTGD {selected.share.toFixed(1)}% · thay đổi {fmt(selected.shareDelta,' đpt')}
    {' · '}Giá {fmt(selected.change,'%')} · {selected.count} mã</p>}
 </div>;
}
