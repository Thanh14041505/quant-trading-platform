import {useEffect,useState} from 'react';
import {readRecord} from '../hold/storage.mjs';
import {dividendEvents} from '../hold/dividends.mjs';
import {price} from '../model';
import type {Pick} from '../recommend/engine';
import type {Quote} from './market';

const kinds={zone:'Về vùng mua',test:'Kiểm định giữ vùng',cash:'Công bố cổ tức tiền mặt'};
type Kind=keyof typeof kinds;
type Pin={id:string;symbol:string;day:string;kind:Kind;zone:Pick['buyZone'];stop:number|null;seen?:string};
export function checkPin(pin:Pin,q:Quote|undefined,session:string,cash?:string){
  if(session<=pin.day)return;
  if(pin.kind==='cash')return cash&&cash>pin.day&&cash<=session?'Công bố tiền mặt '+cash:undefined;
  const bars=q?.sessions;
  if(!pin.zone||!bars||bars.length<2)return;
  const last=bars.at(-1)!,prev=bars.at(-2)!;
  if(!last.volume)return;
  if(pin.stop&&last.close<=pin.stop)return prev.close>pin.stop?'Mất mốc '+price(pin.stop):undefined;
  const [low,high]=pin.zone;
  if(pin.kind==='test')return prev.close>high&&last.low<=high&&last.close>=low?'Kiểm định giữ vùng':undefined;
  return (prev.close<low||prev.close>high)&&last.close>=low&&last.close<=high?'Đã về vùng':undefined;
}
export function usePins(demo:boolean,day:string,quotes:Quote[],onOpen:(s:string)=>void){
  const key='tplus-overview-pins-v1';
  const [pins,setPins]=useState<Pin[]>(()=>{
    try{const rows=JSON.parse(localStorage.getItem(key)??'[]');return !demo&&Array.isArray(rows)?rows:[];}
    catch{return [];}
  });
  useEffect(()=>{
    function sync(e:StorageEvent){
      if(e.key!==key)return;
      try{
        const rows=JSON.parse(e.newValue??'[]');
        if(Array.isArray(rows))setPins(rows);
      }catch{setError('Dữ liệu ghim không hợp lệ.');}
    }
    if(demo)return;
    window.addEventListener('storage',sync);
    return ()=>window.removeEventListener('storage',sync);
  },[demo]);
  const [cash,setCash]=useState<Record<string,string>>({});
  const [error,setError]=useState('');
  useEffect(()=>{
    if(demo)return;
    let generation=0;
    async function refresh(){
      const run=++generation;
      const entries=await Promise.all(pins.filter(p=>p.kind==='cash').map(async p=>{
        const packet=await readRecord('income:'+p.symbol);
        const rows=Array.isArray(packet?.rows)?packet.rows.filter(Boolean):[];
        const events=dividendEvents(rows,p.symbol,day).events;
        const latest=events.filter(e=>e.type==='DIVIDEND'&&e.amount>0).map(e=>e.disclosed).sort().at(-1);
        return [p.symbol,latest] as const;
      }));
      if(run===generation)setCash(Object.fromEntries(entries));
    }
    void refresh();
    window.addEventListener('tplus-income',refresh);
    return ()=>{generation++;window.removeEventListener('tplus-income',refresh);};
  },[pins,day,demo]);
  function save(next:Pin[]){
    try{
      if(!demo)localStorage.setItem(key,JSON.stringify(next));
      setPins(next);setError('');
    }catch{setError('Trình duyệt chưa lưu được điều kiện.');}
  }
  function control(p:Pick){
    return <select aria-label={'Ghim '+p.symbol+' '+p.category} value="" onChange={e=>{
      const kind=e.target.value as Kind;
      const id=[p.category,p.symbol,kind].join('/');
      save([...pins.filter(x=>x.id!==id),{id,symbol:p.symbol,kind,day,stop:p.stop,zone:p.buyZone}]);
    }}>
      <option value="" disabled>＋ Ghim điều kiện</option>
      {Object.entries(kinds).map(([k,label])=><option key={k} disabled={k==='cash'?demo:!p.buyZone} value={k}>{label}</option>)}
    </select>;
  }
  const alerts=pins.flatMap(p=>{
    const event=checkPin(p,quotes.find(q=>q.symbol===p.symbol),day,cash[p.symbol]);
    const seen=p.kind==='cash'?event:day+event;
    return event&&p.seen!==seen?[{p,event,seen}]:[];
  });
  const board=<div className="session-pins">
    {error&&<p role="alert">{error}</p>}
    {alerts.map(({p,event,seen})=><div key={p.id}>
      <button disabled={!quotes.some(q=>q.symbol===p.symbol)} onClick={()=>onOpen(p.symbol)}>{p.symbol} · {day} · {event}</button>
      <button onClick={()=>save(pins.map(x=>x.id===p.id?{...x,seen}:x))}>Đã xem</button>
    </div>)}
    {!!pins.length&&<details><summary>{pins.length} điều kiện đã ghim {demo?'· tạm trong Demo':''}</summary>
      {pins.map(p=><div key={p.id}>{p.symbol} · {p.day} · {kinds[p.kind]} {p.kind!=='cash'&&p.zone?.map(price).join('–')}
        {p.stop?' · Mốc xem lại '+price(p.stop):''} {!quotes.some(q=>q.symbol===p.symbol)&&' · Thiếu giá'}
        <button onClick={()=>save(pins.filter(x=>x.id!==p.id))}>Bỏ ghim</button></div>)}
      <small>Kiểm tra sau phiên chốt. Quét cổ tức để lấy công bố mới. Ghim lưu vùng giá tại ngày chọn.</small>
    </details>}
  </div>;
  return {control,board};
}
