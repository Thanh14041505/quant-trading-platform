import {useMemo,useState} from 'react';
import {REGIMES} from '../overview/regime-lab';
import {ranking,phaseWatch,windows,durations} from './phase-leaders.mjs';
import {hasTicket} from './priorities.mjs';
import {pct,tone,phases} from './RadarStudy.jsx';
import './phase.css';

const orders={robust:'Bền qua nhiều đợt',prob:'Dễ tăng nhất',net:'Tăng mạnh nhất',excess:'Hơn VNINDEX'};
const prob=x=>Number.isFinite(x)?x.toFixed(1)+'%':'—';
const delta=x=>pct(x,' đpt');

function Check({check,dates,sector,h}){
 const s=check.stats;
 const ok=s?.enough&&(h<60||s.independent.net>0&&s.independent.excess>0)&&s.net>0&&s.excess>0&&s.heavy>0&&s.without>0;
 return <details className="ph-audit">
 <summary>Chọn trước {sector?'3 ngành':'5 mã'} · {s?<>{s.episodes} đợt · ròng {pct(s.net)} · hơn rổ {delta(s.excess)}</>:'Chưa có lượt đủ điều kiện'}
  <b className={ok?'good':'risk'}>{ok?'Qua đối chứng trong mẫu thử':'Chưa xác nhận lợi thế'}</b></summary>
 <p>Đầu mỗi đoạn, khóa tối đa {sector?'3 ngành':'5 mã'} theo độ bền từ các lượt đã thoát. Chỉ đo ngày có khớp ở đoạn kế, so với mọi {sector?'ngành':'mã'} đủ điều kiện cùng ngày. Giữ nguyên khi lọc bảng. Các ngày trong một đợt có thể chồng lấn. {h>=60&&<>Xếp đoạn theo ngày tín hiệu, có thể bán ở đoạn sau. Chỉ tính lượt đã kết thúc đến phiên chốt. Có {s?.independent.n??0} kỳ tách rời, ròng {pct(s?.independent.net)}, hơn rổ {delta(s?.independent.excess)}.</>}</p>
 {check.folds.map(({stats:t,picks},i)=><p key={dates[i]}><b>Từ {dates[i]}</b> · {picks.join(' · ')||'Không chọn'} · {t?<>{t.days} ngày · {t.episodes} đợt · ròng {pct(t.net)} · hơn rổ {delta(t.excess)}</>:'Chưa có mẫu khớp'}</p>)}
 </details>;
}

function Retention({s}){
 if(!s?.stayed)return null;
 return <small className={!s.stayed.n||s.stayed.net<=0?'risk':''}>{s.stayed.n?
  'Giữ nguyên pha '+pct(s.stayed.net)+' · '+s.stayed.n+'/'+s.days+' ngày':'Mọi lượt đều đổi pha'}</small>;
}

function Detail({s,h}){
 if(!s)return <>Chưa có lượt</>;
 const why=[h>=60&&s.independent.n<5&&'Dưới 5 kỳ tách rời',h>=60&&s.independent.net<=0&&'Kỳ tách rời chưa lãi',h>=60&&s.independent.excess<=0&&'Kỳ tách rời chưa vượt chỉ số',!s.enough&&'Mẫu ít',s.prob<=50&&'Tỷ lệ lãi ≤50%',s.median<=0&&'Trung vị không dương',
  s.without<=0&&'Phụ thuộc đợt tốt nhất',s.heavy<=0&&'Không chịu phí đôi',s.excess<=0&&'Chưa vượt chỉ số'].filter(Boolean);
 return <>
 <Retention s={s}/>
 <details>
 <summary className={s.pass?'good':s.enough?'':'risk'}>{s.pass?'Qua lọc lịch sử':why[0]}</summary>
 {why.length>1&&<small>{why.slice(1).join(' · ')}</small>}
 <small>Kỳ tách rời · ròng {pct(s.independent.net)} · so chỉ số {delta(s.independent.excess)}</small>
 <small>Phí đôi {pct(s.heavy)} · đợt xấu nhất {pct(s.worst)}</small>
 <small>Có đổi pha · {pct(s.stayed.changed)}</small>
 </details></>;
}

function Matrix({rows,sector,state,select,data,scope,inspect}){
 const cells=phases.map(k=>new Map((sector?data[k].sectors:data[k].stocks).map(r=>[r.name,r.stats])));
 return <div className="radar-scroll"><table className="ph-compare" aria-label="Đối chiếu 5 pha">
  <thead><tr><th>{sector?'Ngành':'Mã'}</th>{phases.map(k=><th key={k}><button aria-pressed={k===state} onClick={()=>select(k)}>{REGIMES[k]}</button></th>)}</tr></thead>
  <tbody>{rows.map(r=><tr key={r.name}>
   <td><button onClick={()=>sector?scope(false,r.name):inspect(r.name)}>{r.name}</button><small>{r.industry}</small></td>
   {cells.map((map,i)=>{
    const s=map.get(r.name);
    return <td key={phases[i]} className={s?.pass?'ph-pass':s?.enough&&s.net<0?'ph-loss':''}>
     {s?<><b className={tone(s.net)}>{pct(s.net)}</b> · {prob(s.prob)} kỳ lãi
      <small>So chỉ số {delta(s.excess)}</small><small>{s.episodes} đợt · {s.days} ngày · {s.independent.n} kỳ tách rời · {s.pass?'Đạt':s.enough?'Chưa đạt':'Mẫu ít'}</small></>:'—'}
    </td>;
   })}
  </tr>)}</tbody>
 </table></div>;
}

export default function PhaseBoard({report,choose,book,stale}){
 const phase=report.phase;
 const [state,select]=useState(report.current),[h,hold]=useState(10),[order,sort]=useState('robust');
 const [sector,show]=useState(true),[industry,group]=useState(''),[query,search]=useState('');
 const [only,filter]=useState(false),[live,signal]=useState(false),[matrix,compare]=useState(false);
 const data=phase.horizons[h],current=state===report.current&&!stale,grouped=data[state];
 const ready=useMemo(()=>stale?[]:phaseWatch(phase,report,h),[phase,report,h,stale]);
 const watch=new Map(ready.map(t=>[t.name,t.stock]));
 const stocks=new Map(report.stocks.map(p=>[p.symbol,p]));
 const orderBy=(a,b)=>ranking(a,b,order);
 const members=new Map();
 for(const r of [...grouped.stocks].sort(orderBy)){
  if(!members.has(r.industry))members.set(r.industry,[]);
  members.get(r.industry).push(r);
 }
 const eligible=r=>sector?members.get(r.name)?.some(t=>watch.has(t.name)):watch.has(r.name);
 const rows=(sector?grouped.sectors:grouped.stocks).filter(r=>
  (sector||!industry||r.industry===industry)&&r.name.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))&&
  (!only||r.stats?.pass)&&(!live||!current||eligible(r))).sort(orderBy);
 const check=sector?grouped.sectorCheck:grouped.stockCheck;
 function scope(asSector,groupName=''){
  show(asSector);compare(false);group(groupName);search('');filter(false);signal(false);
 }
 function inspect(symbol){
  scope(false);search(symbol);
 }
 return <section className="ph-board" aria-label="Ngành và mã theo pha">
  <div className="rd-tools"><h3>Ngành và mã trong 5 trạng thái thị trường</h3>
  <button className="ph-jump" onClick={()=>window.dispatchEvent(new CustomEvent('ql-cycle',{detail:{h,state}}))}>So cách thoát khi đổi pha {h<60?'(60 phiên)':''} ↗</button></div>
  <div className="hz-switch ph-hold">{windows.map(k=><button key={k} aria-pressed={k===h} onClick={()=>hold(k)}>Giữ {k} phiên<small>{durations[k]||'Ngắn hạn'}</small></button>)}</div>
  {h>=60&&<p className="ph-limit">Lọc thêm ít nhất 5 kỳ tách rời có bình quân ròng dương và vượt VNINDEX. {grouped.stocks.every(r=>!r.stats?.enough)&&<b>Chưa đủ mẫu cho mã nào trong pha này. Chỉ xem mô tả.</b>} Tỷ suất cả kỳ, chưa quy đổi năm.</p>}
  <p>Đo từ mở cửa phiên kế đến mở cửa T+{h}, kể cả khi thị trường đổi pha. Tính mọi ngày đủ điều kiện, độc lập với tín hiệu vào. Mỗi đợt liên tục có trọng số bằng nhau.</p>
  <div className="ph-map">{phases.map(k=>{
   const leaders=data[k].sectors.filter(r=>r.stats?.pass).sort(orderBy);
   const codes=data[k].stocks.filter(r=>r.stats?.pass).sort(orderBy);
   return <button key={k} aria-pressed={k===state} onClick={()=>{select(k);signal(false);}} data-phase={k}>
    <b>{REGIMES[k]}{k===phase.current?' · phiên chốt':''}</b>
    <span>{leaders[0]?.name??'Chưa có ngành đạt'}</span>
    <strong>{leaders.length?pct(leaders[0].stats.net)+' · '+prob(leaders[0].stats.prob)+' kỳ lãi':'—'}</strong>
    <small>{leaders.length} ngành · {codes.length} mã qua lọc</small>
    <span>{codes.slice(0,3).map(r=>r.name).join(' · ')||'Chưa có mã đạt'}</span>
   </button>;
  })}</div>
  {current?<div className="ph-live"><b>{REGIMES[state]} từ {phase.since} · {ready.length} mã qua lọc và đang báo</b>
   <p>Ưu tiên xem tối đa 5 mã bền qua các đợt, có tín hiệu vào, đủ giá và thanh khoản, không có cảnh báo. Chọn mã để xem lý do. “Giữ nguyên pha” chỉ đo những lượt thị trường không đổi pha đến trước lúc bán. Chỉ Scanner cấp vé.</p>
   {ready.slice(0,5).map(t=><button key={t.name} onClick={()=>inspect(t.name)}><b>{t.name}</b> {t.industry||'Chưa rõ ngành'}<small>
    {prob(t.stats.prob)} kỳ lãi · ròng {pct(t.stats.net)} · {t.stock.latest.ids[0]}</small>
    <Retention s={t.stats}/><small>{!book?'Chưa đối chiếu Scanner':hasTicket(book.profiles.get(t.name))?'Có vé Scanner':'Chỉ theo dõi'}</small></button>)}
   {!ready.length&&<small>Không có mã đủ cả lịch sử và tín hiệu phiên chốt.</small>}
  </div>:<p className="walk-note">{stale?'Dữ liệu đã cũ.':'Phiên '+phase.day+' là '+REGIMES[report.current]+'.'} Đang xem lịch sử {REGIMES[state]}, không gắn tín hiệu phiên chốt.</p>}
  <div className="ql-line">
   <div className="hz-switch"><button aria-pressed={sector} onClick={()=>scope(true)}>Xếp ngành</button><button aria-pressed={!sector} onClick={()=>scope(false)}>Xếp mã</button></div>
   <label>Tiêu chí xếp<select value={order} onChange={e=>sort(e.target.value)}>{Object.entries(orders).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   {!sector&&<label>Ngành của mã<select value={industry} onChange={e=>{group(e.target.value);search('');}}><option value="">Toàn rổ</option>
    {grouped.sectors.map(g=>g.name).sort((a,b)=>a.localeCompare(b,'vi')).map(g=><option key={g}>{g}</option>)}</select></label>}
   <label>{sector?'Tìm ngành':'Tìm mã trong pha'}<input value={query} onChange={e=>search(e.target.value)}/></label>
   <label><input type="checkbox" checked={only} onChange={e=>filter(e.target.checked)}/>Qua lọc lịch sử</label>
   {current&&<label><input type="checkbox" checked={live} onChange={e=>signal(e.target.checked)}/>Có mã đang theo dõi</label>}
  </div>
  <div className="hz-switch">
   <button aria-pressed={!matrix} onClick={()=>compare(false)}>Chi tiết {REGIMES[state]}</button>
   <button aria-pressed={matrix} onClick={()=>compare(true)}>So đồng thời 5 pha</button>
  </div>
  <Check {...{check,sector,h}} dates={phase.dates}/>
  <p>{REGIMES[state]} · {rows.length} {sector?'ngành':'mã'} · {orders[order]}. {sector?'Chọn ngành để xem mọi mã trong nhóm. Mã dẫn có thể khác nhóm được theo dõi hôm nay.':'Mở đánh giá để xem cả những lần đổi pha.'} Mẫu dưới 5 đợt hoặc 20 ngày xếp cuối.</p>
  {!rows.length?<p>Không có kết quả theo bộ lọc.</p>:matrix?<Matrix {...{rows,sector,state,data,scope,inspect}} select={k=>{select(k);signal(false);}}/>:<div className="radar-scroll"><table aria-label={sector?'Sức mạnh ngành':'Sức mạnh từng mã'}>
  <thead><tr><th>{sector?'Ngành · mã dẫn':'Mã · ngành'}</th><th>Đợt · ngày</th><th>Kỳ có lãi</th><th>Ròng</th><th>Hơn VNINDEX</th><th>Trung vị đợt</th><th>Bỏ đợt tốt nhất</th><th>Đánh giá</th></tr></thead>
  <tbody>{rows.map(({name,industry:label,stats:s})=>{
   const list=sector?members.get(name)??[]:[],stock=stocks.get(name);
   const picks=list.filter(t=>t.stats?.pass),active=list.filter(t=>watch.has(t.name));
   return <tr key={name}>
    <td>{sector?<><button onClick={()=>scope(false,name)}>{name}</button>
     <small>{picks.length?'Dẫn · '+picks.slice(0,3).map(t=>t.name).join(' · '):'Chưa có mã qua lọc'}</small>
     {current&&active.length>0&&<small className="good">Đang báo · {active.map(t=>t.name).join(' · ')}</small>}</>:
     <>{report.pending?<b>{name}</b>:<button onClick={()=>choose(stock,state)}>{name}</button>} {label}
      {current&&stock&&<small className={watch.has(name)?'good':''}>{stock.latest.ids.join(' · ')||'Chưa báo'}</small>}
      {current&&stock&&<small className="risk">{stock.latest.warnings.join(' · ')||(!(stock.avgValue20>=phase.floor&&stock.price>=phase.minPrice)?'Thiếu giá hoặc thanh khoản':'')}</small>}</>}</td>
    <td>{s?s.episodes+' · '+s.days:'—'}{s&&<small className={h>=60&&s.independent.n<5?'risk':''}>{s.independent.n} kỳ tách rời</small>}{sector&&s&&<small>TB {s.members.toFixed(1)} mã</small>}</td>
    <td className={s?.prob>50?'good':''}>{prob(s?.prob)}</td><td className={tone(s?.net)}>{pct(s?.net)}</td>
    <td className={tone(s?.excess)}>{delta(s?.excess)}</td><td>{pct(s?.median)}</td><td className={tone(s?.without)}>{pct(s?.without)}</td><td><Detail s={s} h={h}/></td>
   </tr>;
  })}</tbody></table></div>}
  <details><summary>Thế nào là dễ tăng và bền qua nhiều đợt?</summary>
   <p>Đợt là các ngày liên tiếp có cùng nhãn khi đóng cửa. Lấy trung bình trong từng đợt rồi bình quân các đợt. Kỳ có lãi là tỷ lệ lần ròng dương sau chi phí, thuế, trượt giá. Hơn VNINDEX đo cùng ngày mở mua và mở bán. Ngành cần ít nhất 3 mã khớp cùng ngày, mỗi mã một phần bằng nhau.</p>
   <p>Qua lọc khi đủ 5 đợt, 20 ngày, trên 50% kỳ lãi, trung vị đợt dương, hơn chỉ số, vẫn lãi khi bỏ đợt tốt nhất và khi tăng gấp đôi chi phí. Khi so 5 pha, nhấn tên cột để xếp và lọc theo pha đó. Xếp bền ưu tiên qua lọc rồi ròng khi bỏ đợt tốt nhất. Năm thẻ trên cùng luôn lấy từ toàn rổ qua lọc. Bảng chi tiết có thể gồm cả nhóm chưa đạt.</p>
   <p>Giá từ {phase.minPrice.toLocaleString('vi-VN')} đ và GTGD20 ước từ {phase.floor/1e9} tỷ. Mua trần khóa bị bỏ, bán sàn khóa bị hoãn. Không đặt SL trong phép đo này. Tách giữ và đổi pha chỉ để giải thích sau khi đo. Kỳ tách rời lấy lượt sớm nhất rồi chỉ xét tín hiệu mới từ ngày đã thoát. Các cửa sổ còn lại chồng nhau. Rổ và ngành hiện tại có thiên lệch sống sót, thử nhiều mã có thể gặp kết quả tốt ngẫu nhiên.</p>
  </details>
 </section>;
}
