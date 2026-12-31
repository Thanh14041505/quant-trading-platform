import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, CornerDownLeft, Hash, Search, TrendingUp, X } from 'lucide-react';
import type { Actions, destinations as routes } from './DesktopFrame';
import './jump.css';

const fold = (s:string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
const scopes = ['Tất cả','Trang','Mã','Mục trên trang'];
function visibleSections() {
  return Array.from(document.querySelectorAll<HTMLElement>('.content :is(h2,h3)'))
    .filter(el => el.getClientRects().length && !el.closest('[hidden],dialog,[role=dialog]'))
    .map(el => ({
      label:el.innerText.replace(/\s+/g,' ').trim(), Icon:Hash, scope:3,
      run:() => {
        el.tabIndex = -1;
        el.focus({preventScroll:true});
        el.scrollIntoView({block:'start'});
      },
    })).filter(s => s.label);
}
export default function Jump({navigate,charts,openStock,destinations,close,initialScope}:Actions & {
  destinations: typeof routes; initialScope:number; close:()=>void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query,setQuery] = useState('');
  const [scope,setScope] = useState(initialScope);
  const [index,setIndex] = useState(0);
  // Chỉ đọc tiêu đề đang hiển thị khi mở, bỏ các workspace giữ lại trong nền.
  const [sections] = useState(visibleSections);
  const items = useMemo(() => [
    ...destinations.map(({label,Icon,id}) => ({label,Icon,scope:1,run:()=>navigate(id)})),
    {label:'Về đầu trang',scope:3,Icon:ArrowUp,run:()=>window.scrollTo(0,0)},
    ...sections,
    ...Array.from(charts).sort().map(label => ({label,Icon:TrendingUp,scope:2,run:()=>openStock(label)})),
  ], [charts,sections,destinations,navigate,openStock]);
  const q = fold(query.trim());
  const matches = items.filter(item => (!scope || item.scope === scope) && fold(item.label).includes(q));
  if (q) {
    const rank = (s:string) => fold(s) === q ? 0 : fold(s).startsWith(q) ? 1 : 2;
    matches.sort((a,b) => rank(a.label)-rank(b.label));
  }
  const results = matches.slice(0,80);
  const current = Math.min(index,results.length-1);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    dialog.current?.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'});
  }, [current,q,scope]);
  function choose(i:number) {
    if (!results[i]) return;
    dialog.current?.close();
    close();
    results[i].run();
  }
  return <dialog className="ql-jump" ref={dialog} onKeyDown={e=>e.stopPropagation()} aria-label="Đi nhanh" onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget) close();}}>
    <div>
      <header><Search size={20}/>
        <input autoFocus role="combobox" aria-label="Tìm nhanh" aria-expanded="true" aria-controls="jump-list"
          aria-activedescendant={current>=0?'jump-'+current:undefined}
          placeholder="Nhập tên trang, mã đã phân tích hoặc tiêu đề…" value={query}
          onChange={e=>{setQuery(e.target.value);setIndex(0);}}
          onKeyDown={e=>{
            if(e.nativeEvent.isComposing) return;
            if(e.key==='Enter'){
              // Đóng dialog trả focus về nút cũ. Chặn Enter bấm luôn nút đó.
              e.preventDefault();
              e.stopPropagation();
              choose(current);
            }
            if(results.length && ['ArrowDown','ArrowUp'].includes(e.key)){
              e.preventDefault();
              setIndex((current+(e.key==='ArrowDown'?1:-1)+results.length)%results.length);
            }
          }}/>
        <button aria-label="Đóng tìm kiếm" onClick={close}><X size={18}/></button>
      </header>
      <div className="jump-filter">{scopes.map((name,i)=><button key={name} aria-pressed={scope===i}
        onClick={()=>{setScope(i);setIndex(0);dialog.current?.querySelector('input')?.focus();}}>{name}</button>)}</div>
      <div id="jump-list" role="listbox" aria-label="Kết quả">
        {results.map(({label,Icon,scope},i)=><div role="option" id={'jump-'+i} key={i} aria-selected={i===current}
          onClick={()=>choose(i)}>
          <Icon size={16}/><span>{label}</span><small>{scopes[scope]}</small>{i===current&&<CornerDownLeft size={15}/>}
        </div>)}
      </div>
      {!results.length&&<p>{scope===2&&!charts.size?'Quét danh sách để mở biểu đồ mã.':'Chưa có kết quả. Thử tìm không dấu hoặc đổi phạm vi.'}</p>}
      <footer><span>{results.length} / {matches.length} kết quả{matches.length>80?' · Gõ thêm để lọc':''}</span>↑ ↓ chọn · Enter mở · Esc đóng</footer>
    </div>
  </dialog>;
}
