import {useMemo} from 'react';
import type {Feed} from '../model';
import {flowLeaders,type FlowLeader} from './flow-leaders';

export function FlowPressure({symbols,feeds,benchmark,onOpen,ready}:{symbols:string[];feeds:Record<string,Feed>;benchmark:readonly {time:number}[];onOpen:(s:string)=>void;ready:ReadonlySet<string>}){
 const {inflow,outflow}=useMemo(()=>flowLeaders(symbols,feeds,benchmark),[symbols,feeds,benchmark]);
 const list=(title:string,rows:FlowLeader[],tone:string)=><><h3>{title}</h3>{!rows.length?<p>Chưa mã nào đủ điều kiện.</p>:
  <ul style={{listStyle:'none',padding:0}}>{rows.map(r=><li key={r.symbol} style={{display:'flex',gap:12,padding:'4px 0'}}>
   <button type="button" className="ov-link" disabled={!ready.has(r.symbol)} onClick={()=>onOpen(r.symbol)}><strong>{r.symbol}</strong></button>
   <span style={{flex:1}}>{r.up} phiên vào / {r.down} phiên ra trong {r.sessions}{r.fresh?' · mới vào':''}</span>
   <b className={tone}>{r.score>0?'+':''}{r.score.toFixed(2)}</b></li>)}</ul>}</>;
 return <>{list('Tiền vào bền nhất',inflow,'rise')}{list('Áp lực bán mạnh nhất',outflow,'fall')}
  <p>Ước lượng từ vị trí đóng cửa và giá × khối lượng, cùng cách phân loại với Money Flow. Không phải dữ liệu lệnh mua bán thật.</p></>;
}
