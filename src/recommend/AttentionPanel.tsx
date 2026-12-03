import {useMemo,useState} from 'react';
import {fmt,price} from '../model';
import type {AttentionContext} from '../desk/attention-study';
import {DESK_ATTENTION_HASH} from '../workspace/ui-state';
import type {NewsPacket} from './attention-news';
import './attention.css';

const demandLabel:Record<AttentionContext['technical']['demand'],string>={
  FRESH:'Cầu mới xuất hiện', ACTIVE:'Đang theo dõi nhịp cầu', ALREADY_RAN:'Đã chạy', NO_SIGNAL:'Chưa thấy cầu mới',
  SUPPRESSED:'Thanh khoản dưới ngưỡng', INVALIDATED:'Đã mất mốc', NO_DATA:'Thiếu dữ liệu giá',
};
const zoneLabel:Record<AttentionContext['technical']['zone'],string>={IN_ZONE:'Giá trong vùng ticket',
  ABOVE_CAP:'Giá trên mức mua tối đa',BELOW_ZONE:'Giá dưới vùng ticket',NO_TICKET:'Chưa có vùng vào hợp lệ'};
const time=(t:number|null)=>t==null?'—':new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});

export function AttentionReadout({context}:{context:AttentionContext}) {
  const {technical,news}=context;
  return <div className="attention-readout">
    <p>{news.status==='LOW'?`Ít tin trên ${news.source}`:technical.quiet==='QUIET'?'Giao dịch trầm':null}
      {(news.status==='LOW'||technical.quiet==='QUIET')&&' · '}{demandLabel[technical.demand]} · {zoneLabel[technical.zone]}.</p>
    <p>{technical.reason}</p>
    <p>Phiên tín hiệu {technical.signalDay??'—'} · phiên giá {technical.asOf??'—'} · app đọc {time(technical.observedAt)}.</p>
    {technical.cap!=null&&<p>Vùng chờ {price(technical.entryLow)}–{price(technical.cap)} nghìn đồng · {technical.executionStatus==='READY'||technical.executionStatus==='PROBE'
      ?'Engine có trạng thái mua/thăm dò':'Chờ đủ điều kiện của engine'}.</p>}
    <details>
      <summary>Giá, thanh khoản, sức mạnh và độ phủ tin</summary>
      <p>Tín hiệu đủ nến từ {time(technical.knownAt)} · giá lấy lúc {time(technical.fetchedAt)}.</p>
      <p>GTGD trung vị 5 phiên liền trước / 20 phiên nền {technical.quietRatio==null?'—':`${fmt(technical.quietRatio,2)}×`}
        {' · '}{technical.liquidityBasis==='MATCHED'?'GTGD khớp lệnh':technical.liquidityBasis==='ESTIMATED'?'Ước lượng giá đóng × khối lượng':'thiếu GTGD'}.
        {' '}GTGD phiên tín hiệu / nền {technical.currentValueRatio==null?'—':`${fmt(technical.currentValueRatio,2)}×`}.</p>
      <p>GTGD20 trước tín hiệu {technical.priorAvgValue20==null?'—':`${fmt(technical.priorAvgValue20/1e9,2)} tỷ`} · GTGD20 gồm phiên tín hiệu {technical.avgValue20==null?'—':`${fmt(technical.avgValue20/1e9,2)} tỷ`}.</p>
      <p>RS 5 phiên {fmt(technical.relative5Pct,2)} đ.% · trước đó {fmt(technical.priorExcess5,2)} đ.%.
        {' '}Mốc {price(technical.trigger)} · cách mốc {fmt(technical.triggerDistancePct,2)}% · vô hiệu {price(technical.invalidation)} nghìn đồng · cách vô hiệu {fmt(technical.invalidationBufferPct,2)}%.</p>
      {technical.gates.length>0&&<ul>{technical.gates.slice(0,4).map((gate,i)=><li key={gate.id+i}>{gate.detail}</li>)}</ul>}
      <p>{news.from&&news.to?`${news.from} → ${news.to} · `:''}{news.covered}/{news.needed} phiên đủ phủ · {news.count==null?'chưa đếm được':`${news.count} bài ghi nhận được`} · {news.reason}</p>
      {news.percentile!=null&&<p>Phân vị {fmt(news.percentile,1)}% · {news.peers} mã · {news.group==='industry'?'cùng ngành':'cùng sàn'} và dải GTGD20.
        {' '}{news.trend==='FALLING'?'Ít xuất hiện hơn cửa sổ trước.':news.trend==='PERSISTENT_LOW'?'Ít xuất hiện qua hai cửa sổ có dữ liệu.':''}</p>}
      {news.articles.length>0&&<ul>{news.articles.map(item=><li key={item.id}>{item.publishedDate??time(item.publishedAt)} · thu {time(item.firstSeenAt)} · <a href={item.url} target="_blank" rel="noreferrer">{item.title} · Theo CafeF</a></li>)}</ul>}
    </details>
  </div>;
}

const filters=[['fresh','Mới xuất hiện phiên này'],['ran','Đã chạy'],['quiet','Giao dịch trầm'],['low','Ít tin đủ căn cứ'],['all','Toàn rổ']] as const;
type Filter=typeof filters[number][0];

export function AttentionPanel({context,source,studyError,mode,onOpen}:{context:ReadonlyMap<string,AttentionContext>;
  source:{packet:NewsPacket|null;error:string|null}|null;studyError:string;mode:'demo'|'live';onOpen?:(symbol:string)=>void}) {
  const [filter,setFilter]=useState<Filter>('fresh');
  const [query,setQuery]=useState('');
  const search=query.trim().toUpperCase();
  const rows=useMemo(()=>[...context.entries()].sort(([aName,a],[bName,b])=>
    Number(b.technical.zone==='IN_ZONE')-Number(a.technical.zone==='IN_ZONE')||aName.localeCompare(bName)),[context]);
  const shown=rows.filter(([symbol,row])=>search?symbol.includes(search):filter==='all'||filter==='fresh'&&row.technical.demand==='FRESH'||
    filter==='ran'&&(row.technical.demand==='ALREADY_RAN'||row.technical.zone==='ABOVE_CAP'&&row.technical.demand==='FRESH')||
    filter==='quiet'&&row.technical.quiet==='QUIET'||filter==='low'&&row.news.status==='LOW');
  const fresh=rows.filter(([,row])=>row.technical.demand==='FRESH');
  const inZone=fresh.filter(([,row])=>row.technical.zone==='IN_ZONE');
  const ready=inZone.filter(([,row])=>row.technical.executionStatus==='READY'||row.technical.executionStatus==='PROBE');
  const low=fresh.filter(([,row])=>row.news.status==='LOW');
  return <section className="session-plan-group attention-panel" aria-label="Ít tin và cầu mới">
    <div className="session-plan-section-title"><div><h3>Ít tin và cầu mới</h3>
      <p>{fresh.length} mã có cầu mới · {inZone.length} trong vùng ticket · {ready.length} đạt mua/thăm dò · {low.length} có thêm bằng chứng ít tin.</p></div>
      {mode==='live'&&<a className="button ghost" href={DESK_ATTENTION_HASH}>Hậu kiểm toàn rổ</a>}
    </div>
    {mode==='demo'?<p>Demo dùng giá mẫu. Nhật ký nghiên cứu chỉ thu trong chế độ giá thật.</p>:<p>
      {source?.error?`Chưa lấy được CafeF RSS · ${source.error}.`:source?.packet?`Theo ${source.packet.source} · kiểm tra ${time(source.packet.observedAt)}.`:'Đang kiểm tra nguồn tin biên tập.'}
      {' '}Nhãn ít tin cần 20 phiên có độ phủ liên tục trước tín hiệu. Tín hiệu giá–khối lượng vẫn hiển thị khi lịch sử tin thiếu.
    </p>}
    {!!source?.packet?.feeds.length&&<details><summary>Sức khỏe nguồn RSS</summary><ul>{source.packet.feeds.map(feed=>
      <li key={feed.id}>{feed.status==='ok'?'Đã đọc':feed.error??'Chưa đủ dữ liệu'} · {feed.itemCount} bài · kiểm tra {time(feed.observedAt)}. <a href={feed.url} target="_blank" rel="noreferrer">Theo CafeF · {feed.label}</a></li>)}</ul></details>}
    {studyError&&<p role="status">Chưa lưu được hậu kiểm toàn rổ · {studyError}</p>}
    <div className="session-plan-actions">
      {filters.map(([key,label])=><button key={key} type="button" className="button ghost" aria-pressed={filter===key&&!search} onClick={()=>{setFilter(key);setQuery('');}}>{label}</button>)}
      <label>Tra mã trong radar <input value={query} onChange={event=>setQuery(event.target.value)} placeholder="VTP, KLB…"/></label>
    </div>
    <p>{shown.length} mã trong bộ lọc{shown.length>30?' · dùng tra mã để xem ngoài 30 mã đầu':''}.</p>
    {shown.length?<div className="session-plan-grid">{shown.slice(0,30).map(([symbol,row])=><article key={symbol} className="session-plan-card">
      <header><button className="rc-ticker" type="button" onClick={()=>onOpen?.(symbol)}>{symbol}</button> · {price(row.technical.price)} nghìn đồng</header>
      <AttentionReadout context={row}/>
    </article>)}</div>:<p className="session-plan-muted">Hiện chưa có mã trong bộ lọc này. Tra mã để đọc riêng bằng chứng giá và độ phủ tin.</p>}
  </section>;
}
