import {CLOSE_HOUR_ICT} from '../session-clock.mjs';
import {isIsoDay,today} from './catalog.mjs';
import {resource} from './client.mjs';
import {historyStart} from './history.mjs';

const dayMs=86400000;
const days=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/dayMs);
const validAmount=n=>Number.isFinite(n)&&n>0;
const specialCash=event=>/đặc biệt|bất thường|special dividend/i.test(event.note??'');
const rights=new Set(['DIVIDEND','STOCKDIV','KINDDIV']);
const statuses=new Set(['UPDATE_ACTUAL_DATE','UPDATE_RIGHTS_DATE','DELAY_ACTUAL_DATE']);

// Economic identity matters. The same right can be published again with a
// revised pay date, while two distinct fiscal years may share one ex-date.
export function dividendEvents(rows,symbol,asOf){
  const byRight=new Map(),warnings=new Set();
  let incomplete=false;
  for(const r of rows){
    if(r.code!==symbol||!rights.has(r.type)||r.locale!=='VN'||r.group!=='investorRight')continue;
    if(!isIsoDay(r.disclosureDate)||!isIsoDay(r.effectiveDate)){
      incomplete=true;warnings.add('Thiếu ngày quyền hoặc ngày công bố');continue;
    }
    if(r.disclosureDate>asOf)continue;
    if(r.status&&!statuses.has(r.status)){
      incomplete=true;warnings.add('Cần kiểm tra trạng thái quyền');continue;
    }
    const date=r.effectiveDate,cash=r.type==='DIVIDEND';
    const amount=cash?r.dividend:r.ratio;
    const paidOn=cash&&r.status!=='DELAY_ACTUAL_DATE'&&isIsoDay(r.actualDate)&&r.actualDate>=date?r.actualDate:null;
    const key=[r.type,date,r.divYear??'',r.divPeriod??''].join('/');
    const old=byRight.get(key);
    if(old){
      if(old.amount!==amount){
        old.amount=null;
        warnings.add('Mức chi trả mâu thuẫn '+date);
      }
      if(old.paidOn!==paidOn){
        old.paidOn=null;
        warnings.add('Ngày trả khác nhau '+date);
      }
      continue;
    }
    byRight.set(key,{key,date,type:r.type,year:r.divYear,period:r.divPeriod,paidOn,
      disclosed:r.disclosureDate,note:r.note,amount:validAmount(amount)?amount:null});
  }
  return {events:[...byRight.values()].sort((a,b)=>b.date.localeCompare(a.date)),warnings:[...warnings],incomplete};
}

export function usableQuote(q,asOf){
  return q?.basis==='UNADJUSTED_CLOSE'&&q.unit==='VND'&&isIsoDay(q.date)&&q.date<=asOf&&
    days(asOf,q.date)<=7&&validAmount(q.price);
}

export function dividendRead(rows,symbol,quote,asOf=today()){
  const {events,warnings,incomplete}=dividendEvents(rows,symbol,asOf);
  const valid=usableQuote(quote,asOf),day=valid?quote.date:asOf;
  const cash=events.filter(e=>e.type==='DIVIDEND');
  const years=Array.from({length:5},(_,i)=>Number(asOf.slice(0,4))-1-i);
  const annual=years.map(year=>({year,observed:cash.some(e=>e.date.startsWith(year+'-')&&e.amount>0)}));
  const regular=!incomplete&&annual.slice(0,3).every(r=>r.observed);
  const recurring=!incomplete&&years.slice(0,3).every(year=>cash.some(e=>
    e.date.startsWith(year+'-')&&e.amount>0&&!specialCash(e)));
  const future=events.filter(e=>e.date>asOf&&e.type!=='KINDDIV');
  const next=future.at(-1);
  const upcoming=next?days(next.date,asOf):null;
  const pending=cash.filter(e=>e.date<=asOf&&e.paidOn&&e.paidOn>=asOf).sort((a,b)=>a.paidOn.localeCompare(b.paidOn));
  const from=historyStart(day,1);
  const trailing=cash.filter(e=>e.date>from&&e.date<=day);
  // A cash amount quoted on the old share count must be converted to
  // today's share unit. Issues on the same ex-date use the same old base.
  const issues=new Map();
  for(const e of events){
    if(e.type==='DIVIDEND'||e.date<=from||e.date>day)continue;
    issues.set(e.date,(issues.get(e.date)??0)+(e.amount>0?e.amount:NaN));
  }
  let total=0,special12=0;
  for(const e of trailing){
    let factor=1;
    for(const [date,pct] of issues)if(date>=e.date)factor*=1+pct/100;
    total+=(e.amount??NaN)/factor;
    if(specialCash(e))special12+=(e.amount??NaN)/factor;
  }
  const cash12=!incomplete&&validAmount(total)?total:null;
  const yieldPct=valid&&cash12!=null?cash12/quote.price*100:null;
  if(trailing.length&&!cash12)warnings.push('Chưa đủ số liệu quy đổi tiền trên mỗi cổ phiếu');
  if(!valid&&trailing.length)warnings.push('Thiếu giá đóng cửa gốc trong 7 ngày');
  return {symbol,events,annual,regular,recurring,special12:cash12?special12:null,next,upcoming,pending,day,cash12,yieldPct,
    stock:events.some(e=>e.type==='STOCKDIV'&&e.date>from),warnings,price:valid?quote.price:null};
}

export function dividendMatch(row,filter){
  const d=row.read;
  if(!row.symbol.includes(filter.query.trim().toUpperCase()))return false;
  if(filter.minYield>0&&!(d.yieldPct>=filter.minYield))return false;
  if(filter.minCash>0&&!(d.cash12>=filter.minCash))return false;
  if(filter.value&&!row.value)return false;
  if(filter.regular&&!d.regular)return false;
  if(filter.kind==='stock')return d.stock;
  if(filter.kind==='cash')return d.cash12>0;
  if(filter.kind==='soon')return d.upcoming!=null&&d.upcoming<=30;
  if(filter.kind==='pay')return !!d.pending.length;
  return true;
}

async function getEvents(symbols,asOf,options){
  const rows=[];
  let total,url,stamp;
  for(let page=1;page<=8;page++){
    const packet=await resource({action:'dividends',symbols:symbols.join(','),asOf,page:String(page)},options);
    if(page===1){total=packet.totalElements;url=packet.sourceUrl;stamp=packet.fetchedAt;}
    // Chỉ có đủ bằng chứng sau khi đã nhận cả trang cuối.
    stamp=Math.max(stamp,packet.fetchedAt);
    if(packet.currentPage!==page||packet.rejected||packet.totalElements!==total||
      packet.data.some(r=>!symbols.includes(r.code)))throw Error('Sai trang lịch cổ tức.');
    if(page>1){
      const previous=new Set(rows.map(r=>r.id).filter(Boolean));
      if(packet.data.some(r=>r.id&&previous.has(r.id)))throw Error('Trang cổ tức bị lặp.');
    }
    rows.push(...packet.data);
    if(packet.complete){
      if(total!=null&&total!==rows.length)throw Error('Thiếu sự kiện cổ tức.');
      return {rows,url,stamp};
    }
    if(!packet.data.length)break;
  }
  throw Error('Chưa tải đủ lịch cổ tức.');
}

export function priceDay(now=Date.now()){
  // Keep the same 15:00 close convention as the rest of Hold.
  return new Date(now-(CLOSE_HOUR_ICT-7)*3600000).toISOString().slice(0,10);
}
export async function loadDividends(symbols,companies,options,onBatch){
  const asOf=today(),closed=priceDay();
  const cutoff=isIsoDay(options.quoteDay)&&options.quoteDay<=closed&&days(asOf,options.quoteDay)<=7?options.quoteDay:closed;
  const list=[...new Set(symbols)].sort();
  for(let i=0;i<list.length;i+=50){
    options.signal.throwIfAborted();
    const part=list.slice(i,i+50);
    const {rows,url,stamp}=await getEvents(part,asOf,options);
    const updates={},missing=[];
    for(const s of part){
      const quote=companies[s]?.quote;
      const own=rows.filter(r=>r.code===s);
      updates[s]={rows:own,url,stamp,asOf,quote:usableQuote(quote,asOf)&&quote.date<=cutoff&&(!options.quoteDay||quote.date===options.quoteDay)?quote:null};
      if(!updates[s].quote&&own.some(e=>e.type==='DIVIDEND'&&e.effectiveDate>historyStart(asOf,1)))missing.push(s);
    }
    // No per-symbol quote fetch. Reuse Hold first, then only fill missing
    // prices for issuers with cash rights, in groups of up to 20.
    for(let j=0;j<missing.length;j+=20){
      const group=missing.slice(j,j+20);
      try{
        const p=await resource({action:'quote',asOf:cutoff,symbols:group.join(','),page:'1'},options);
        if(!p.complete||p.rejected)continue;
        for(const s of group){
          const sorted=p.data.filter(x=>x.code===s&&x.date<=cutoff).sort((a,b)=>b.date.localeCompare(a.date));
          const r=sorted[0];
          if(r&&sorted.every(x=>x.date!==r.date||x.close===r.close))
            updates[s].quote={basis:'UNADJUSTED_CLOSE',unit:'VND',date:r.date,price:r.close*1000};
        }
      }catch(error){
        if(options.signal.aborted||[400,401,403,404,429].includes(error.status))throw error;
        for(const s of group)updates[s].priceError=error.message;
      }
    }
    options.signal.throwIfAborted();
    await onBatch(updates);
  }
}
