import {useState,type ReactNode} from 'react';
import {Pager} from '../decision/Compact';

export function usePage<T>(rows:readonly T[],filter:string,size=6){
  const [cursor,set]=useState({filter,page:0});
  const page=Math.min(cursor.filter===filter?cursor.page:0,Math.max(0,Math.ceil(rows.length/size)-1));
  if(cursor.filter!==filter)set({filter,page:0});
  return {items:rows.slice(page*size,(page+1)*size),
    pager:<Pager count={rows.length} size={size} page={page} onPage={page=>set({filter,page})}/>};
}

export function Browse<T>({rows,label,identify,children,size=6}:{rows:T[];label:string;identify:(row:T)=>string;children:(items:T[])=>ReactNode;size?:number}){
  const [query,search]=useState('');
  const filtered=rows.filter(row=>identify(row).toLowerCase().includes(query.toLowerCase().trim()));
  const {items,pager}=usePage(filtered,query,size);
  return <>
    {(rows.length>size||query)&&<div className="qr-tools">
      <input type="search" aria-label={'Tìm '+label} placeholder={'Tìm '+label+'…'} value={query} onChange={e=>search(e.target.value)}/>
      <span role="status">{filtered.length} / {rows.length}</span>
    </div>}
    {items.length?children(items):<p className="rc-empty">Không có kết quả. Thử đổi từ khóa.</p>}
    {pager}
  </>;
}

export function Track({value,max=100,signed=false}:{value:number|null|undefined;max?:number;signed?:boolean}){
  if(value==null||!Number.isFinite(value)||!(max>0))return null;
  const width=Math.min(1,Math.abs(value)/max)*(signed?50:100);
  return <span aria-hidden="true" className={'qr-track'+(signed?' signed':'')}>
    <i style={{width:width+'%',left:(signed?50-(value<0?width:0):0)+'%',background:value<0?'#ff788d':undefined}}/>
  </span>;
}
