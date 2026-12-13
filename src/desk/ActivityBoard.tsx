import {useMemo,useState} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import {fmt,price} from '../model';
import {confluenceRead,evidenceLabels,matchesEvidence} from '../confluence';
import {flowLabels,interpretations,locationLabel,periods} from '../effort-result';
import {FiveSessionComparison,position,signedPct} from '../workspace/EffortReadout';
import {PV_LABELS,type PvTag} from '../price-volume';
import {activityLabels,classifyActivity,defaults,volumeHistory,type ActivityRow} from './activity';

const quadrants={UP_HIGH:'Tăng / volume cao',UP_LOW:'Tăng / volume thấp',DOWN_HIGH:'Giảm / volume cao',
  DOWN_LOW:'Giảm / volume thấp',OTHER:'Volume thường hoặc giá ít đổi',NO_DATA:'Chưa đủ dữ liệu'};
const options={query:'',phase:'',tag:'',quadrant:'',event:'',sort:'date',zone:'',group:'',...defaults};
const sorts:Record<string,(a:ActivityRow,b:ActivityRow)=>number>={
  value:(a,b)=>b.value20-a.value20,
  rvol:(a,b)=>b.rvol-a.rvol,
  change:(a,b)=>Math.abs(b.changePct)-Math.abs(a.changePct),
  date:(a,b)=>b.date.localeCompare(a.date)||b.rvol-a.rvol,
};
const labels=(values:Record<string,string>)=>Object.entries(values).map(([id,name])=><option key={id} value={id}>{name}</option>);

function Reading({row:r,selected,onPick,onOpen}:{row:ActivityRow;selected:boolean;onPick:()=>void;onOpen:(s:string)=>void}){
  const p=r.read,e=p.effort;
  return <article className="pv-row">
    <header>
      <div><input type="checkbox" aria-label={'Theo dõi '+r.symbol} checked={selected} onChange={onPick}/>
        <button className="ticker" onClick={()=>onOpen(r.symbol)}>{r.symbol}</button></div>
      <span>{price(r.close)} <b className={r.changePct>0?'positive':r.changePct<0?'negative':''}>{signedPct(r.changePct)}</b></span>
      <small>{r.date} · {r.source}</small>
      <small>GTGD20 {fmt(r.value20/1e9,1)} tỷ</small>
    </header>
    <div className="pv-matrix">
      {periods.map(n=>{
        const w=e?.windows.find(x=>x.sessions===n);
        return <div key={n}>
          <small>{n} phiên</small>
          {w?<><b>{w.relativeVolume.toFixed(2)}×</b>
            <span className={w.changePct>0?'positive':w.changePct<0?'negative':''}>{signedPct(w.changePct)}</span>
            <small>{n===1?'Đóng '+position(r.closeLocation):'HS '+position(w.efficiency)}</small></>:<span>—</span>}
        </div>;
      })}
      <FiveSessionComparison value={e}/>
    </div>
    <div className="pv-conclusion">
      <b className={e?.caution?'negative':e?.supportive?'positive':''}>{e?flowLabels[e.state]:quadrants[p.quadrant]}</b>
      {e&&<small>{locationLabel(e.mid,e.long)} · 63P {position(e.mid)} · 252P {position(e.long)}</small>}
      <span>{e?.context??p.reason}</span>
      {p.ready&&<small>Hỗ trợ {price(p.support)} · Cản 20 phiên trước {price(p.resistance)}</small>}
    </div>
    <details><summary>{quadrants[p.quadrant]} · {r.labels.map(x=>activityLabels[x]).join(' · ')||'Xem bối cảnh phiên'} · Điều kiện xác nhận</summary>
      <div className="pv-notes">
        <div>
          <b>Giá và khối lượng tại {r.date}</b>
          <p>KL {fmt(r.volume/1e6,2)} triệu · TB20 {fmt(r.averageVolume/1e6,2)} triệu · RVOL {fmt(r.rvol,2)}× · Đóng ở {position(r.closeLocation)} biên nến.</p>
          {p.ready&&<p>Tiến triển {fmt(p.progressAtr,2)} ATR · Biên nến {fmt(p.spreadAtr,2)} ATR · {p.reason}</p>}
          {e?.windows.map(w=><small key={w.sessions}>{w.sessions} phiên · {interpretations[w.reading]}</small>)}
        </div>
        <div><b>Điều cần kiểm tra tiếp</b>
          {[...p.constructive,...p.risks,p.confirm,p.invalidate].map(t=><p key={t}>{t}</p>)}
        </div>
      </div>
    </details>
  </article>;
}

export function ActivityBoard({active,feeds,analyses,settings,onOpen,onWatch,initialSymbol=''}:{
  active:boolean;feeds:Record<string,Feed>;analyses:Analysis[];settings:Settings;initialSymbol?:string;
  onOpen:(s:string)=>void;onWatch:(symbols:string[])=>void
}){
  const [o,set]=useState({...options,query:initialSymbol}),[page,setPage]=useState(0),[picked,setPicked]=useState<string[]>([]);
  const change=(patch:Partial<typeof o>)=>{set(old=>({...old,...patch}));setPage(0);};
  const base=useMemo(()=>active?volumeHistory(feeds,o.lookback,analyses):[],[active,feeds,o.lookback,analyses]);
  const groups=useMemo(()=>{
    const map=new Map<string,ReturnType<typeof confluenceRead>&{day:string}>();
    if(active&&o.group)for(const a of analyses)map.set(a.row.symbol,{...confluenceRead(a,settings),day:a.feed.sessionDate});
    return map;
  },[active,o.group,analyses,settings]);
  const {rows,error}=useMemo(()=>{
    try{
      const rows=classifyActivity(base,o).filter(r=>{
        const p=r.read,e=p.effort,c=groups.get(r.symbol);
        if(o.group&&(!c||o.lookback!==1||c.day!==r.date||!matchesEvidence(c,o.group)))return false;
        return r.symbol.includes(o.query.trim().toUpperCase())&&(!o.phase||e?.state===o.phase)&&
          (!o.quadrant||p.quadrant===o.quadrant)&&(!o.tag||p.tags.includes(o.tag as PvTag))&&
          (!o.event||(o.event==='any'?r.labels.length>0:r.labels.includes(o.event)))&&
          (!o.zone||e?.mid!=null&&e.long!=null&&(o.zone==='low'?e.mid<=.25&&e.long<=.25:
            o.zone==='high'?e.mid>=.75&&e.long>=.75:Math.abs(e.mid-e.long)>=.5));
      }).sort((a,b)=>sorts[o.sort](a,b)||a.symbol.localeCompare(b.symbol));
      return {rows,error:''};
    }catch(err){return {rows:[],error:String(err)};}
  },[base,o,groups]);
  if(!active)return null;
  const current=Math.min(page,Math.max(0,Math.ceil(rows.length/24)-1));
  const chosen=picked.filter(s=>feeds[s]);
  return <section className="panel desk-panel pv-board" aria-label="Giá và khối lượng đa phiên">
    <span className="eyebrow">T+ SCANNER · GIÁ &amp; VOLUME</span>
    <h2>Nỗ lực và kết quả qua nhiều phiên</h2>
    <p>Đọc khối lượng so với 20 phiên trước, biến động giá và hiệu suất (HS). Mỗi dòng chỉ dùng dữ liệu đến phiên ghi trên dòng.</p>
    <div className="desk-controls">
      <label>Tìm mã<input value={o.query} onChange={e=>change({query:e.target.value})} placeholder="ACB"/></label>
      <label>Phiên đã chốt<select value={o.lookback} onChange={e=>change({lookback:Number(e.target.value),group:''})}>
        {[1,3,5,10,20].map(n=><option key={n} value={n}>{n===1?'Gần nhất mỗi mã':n+' phiên mỗi mã'}</option>)}</select></label>
      <label>Nỗ lực và kết quả<select value={o.phase} onChange={e=>change({phase:e.target.value})}>
        <option value="">Tất cả trạng thái</option>{labels(flowLabels)}</select></label>
      <label>Vị trí 63 / 252 phiên<select value={o.zone} onChange={e=>change({zone:e.target.value})}>
        <option value="">Mọi vị trí</option><option value="low">Cả hai ≤ 25%</option><option value="high">Cả hai ≥ 75%</option>
        <option value="split">Lệch ≥ 50 điểm %</option></select></label>
      <label>Sắp xếp<select value={o.sort} onChange={e=>change({sort:e.target.value})}>
        {labels({date:'Phiên mới trước',value:'GTGD20 cao trước',rvol:'RVOL cao trước',change:'Biến động giá lớn trước'})}</select></label>
      <button className="button ghost" onClick={()=>change(options)}>Xóa bộ lọc</button>
    </div>
    <details className="pv-tools"><summary>Bối cảnh phiên, dấu hiệu bất thường và ngưỡng lọc {o.event||o.tag||o.quadrant||o.group?'· Đang lọc':''}</summary>
      <div className="desk-controls">
        <label>Giá × volume<select value={o.quadrant} onChange={e=>change({quadrant:e.target.value})}>
          <option value="">Tất cả</option>{labels(quadrants)}</select></label>
        <label>Diễn giải theo bối cảnh<select value={o.tag} onChange={e=>change({tag:e.target.value})}>
          <option value="">Tất cả diễn giải</option>{labels(PV_LABELS)}</select></label>
        <label>Dấu hiệu trong phiên<select value={o.event} onChange={e=>change({event:e.target.value})}>
          <option value="">Mọi phiên</option><option value="any">Có ít nhất một dấu hiệu</option>{labels(activityLabels)}</select></label>
        <label>Hợp lưu phiên mới nhất<select disabled={o.lookback!==1} value={o.group} onChange={e=>change({group:e.target.value})}>
          <option value="">Mọi nhóm</option>{labels(evidenceLabels)}</select></label>
        {([['highVolume','Vol cao ≥ lần TB20'],['lowVolume','Vol cạn ≤ lần TB20'],['upPct','Giá tăng ≥ %'],['downPct','Giá giảm ≥ %'],['minVolume','KL TB20 tối thiểu']] as const)
          .map(([key,label])=><label key={key}>{label}<input type="number" step="any" value={o[key]} onChange={e=>change({[key]:Number(e.target.value)})}/></label>)}
        <label>GTGD20 tối thiểu (tỷ VNĐ)<input type="number" min="0" step=".1" value={o.minValue/1e9} onChange={e=>change({minValue:Number(e.target.value)*1e9})}/></label>
      </div>
      <p>Ngưỡng tùy chỉnh chỉ gắn nhãn dấu hiệu trong phiên. Phân tích bối cảnh dùng RVOL ≥1,3× hoặc ≤0,8× và biến động vượt ±0,1%. Chỉ dùng hợp lưu ở phiên mới nhất để tránh đưa thông tin sau này vào lịch sử.</p>
    </details>
    <details className="pv-tools"><summary>Cách đọc khối lượng, giá và vị trí</summary>
      <p>Khối lượng bình quân mỗi cửa sổ chia cho bình quân 20 phiên ngay trước cửa sổ đó. Cột 1 phiên cho biết vị trí đóng trong biên nến. HS là độ lớn biến động ròng chia tổng độ lớn các bước giá đóng cửa. Vị trí là khoảng cách từ đáy đến giá đóng cửa so với toàn biên 63 và 252 phiên. Dấu — khi thiếu dữ liệu.</p>
      <p>GTGD20 dùng giá điều chỉnh nhân khối lượng. Giá hiển thị ở đây theo nghìn đồng, các mốc chi tiết theo đồng. Các kỳ chồng lấn không được cộng phiếu. Hấp thụ hay gặp cung là giả thuyết cần xác nhận.</p>
    </details>
    <div className="pv-stats">
      <strong>{new Set(rows.map(r=>r.symbol)).size} mã · {rows.length} dòng</strong>
      <span className="positive">Cầu duy trì {rows.filter(r=>r.read.effort?.supportive).length}</span>
      <span className="negative">Cảnh báo {rows.filter(r=>r.read.effort?.caution).length}</span>
      <button className="button primary" disabled={!chosen.length} onClick={()=>onWatch(chosen)}>Theo dõi {chosen.length}/20 mã</button>
    </div>
    {error&&<p role="alert" className="negative">{error}</p>}
    {!error&&!rows.length&&<p>Chưa có phiên khớp. Kiểm tra bộ lọc hoặc quét thêm dữ liệu có giá đã xác minh.</p>}
    {rows.slice(current*24,current*24+24).map(r=><Reading key={r.symbol+r.date} row={r} selected={chosen.includes(r.symbol)}
      onOpen={onOpen} onPick={()=>setPicked(chosen.includes(r.symbol)?chosen.filter(s=>s!==r.symbol):chosen.length<20?[...chosen,r.symbol]:chosen)}/>)}
    {rows.length>24&&<div className="desk-controls">
      <button disabled={!current} onClick={()=>setPage(current-1)}>Trước</button><span>Trang {current+1}/{Math.ceil(rows.length/24)}</span>
      <button disabled={(current+1)*24>=rows.length} onClick={()=>setPage(current+1)}>Sau</button>
    </div>}
  </section>;
}
