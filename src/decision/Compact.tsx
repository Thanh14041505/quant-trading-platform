import {useState,type ReactNode} from 'react';
import './compact.css';

export function Tag({children,tone='sky'}:{children:ReactNode;tone?:string}){
 return <span className={'ql-tag '+tone}>{children}</span>;
}
export function Meter({value,max=100}:{value:number|null;max?:number}){
 if(value==null||!Number.isFinite(value))return <>—</>;
 const width=Math.min(50,50*Math.abs(value)/(max||1));
 return <span className={'ql-meter '+(value<0?'red':'mint')}><i><b style={{width:width+'%',left:(value<0?50-width:50)+'%'}}/></i>{value>0?'+':''}{value.toFixed(2)}</span>;
}
type Group<T>={label:string;tone:string;items:T[]};
export function Compact<T>({groups,name,identify,children,size=5,initial,unique}:{
 groups:Group<T>[];name:string;identify:(item:T)=>string;children:(slice:T[])=>ReactNode;unique?:(item:T)=>string;size?:number;initial?:string
}){
 const [selected,pick]=useState(initial??''),[q,search]=useState(''),[page,go]=useState(0);
 const joined=groups.flatMap(g=>g.items);
 const all=unique?[...new Map(joined.map(x=>[unique(x),x])).values()]:joined;
 const current=groups.find(g=>g.label===selected);
 const rows=(current?.items??all).filter(x=>identify(x).toUpperCase().includes(q.trim().toUpperCase()));
 const pages=Math.max(1,Math.ceil(rows.length/size)),at=Math.min(page,pages-1);
 return <section className="ql-block" aria-label={name}>
  <div className="ql-tools">
   {[{label:'',tone:'sky',items:all},...groups].map(g=><button type="button" key={g.label} className={g.tone}
    aria-pressed={g.label===(current?.label??'')} onClick={()=>{pick(g.label);go(0);}}>{g.label||'Tất cả'} <b>{g.items.length}</b></button>)}
   <input type="search" aria-label={'Tìm trong '+name} placeholder="Tìm nhanh…" value={q} onChange={e=>{search(e.target.value);go(0);}}/>
  </div>
  {rows.length?<div className="ql-table">{children(rows.slice(at*size,(at+1)*size))}</div>:<p>Không có kết quả. Thử chọn Tất cả hoặc đổi từ khóa.</p>}
  {pages>1&&<div className="ql-page"><span aria-live="polite">{at*size+1}–{Math.min(rows.length,(at+1)*size)} / {rows.length}</span>
   <button type="button" disabled={!at} onClick={()=>go(at-1)}>‹ Trước</button>
   <button type="button" disabled={at+1===pages} onClick={()=>go(at+1)}>Sau ›</button></div>}
 </section>;
}
export function Note({text}:{text:string}){
 return text.length<76?<>{text}</>:<details className="ql-note"><summary>{text.slice(0,70)}…</summary>{text}</details>;
}

export function Pager({count,page,onPage,size=8}:{count:number;page:number;onPage:(p:number)=>void;size?:number}){
 if(count<=size)return null;
 return <div className="ql-page"><span aria-live="polite">{page*size+1}–{Math.min(count,(page+1)*size)} / {count}</span>
  <button type="button" disabled={!page} onClick={()=>onPage(page-1)}>‹ Trước</button>
  <button type="button" disabled={(page+1)*size>=count} onClick={()=>onPage(page+1)}>Sau ›</button></div>;
}
