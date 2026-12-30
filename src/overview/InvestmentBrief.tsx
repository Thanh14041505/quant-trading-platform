import {useState} from 'react';
import {InvestmentRead,band,vnd} from '../decision/InvestmentRead';
import {longLabels,type InvestmentBook} from '../decision/action-plan';
import './investment-brief.css';

function jump(id:string){
  const el=document.getElementById(id);
  if(!el)return;
  const section=el.closest('details');
  if(section)section.open=true;
  el.scrollIntoView({block:'start'});
}

export function InvestmentBrief({book,onOpen,demo}:{book:InvestmentBook;onOpen:(symbol:string)=>void;demo:boolean}){
  const [query,select]=useState('');
  const value=query.trim().toUpperCase();
  const choice=book.profiles.get(value);
  const matches=value&&!choice?[...book.profiles.keys()].filter(s=>s.startsWith(value)).slice(0,6):[];
  const buy=book.short.filter(p=>p.tier==='BUY');
  const watch=book.short.filter(p=>p.tier==='PRICE'||p.tier==='TRIGGER');
  const eligible=book.long.filter(p=>p.tier==='GOM');
  const review=book.long.filter(p=>p.tier==='RA_SOAT').length;
  const frozen=book.short.filter(p=>p.frozen).length;
  const row=(symbol:string,detail:string)=><button className="brief-row" key={symbol} type="button"
    aria-pressed={value===symbol} onClick={()=>select(value===symbol?'':symbol)}><b>{symbol}</b><span>{detail}</span></button>;
  return <>
    <div className="brief-plans">
      <section>
        <header><h3>T+ · {buy.length} mua / thăm dò</h3><button type="button" onClick={()=>jump('plan-short')}>Kế hoạch ↓</button></header>
        {!buy.length&&<small>{frozen?frozen+' kế hoạch bị chặn do thị trường. ':'Chưa có vé đủ điều kiện. '}
          {watch.length?'Chỉ canh giá hoặc tín hiệu.':'Đợi phiên mới, ưu tiên quản trị vị thế.'}</small>}
        {(buy.length?buy:watch).slice(0,3).map(p=>row(p.symbol,
          (p.tier==='BUY'?(book.profiles.get(p.symbol)?.decision.finalStatus==='PROBE'?'Thăm dò':'Mua'):p.tier==='PRICE'?'Chờ giá':'Chờ tín hiệu')+
          ' · '+vnd(p.zone.low)+'–'+vnd(p.zone.high)+' · '+(p.distanceSL<=0?'Đã chạm SL':'Cách SL '+p.distanceSL.toFixed(1)+'%')))}
      </section>
      <section>
        <header><h3>Tích sản · {eligible.length} đủ biên và nền</h3><button type="button" onClick={()=>jump('plan-long')}>Căn cứ ↓</button></header>
        {demo?<small>Demo không có dữ liệu doanh nghiệp thật.</small>:!book.long.length?
          <small>Chưa có ứng viên. Kiểm tra độ phủ, định giá và chất lượng ngành.</small>:<>
          {!eligible.length&&<small>Chưa đủ điều kiện gom. Các mã dưới đây cần theo dõi.</small>}
          {book.long.slice(0,3).map(p=>row(p.symbol,longLabels[p.tier]+(p.zone&&['GOM','CHO_GIA'].includes(p.tier)?' · '+band(p.zone):
            p.tier==='RA_SOAT'&&p.yieldPct!=null?' · '+p.yieldPct.toFixed(1)+'%':' · '+p.reason)))}
          {!!review&&<small>{review} mã cần rà soát cổ tức.</small>}
        </>}
      </section>
    </div>
    <div className="brief-search">
      <label>Hồ sơ theo phiên <input type="search" value={query} maxLength={10} placeholder="Nhập mã, ví dụ NT2" onChange={e=>select(e.target.value.toUpperCase())}/></label>
      {choice?<button onClick={()=>onOpen(choice.symbol)}>Mở {choice.symbol}</button>:matches.length?matches.map(s=><button key={s} onClick={()=>select(s)}>{s}</button>):
       <small>{value?'Mã ngoài phạm vi quét.':'Chọn mã để xem cùng lúc T+, tích sản và điều kiện còn thiếu.'}</small>}
    </div>
    {choice&&<div aria-live="polite"><InvestmentRead profile={choice}/>
      <details><summary>Điều kiện T+ · {choice.symbol}</summary>{choice.decision.nextCondition}</details></div>}
  </>;
}
