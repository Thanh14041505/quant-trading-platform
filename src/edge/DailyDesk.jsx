import {useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,ChevronDown,ChevronUp,Clock3,Layers3,ScanLine} from 'lucide-react';
import {overviewMarket} from '../overview/market';
import {RoutePanels,RouteDetail} from './RoutePanels';
import {stages} from './exit-paths.mjs';
import {tagQuality} from './quality-history.mjs';
import {captureRoutes,reviewFrames} from './route-observations.mjs';
import {appendRecords,loadRecords} from '../desk/storage';
import {verifiedQuotes,warehouse} from '../overview/vault.mjs';
import {isStaleSession,vnDateFromUnix} from '../quant/dates';
import {sessionClose} from '../session-clock.mjs';
import {dailyRows,byHold,byShort} from './daily-board.mjs';
import {styles,terms} from './daily-study.mjs';
import {phaseNames} from './reversal-study.mjs';
import './daily-desk.css';

const count=n=>n.toLocaleString('vi-VN');
const num=x=>Number.isFinite(x)?count(Math.round(x)):'—';
const pct=x=>Number.isFinite(x)?x.toFixed(2).replace('.',',')+'%':'—';
const sign=x=>x>0?'up':x<0?'down':'';
const zone=z=>z?num(z.low)+' – '+num(z.high):'Chưa có vùng';
const sources=['Riêng mã','Cùng ngành','Toàn rổ'];
const role=r=>r.holdNow?'Chạm vùng tích sản':r.hold.ready?'Đạt ở bản xem lại':r.hold.kind==='low'?'Chất lượng gần đáy':
 r.hold.kind==='weak'?'Chưa đạt cơ bản':r.hold.kind==='missing'?'Thiếu cơ bản':'Chờ cấu trúc / giá';
const interval=r=>r.location.range?Math.round(r.location.range.position)+'% biên '+r.location.range.n/252+' năm':'Thiếu biên 2 năm';
const first=r=>r.ticket??r.best;
const filterNames={t:'T+ và đà tăng',hold:'Tích sản',low:'Chất lượng gần đáy',high:'Neo cao',signal:'Khớp kiểm định',all:'Tra cả rổ'};
const viewRows=(rows,key)=>rows.filter(r=>key==='all'||(key==='t'&&r.tier<7)||(key==='hold'&&r.hold.quality)||
 (key==='low'&&r.location.nearLow&&r.hold.quality)||(key==='high'&&r.location.high)||(key==='signal'&&r.trigger)||
 (key==='ticket'&&r.ticket)||(key==='touch'&&r.best?.touch)||(key==='accumulate'&&r.holdNow));
const thin=t=>t.n<12||t.blocks<4;
const horizons={60:'3 tháng',126:'6 tháng',252:'1 năm',504:'2 năm',756:'3 năm',trend:'Theo MA50'};
function PhaseReview({result}){
 const [phase,set]=useState(result.phase),[term,hold]=useState('252');
 const active=result.review.find(x=>x.phase===phase)??result.review[0];
 return <details className="ed-help">
  <summary>Kiểm định cả rổ · 7 họ T+ và 3 vị trí giá trong 5 pha</summary>
  <div className="ed-controls">{result.review.map(x=><button key={x.phase} aria-pressed={active.phase===x.phase}
   onClick={()=>set(x.phase)}>{phaseNames[x.phase]}{result.phase===x.phase?' · phiên chốt':''}</button>)}</div>
  <h4>T+ · Chọn cách mua và hạn bán trước từng đoạn</h4>
  <p>Chỉ tính lệnh ở đoạn tiếp sau khi chọn được cách vào và kỳ bán. “Bỏ qua” nghĩa là không có lệnh kiểm tra. Mỗi họ được đo trên cả rổ, chưa xét giá của mã hôm nay.</p>
  <table><thead><tr><th>Họ chiến thuật</th><th>Lệnh / cụm</th><th>Ròng</th><th>Phí ×2</th><th>Hơn chỉ số</th><th>Đoạn lãi</th><th>Qua kiểm định</th></tr></thead>
   <tbody>{active.families.map(t=><tr key={t.family}>
    <td>{t.title}</td><td>{t.fit.n} / {t.fit.blocks}</td><td className={sign(t.fit.net)}>{pct(t.fit.net)}</td>
    <td className={sign(t.fit.stress)}>{pct(t.fit.stress)}</td><td className={sign(t.fit.excess)}>{pct(t.fit.excess).replace('%',' đpt')}</td>
    <td>{t.positive}/3</td><td className={t.passed?'up':''}>{t.passed?styles[t.style]+' · T+'+t.h:!t.fit.n?'Bỏ qua':thin(t.fit)?'Mẫu mỏng':'Chưa đạt'}</td>
   </tr>)}</tbody></table>
  <h4>Hồi tại hỗ trợ · T+10 hay giữ dài?</h4>
  <div className="ed-controls">{Object.entries(horizons).map(([key,label])=><button key={key} aria-pressed={term===key} onClick={()=>hold(key)}>{label}</button>)}</div>
  <p>Tính riêng các lần hồi có cùng pha và vị trí trong biên dài hạn. Chỉ xét giá và thanh khoản, mua ở mở cửa kế tiếp. Hai cột ròng dùng cùng lần mua. Ba cột cuối chỉ tính cho cách giữ dài.</p>
  <table><thead><tr><th>Vị trí</th><th>Cặp / cụm</th><th>Ròng T+10</th><th>Ròng giữ</th><th>Trung vị</th><th>Bỏ lệnh tốt nhất</th><th>Tỷ lệ lãi</th></tr></thead>
   <tbody>{active.structure.map(({family,pairs})=>{
    const t=pairs.find(v=>String(v.term)===term);
    return <tr key={family}>
     <td>{{low:'Gần đáy',mid:'Giữa biên',high:'Neo cao'}[family]}</td>
     <td>{t.n} / {t.blocks}{thin(t)&&<small className="amber">Mẫu mỏng</small>}</td>
     {[t.short,t.long,t.median,t.trimmed].map((v,i)=><td key={i} className={sign(v)}>{pct(v)}</td>)}<td>{pct(t.won)}</td>
    </tr>;
   })}</tbody></table>
  <p>Mỗi cụm dài 20 phiên. Kỳ giữ có thể chồng nhau, nhiều mã cùng tăng trong một nhịp. Nếu trung bình cao nhưng trung vị thấp, hãy kiểm tra ảnh hưởng của lệnh tốt nhất. Chưa kiểm tra chất lượng doanh nghiệp tại ngày mua trong quá khứ.</p>
 </details>;
}
function PairTable({items,h,source}){
 return <div className="ed-pairs">
  <h4>So trên cùng lần mua · {sources[source]}</h4>
  <table><thead><tr><th>Giữ tiếp</th><th>Cặp / cụm</th><th>T+{h}</th><th>Giữ</th><th>Trung vị giữ</th></tr></thead>
   <tbody>{items.map(t=><tr key={t.term}><td>{t.term==='trend'?'Theo MA50':t.term+' phiên'}</td>
    <td className={thin(t)?'amber':''}>{t.n} / {t.blocks}</td><td className={sign(t.short)}>{pct(t.short)}</td><td className={sign(t.long)}>{pct(t.long)}</td><td className={sign(t.median)}>{pct(t.median)}</td></tr>)}</tbody>
  </table>
  <small>Giữ đến hạn, hoặc bán sau hai lần đóng dưới MA50, tối đa 252 phiên. Mỗi dòng chỉ tính các cặp đã đủ thời gian. Màu vàng khi dưới 12 cặp hoặc 4 cụm 20 phiên.</small>
 </div>;
}
function Proof({plan:p}){
 const s=p.study;
 if(!s)return <p>{p.eligible?'Chưa có kiểm định cho kế hoạch này.':'Cần vùng hợp lệ và đủ ngân sách để so cách mua.'}</p>;
 const risk=p.risk;
 return <>
  <p><b>{sources[s.level]} · cùng họ và pha</b> · Chọn trước rồi đo {s.fit.n} lệnh, ròng <b className={sign(s.fit.net)}>{pct(s.fit.net)}</b> · {s.positive}/3 đoạn dương.
   {p.term?' Kỳ đạt kiểm định T+'+p.term+'.':' Chưa đủ bằng chứng chọn kỳ giữ.'}</p>
  <p>{s.folds.map((f,i)=><span className="ed-stat" key={i}>Đoạn {i+1} · {f.style?styles[f.style]+' T+'+f.h+' · '+pct(f.net)+' / '+f.n+' lệnh':'Bỏ qua'}</span>)}</p>
  <p>{s.stats.map((t,i)=><span className="ed-stat" key={i}>{sources[i]} · T+10 mở trong vùng · {pct(t.net)} / {t.n} lệnh</span>)}</p>
  <div className="ed-compare">
   <div>
    <h4>Kỳ bán tối đa · ròng ngoài mẫu / số lệnh</h4>
    <table><thead><tr><th>Cách vào</th>{terms.map(h=><th key={h}>T+{h}</th>)}</tr></thead>
    <tbody>{Object.entries(styles).map(([key,label])=><tr key={key}><td>{label}</td>{s.grid.filter(t=>t.style===key).map(t=>
     <td key={t.h} className={sign(t.net)}>{pct(t.net)}<small>{t.n} lệnh</small></td>)}</tr>)}</tbody></table>
    <small>Giữ tối đa tới hạn, thoát trước nếu chạm SL hoặc TP khi được bán. Kỳ so sánh {s.h} phiên theo cách “{styles[s.style]}” {p.term?'đã qua lọc':'chỉ là đối chứng'}.</small>
    <h4>Chạm SL trước khi bán được</h4>
    <p>{risk?<>{pct(risk.rate)} · {risk.hit}/{risk.n} lệnh · {risk.blocks} cụm có khoảng cách từ trần vùng tới SL {risk.bucket==='tight'?'dưới':'từ'} 1 ATR.
     {risk.checked>0?' Dự báo trước các đoạn '+pct(risk.expected)+', thực tế '+pct(risk.observed)+' trên '+risk.checked+' lệnh.':' Chưa đủ lịch sử để đối chiếu dự báo.'}</>:'Chưa đủ 12 lệnh thuộc ít nhất 4 cụm 20 phiên có khoảng cách tới SL tương tự.'}</p>
   </div>
   <PairTable items={s.paired} source={s.level} h={s.h}/>
  </div>
 </>;
}
function Detail({r,ready,onOpen,routes}){
 const {hold:h,location:L}=r;
 return <section className="ed-detail" aria-label={'Luận điểm '+r.symbol}>
  <div className="ed-line"><h3>{r.symbol} · {r.industry||'Thiếu ngành'} · {num(r.price)} đ</h3>
   {ready?.has(r.symbol)&&<button onClick={()=>onOpen(r.symbol)}>Mở hồ sơ {r.symbol} <ArrowUpRight size={14}/></button>}
   <a href={'#opportunities?symbol='+r.symbol}>Đối chiếu các cổng mua ↗</a>
  </div>
  <div className="ed-ranges">{L.ranges.map((range,i)=><div key={i}>
   <b>{i+1} năm · {range?pct(range.position):'Thiếu nến'}</b>
   {range&&<><div className="ed-track"><i style={{left:range.position+'%'}}/></div>
    <small>{num(range.low)} – {num(range.high)} đ · cách đỉnh {pct(100*(r.price/range.high-1))}</small></>}
  </div>)}</div>
  <p>20 phiên {pct(L.change20)} · GTGD20 ước tính {(L.value/1e9).toFixed(2)} tỷ · {L.momentum?'Còn đà trên MA20 tăng':'Chưa xác nhận đà tăng'}.</p>
  <RouteDetail r={r} routes={routes}/>
  <h4>T+ · {r.shortLabel}</h4>
  <p>Scanner · {r.ticket?'Vùng '+zone(r.ticket.zone)+' đ · SL '+num(r.ticket.stop)+' · TP1 '+num(r.ticket.target)+' · '+r.ticket.shares+' cp':
   r.scan||'Chưa đối chiếu được vé cùng phiên.'}</p>
  {r.ticket&&<p>{r.ticket.term?'Giới hạn theo vé T+'+r.ticket.term:'Vé chưa ấn định kỳ giữ'} · {r.ticket.risk?
   'Từ trần vùng mua, '+r.ticket.risk.hit+'/'+r.ticket.risk.n+' cửa sổ giá của riêng mã giảm tới SL trước T+3 ('+pct(r.ticket.risk.rate)+'). Tính trên mọi phiên, kể cả khi không có tín hiệu.':
   'Thiếu 120 cửa sổ giá hợp lệ để đo rủi ro riêng mã.'}</p>}
  {!r.plans.length&&<p>Chưa có thiết lập thuộc 7 họ. {L.high?'Giá ở vùng cao, chờ kiểm định hỗ trợ và kiểm tra lại dư địa đến cản.':'Theo dõi khi xuất hiện tín hiệu mới.'}</p>}
  {r.plans.map((p,i)=><details key={p.family+String(p.delayed)} open={i===0}>
   <summary>{p.title} · {p.ids.join(' / ')} · {p.delayed?'Báo '+p.origin+', đã xác nhận thêm':styles[p.method]} · {zone(p.zone)}</summary>
   <p>SL {num(p.stop)} · TP {num(p.target)} · R:R ròng {p.rr?.toFixed(2)??'—'} · {p.eligible?num(p.shares)+' cp thử':'Chưa phân bổ'} · {p.need.join(' · ')||'Đủ điều kiện theo dõi'}</p>
   <Proof plan={p}/>
  </details>)}
  <h4>Tích sản · {role(r)}</h4>
  {h.metric&&<p>{h.qualityText} · ROE {pct(h.roe!=null?100*h.roe:null)} · {h.metric.toUpperCase()} / {h.reference} {h.ratio?.toFixed(2)} lần · {h.date}</p>}
  {h.basis&&<p>{h.basis} · {zone(h.zone)} · vô hiệu {num(h.stop)} đ · {h.thesis}.</p>}
  <p className={h.ready?'up':'amber'}>{h.gaps.join(' · ')||'Đã chạm vùng và có xác nhận. Kiểm tra lại báo cáo và giá mở cửa trước khi giải ngân từng phần.'}</p>
  {h.review&&<small>Đối chiếu bộ lọc Hold hiện hành · {h.review}</small>}
  {r.structure&&<details><summary>Giữ dài hay bán T+10 khi cấu trúc tương tự?</summary>
   <p>Cùng pha và nhóm vị trí trong biên nhiều năm, đã có nến hồi tại hỗ trợ. Đo bằng giá, không giả định doanh nghiệp đã có chất lượng như hôm nay. Mua mở cửa kế tiếp. T+10 ở đây bán theo thời gian.</p>
   <PairTable items={r.structure.paired} source={r.structure.level} h={10}/>
  </details>}
 </section>;
}

function Shelf({items,hold,select}){
 return <div className={'ed-shelf '+(hold?'ed-long':'ed-short')}>
  <h3>{hold?<Layers3 size={16}/>:<Clock3 size={16}/>} {hold?'Tích sản theo cấu trúc':'Thăm dò T+'}</h3>
  {items.length===0&&<p>{hold?'Chưa có mã qua kiểm tra chất lượng. Mở Tra cả rổ để xem dữ liệu còn thiếu.':'Chưa có mã chạm vùng. Tra cả rổ để xem điều kiện.'}</p>}
  {items.map(r=>{
   const p=first(r),h=r.hold;
   return <button key={r.symbol} onClick={()=>select(r.symbol)}>
    <b>{r.symbol}<small>{num(r.price)}</small></b>
    <span>{hold?role(r):r.shortLabel}<small>{hold?interval(r):r.ticket?'Theo vé Scanner':r.best?.title??'Đợi tín hiệu'}</small></span>
    <span>{hold?zone(h.zone):zone(p?.zone)}<small>{hold?h.gaps[0]||'Vô hiệu '+num(h.stop):r.ticket?'SL '+num(p.stop)+' · TP '+num(p.target):
     r.best?.term?'Tối đa T+'+r.best.term:r.best?.need[0]||'Chờ xác nhận'}</small></span>
   </button>;
  })}
 </div>;
}

export function EntryBoard({rows,result,input,offline,ready,onOpen,demo,stale,status,compact=false,quality=[],book={items:[],message:'Bản ngoại tuyến không đọc sổ quan sát trên máy.'}}){
 const [view,show]=useState(''),[query,find]=useState(''),[industry,sector]=useState(''),[selected,focus]=useState(''),[only,touch]=useState(false);
 const short=[...rows].sort(byShort),long=[...rows].sort(byHold);
 const low=long.filter(r=>r.hold.quality&&r.location.nearLow);
 const shortlist=short.filter(r=>r.tier<=5).slice(0,3);
 const holdings=long.filter(r=>r.hold.quality).slice(0,3);
 const opened=rows.find(r=>r.symbol===selected);
 const names=query.trim().toUpperCase().split(/[ ,]+/).filter(Boolean);
 const isLong=['hold','low','accumulate'].includes(view);
 const source=isLong?long:short;
 const filtered=viewRows(source,view).filter(r=>(!industry||r.industry===industry)&&(!names.length||names.some(n=>r.symbol.includes(n)))&&
  (!only||(isLong?r.holdNow:r.ticket||r.best?.touch)));
 const choose=k=>{show(k);find('');sector('');touch(false);focus('');};
 function peek(symbol){choose('all');find(symbol);focus(symbol);}
 const countOf=key=>viewRows(rows,key).length;
 return <section className="entry-desk" aria-label="Điểm vào cuối phiên">
  <div className="ed-line">
   <h2><ScanLine size={20}/> Điểm vào cuối phiên</h2>
   <span>{result.day} · {phaseNames[result.phase]} · {rows.length} mã{demo?' · Demo':stale?' · Xem lại':''}</span>
   <button className="ed-toggle" onClick={()=>choose(view?'':'all')}>{view?'Thu gọn':'Tra cả rổ'} {view?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button>
  </div>
  <div className="ed-kpis">
   <button aria-pressed={view==='ticket'} onClick={()=>choose('ticket')}>Vé Scanner trong vùng <b>{rows.filter(r=>r.ticket).length}</b></button>
   <button aria-pressed={view==='touch'} onClick={()=>choose('touch')}>Chạm vùng T+ thử <b>{rows.filter(r=>r.best?.touch).length}</b></button>
   <button aria-pressed={view==='accumulate'} onClick={()=>choose('accumulate')}>Chạm vùng tích sản <b>{rows.filter(r=>r.holdNow).length}</b></button>
   <button aria-pressed={view==='low'} onClick={()=>choose('low')}>Chất lượng gần đáy <b>{low.length}</b></button>
  </div>
  {!view&&compact&&<div className="ed-controls">
   {short.filter(r=>r.ticket||r.trigger).slice(0,5).map(r=><button key={r.symbol} onClick={()=>peek(r.symbol)}>{r.symbol} · {r.shortLabel}</button>)}
   <button onClick={()=>choose('signal')}>Khớp kiểm định · {countOf('signal')}</button>
  </div>}
  {!view&&!compact&&<div className="ed-picks"><Shelf items={shortlist} select={peek}/><Shelf items={holdings} select={peek} hold/></div>}
  <div className="ed-foot">{status} · {rows.filter(r=>r.trigger).length} mã khớp kiểm định và chạm vùng. {demo||stale?'Chỉ xem lại, không kích hoạt.':'Kế hoạch thử độc lập với vé Scanner.'}</div>
  {!compact&&<RoutePanels input={input} offline={offline} rows={rows} result={result} quality={quality} book={book} open={peek}/>}
  {view&&<>
   <div className="ed-controls">
    {Object.entries(filterNames).map(([k,label])=><button key={k} aria-pressed={view===k} onClick={()=>choose(k)}>{label} · {countOf(k)}</button>)}
    <select aria-label="Ngành cần xem" value={industry} onChange={e=>{sector(e.target.value);focus('');}}><option value="">Mọi ngành</option>
     {[...new Set(rows.map(r=>r.industry).filter(Boolean))].sort().map(name=><option key={name}>{name}</option>)}</select>
    <input aria-label="Mã cần xem" placeholder="MSB, ABB, AAS" value={query} onChange={e=>{find(e.target.value);focus('');}}/>
    <label><input type="checkbox" checked={only} onChange={e=>{touch(e.target.checked);focus('');}}/> Chỉ chạm vùng {isLong?'tích sản':'T+'}</label>
   </div>
   <div className="ed-scroll">
    <table aria-label="Đối chiếu T+ và tích sản"><thead><tr>
     <th>Mã / vị trí</th><th>T+ / kỳ giữ</th><th>Vùng · SL · TP</th><th>SL trước T+3</th><th>Tích sản</th><th>Điều kiện còn thiếu</th>
    </tr></thead><tbody>{filtered.map(r=>{
     const p=first(r),h=r.hold;
     return <tr key={r.symbol} className={r===opened?'ed-selected':''}>
      <td><button aria-label={'Xem điểm vào '+r.symbol} onClick={()=>focus(r.symbol)}>{r.symbol}</button> {num(r.price)}<small>{interval(r)}</small><small className="ed-stage">{stages[r.stage?.key]}</small></td>
      <td><b className={r.ticket||r.trigger?'up':''}>{r.shortLabel}</b><small>{r.ticket?'Theo vé Scanner':r.best?.title}</small>
       <small>{p?.term?'Tối đa T+'+p.term:'Chưa chọn kỳ giữ'}</small></td>
      <td>{zone(p?.zone)}<small>SL {num(p?.stop)} · TP {num(p?.target)}</small></td>
      <td>{pct(p?.risk?.rate)}<small>{p?.risk?r.ticket?'Riêng mã · '+p.risk.n+' cửa sổ':sources[r.best.study.level]+' · '+r.best.risk.n+' lệnh':'Chưa đủ mẫu tương ứng'}</small></td>
      <td><b className={r.holdNow?'up':''}>{role(r)}</b><small>{h.quality?zone(h.zone):r.industry}</small></td>
      <td><small>{!r.ticket&&r.best?.need[0]}</small><small>{h.gaps[0]}</small></td>
     </tr>;
    })}</tbody></table>
    {!filtered.length&&<p>Chưa có mã thỏa bộ lọc. Có thể xem cả rổ để kiểm tra từng mã.</p>}
   </div>
   {opened&&<Detail key={opened.symbol} r={opened} routes={result.routes} ready={ready} onOpen={onOpen}/>}
  </>}
  {!compact&&result.review&&<PhaseReview result={result}/>}
  <details className="ed-help"><summary>Đọc tín hiệu, điều kiện và giới hạn</summary>
   <p>Đơn vị đồng. Dùng nến ngày đã chốt. Vị trí từ 0 đến 100% trong biên 756 phiên, dùng 504 khi thiếu. Gần đáy ≤25%, neo cao ≥80%. Đạt chất lượng theo ngành vẫn cần dư địa định giá, động lượng kinh doanh, nền và tín hiệu xác nhận. Hỗ trợ thấp dùng đáy 20 phiên trước. Vùng theo xu hướng dùng MA20, cần giữ MA20 tuần và tháng.</p>
   <p>Mua thử ở phiên kế trong vùng, hoặc mở cao rồi lùi qua biên trên một bước giá. Cách thứ ba chờ xác nhận thêm một phiên rồi vào mở cửa sau đó. Không đuổi giá. Cùng nến chạm SL và TP thì tính SL trước. Chạm SL trước T+3 phải chờ lần mở cửa bán được, hoãn khi khóa sàn.</p>
   <p>Ba đoạn kiểm tra từ {result.validation.join(' · ')}. Chọn cách vào và hạn thoát theo kết quả trước từng đoạn. Cần 12 lệnh, 4 cụm 20 phiên, hơn chỉ số, còn dương khi bỏ lệnh tốt nhất và khi gấp đôi chi phí. Ưu tiên mã, ngành gồm cả mã, rồi cả rổ cùng họ và pha. Cần đạt khi chọn trước, lãi ở ít nhất 2 đoạn và cách đang chọn cũng đạt ngoài mẫu. Chỉ cảnh báo khớp khi tỷ lệ chạm SL trước T+3 có đủ mẫu và dưới 40%.</p>
   <p>Mỗi lệnh trọng số bằng nhau, chưa giới hạn vốn chung. Các kỳ dài có thể chồng nhau. Rổ và ngành hiện tại có thiên lệch sống sót. Không lấy lịch sử của họ gán cho vé khác. Chỉ Scanner cấp vé.</p>
   {!!result.issues.length&&<small>Thiếu dữ liệu · {result.issues.join(' · ')}</small>}
  </details>
 </section>;
}

export default function DailyDesk({feeds,scope,membership,settings,demo,research,ready,onOpen,visible,compact,paused}){
 const input=useMemo(()=>{
  const {quotes:raw,benchmark:index,asOf:day}=overviewMarket(feeds,scope,membership,demo);
  const quotes=demo?raw:verifiedQuotes(raw,feeds).included.filter(q=>feeds[q.symbol]?.unit==='VND');
  if(!quotes.length||index.length<61||!demo&&feeds.VNINDEX?.priceBasis!=='INDEX_RAW')return null;
  return {quotes,index,settings,demo,day};
 },[feeds,scope,membership,settings,demo]);
 const [state,set]=useState({}),[retry,again]=useState(0);
 useEffect(()=>{
  if(!input)return;
  let active=true;
  const worker=new Worker(new URL('./daily.worker.js',import.meta.url),{type:'module'});
  set({input});
  worker.onmessage=({data})=>{if(active)set(v=>({...v,...data}));};
  worker.onerror=()=>{if(active)set({input,error:'Không mở được bộ tính điểm vào.'});};
  worker.postMessage(input);
  return ()=>{active=false;worker.terminate();};
 },[input,retry]);
 const fresh=state.input===input,data=fresh&&(state.result??state.preview);
 const {report,scope:companyScope,hydrated,financials,missing}=research;
 const stale=!!input&&!demo&&(paused||!report||report.provisional||report.asOf!==input.day||
  !report.decisionRun||isStaleSession(input.index.at(-1).time)||Date.now()<sessionClose(input.day));
 const loaded=companyScope===hydrated;
 const rows=useMemo(()=>data?dailyRows(data,{settings,demo,stale,quotes:input.quotes,run:report?.decisionRun,horizons:report?.horizonRecords,
  financials:loaded?financials:{},missing:loaded?missing:{}}):[],[data,input,settings,demo,stale,report,financials,missing,loaded]);
 const quality=useMemo(()=>data&&!data.quick?tagQuality(data.recoveries,loaded&&!demo?research.companies:{}):[],
  [demo,data,research.companies,loaded]);
 const [history,record]=useState({});
 const run=report?.decisionRun;
 useEffect(()=>{
  if(!input||!data||data.quick||demo)return;
  let active=true;
  async function refresh(){
   let message='Xem lại các lần quét đã lưu.';
   try{
    if(!stale&&loaded){
     const entries=captureRoutes({data,rows,run,quotes:input.quotes,index:input.index,feeds,settings,stale,demo});
     if(entries.length){
      const n=await appendRecords(warehouse,entries);
      message=n?'Đã ghi '+n+' quan sát mới.':'Đã có quan sát, giữ nguyên lần đầu.';
     }else message='Chưa có điểm mới đủ điều kiện lưu trong ngày.';
    }
    const frames=await loadRecords(warehouse);
    if(active)record({input,message,items:reviewFrames(frames,input.quotes,input.index)});
   }catch(e){if(active)record({input,message:'Chưa đọc hoặc lưu được quan sát · '+String(e),items:[]});}
  }
  void refresh();
  return ()=>{active=false;};
 },[input,rows,data,run,settings,feeds,demo,loaded,stale]);
 const book=demo?{items:[],message:'Demo không ghi nhận hoặc đọc dữ liệu thật.'}:
   history.input===input?history:{items:[],message:'Chờ kiểm định và đọc kho cuối phiên.'};
 if(!visible)return null;
 if(!input)return <p className="ed-message">Điểm vào cần giá điều chỉnh và lịch VNINDEX đã chốt.</p>;
 if(fresh&&state.error)return <p className="ed-message">{state.error} <button onClick={()=>again(retry+1)}>Thử lại</button></p>;
 if(!data)return <p className="ed-message" role="status">Đang tìm điểm vào T+ và tích sản trên {input.quotes.length} mã…</p>;
 const status=(data.quick?'Kiểm định '+(state.done??0)+'/'+data.total+' mã':state.cached?'Đã đọc kiểm định':state.saved===false?'Không lưu được trên máy':
  state.saved?'Đã lưu kiểm định':'Đã tính kiểm định')+' · '+(demo?'Demo':loaded?rows.filter(r=>r.hold.kind!=='missing').length+' mã có định giá':'Đang đọc cơ bản');
 return <EntryBoard key={data.day+String(demo)} {...{input,rows,ready,onOpen,demo,stale,status,compact,quality,book}} result={data}/>;
}
