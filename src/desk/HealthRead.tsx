import {CycleHistory} from './CycleHistory';
import {useEffect,useMemo,useState} from 'react';
import {Activity} from 'lucide-react';
import {fmt} from '../model';
import {macroAt,macroFields,validateMacro} from '../cycle/monitor.mjs';
import {readRecord} from '../hold/storage.mjs';
import type {Candle} from '../quant/types';
import type {Liquidity} from '../overview/impact';
import {inferCycle,phases,type Internals} from './cycle';

function MacroRead({session,demo,active}:{session:string;demo:boolean;active:boolean}){
  const [rows,setRows]=useState<unknown[]>([]);
  useEffect(()=>{
    if(!active||demo)return;
    let live=true;
    const refresh=()=>readRecord('cycle-macro').then(data=>{
      if(live)setRows(validateMacro(data??[]));
    }).catch(()=>{if(live)setRows([]);});
    void refresh();
    window.addEventListener('tplus-macro',refresh);
    return ()=>{live=false;window.removeEventListener('tplus-macro',refresh);};
  },[active,demo]);
  const macro=useMemo(()=>macroAt(demo?[]:rows,session),[rows,session,demo]);
  const valid=Object.entries(macroFields).filter(([key])=>macro.series[key].valid);
  const caution=macro.regime==='Thắt chặt';
  const series=macro.series;
  const drivers=[
    series.gdp.dir>0&&series.cpi.dir>=1?'GDP tăng tốc và CPI hạ nhiệt. Kiểm tra thêm sức mua ở bán lẻ và công suất ngành sản xuất.':null,
    series.credit.dir>0&&series.deposit.dir>0?'Tín dụng tăng tốc, lãi huy động giảm. Đối chiếu ngân hàng và nhà ở với nợ xấu, dòng tiền thực.':null,
    series.publicInvestment.dir>0?'Giải ngân tăng tốc. Kiểm tra giá trị hợp đồng xây dựng chưa thực hiện và đơn hàng vật liệu.':null,
    series.fdi.dir>0?'FDI cải thiện. Theo dõi lấp đầy khu công nghiệp và sản lượng cảng.':null,
    series.fx.dir<0?'USD/VND tăng. Kiểm tra dư nợ ngoại tệ và chi phí nhập khẩu.':null,
    series.cpi.dir<0&&series.gdp.dir<0?'CPI tăng tốc trong khi GDP chậm lại. Thận trọng với ngành khó chuyển chi phí sang giá bán.':null,
  ].filter(Boolean);
  return <div className="mh-macro">
    <b>Vĩ mô · {demo?'Demo':macro.regime}</b>
    <span>{demo?'Dữ liệu mô phỏng không ghép số vĩ mô thật.':
      !valid.length?'Nhập dữ liệu tại Fundamental & Hold → Chu kỳ & tích sản để đối chiếu theo ngày công bố.':
      caution?'Áp lực vốn tăng. Giảm đòn bẩy ngay cả khi giá đang hồi.':
      macro.regime==='Nới lỏng'?'Chi phí vốn và tín dụng thuận lợi hơn. Vẫn cần sức mạnh ngành xác nhận.':
      'Chưa có xác nhận đồng hướng từ lãi suất, tín dụng và áp lực bên ngoài.'}</span>
    {drivers.map(line=><span key={line}>{line}</span>)}
    {!demo&&<details><summary>{valid.length}/{Object.keys(macroFields).length} chỉ tiêu còn hạn tại {session}</summary>
      <small>Quá hạn hoặc thiếu · {Object.entries(macroFields).filter(([key])=>!series[key].valid).map(([key,[label]])=>
        label+(series[key].b?' (kỳ '+series[key].b.period+')':'')).join(', ')||'—'}</small>
      <div className="mh-sources">{valid.map(([key,[label,unit]])=>{
        const r=macro.series[key].b;
        return <div key={key}><strong>{label} · {fmt(r.value,2)} {unit}</strong>
          <small>Kỳ {r.period} · Công bố {r.availableOn} · {r.source}</small></div>;
      })}</div>
    </details>}
  </div>;
}

export function HealthRead({feeds,scope,m,bars,liquidity,demo,active=true}:{feeds?:Record<string,import('../model').Feed>;scope?:string[];m:Internals;bars:Candle[];liquidity:Liquidity;demo:boolean;active?:boolean}){
  const cycle=inferCycle(m,bars);
  const current=phases[cycle.phase];
  const gap=(ma:number|null)=>ma&&bars.length?fmt(100*(bars.at(-1)!.close/ma-1),1)+'%':'—';
  const [preview,setPreview]=useState<number|null>(null);
  const selected=preview??cycle.phase,shown=phases[selected];
  return <div className="mh-read">
    <div className="mh-heading"><h2><Activity size={18}/> Sức khỏe thị trường</h2>
      <span>{m.session??'Chưa có phiên'} · {m.n}/{m.scope} mã đủ 21 phiên liên tiếp</span></div>
    <div className="mh-stats">
      {m.breadth.map(b=><div key={b.period}><b>{b.pct===null?'—':fmt(b.pct,1)+'%'}</b>
        <span>Trên MA{b.period} · {b.above}/{b.n} mã</span></div>)}
      <div><b>{m.n?m.currentBreakouts:'—'}</b><span>Breakout xác nhận</span></div>
      <div><b>{m.n?m.newHigh20+' / '+m.newLow20:'—'}</b><span>Đỉnh / đáy mới 20 phiên</span></div>
      <div><b>{m.matured?m.failed+' / '+m.matured:'—'}</b><span>Breakout thất bại / đủ 5 phiên · {m.pending} chờ</span></div>
    </div>
    <div className="mh-notes">
      <b>GTGD 5 phiên / 20 phiên trước · {liquidity.ratio==null?'—':fmt(liquidity.ratio,2)+'×'} · {liquidity.state}</b>
      <span>{liquidity.n} mã chung · {liquidity.estimated} mã ước tính theo giá × KL</span>
    </div>
    <details><summary>Độ rộng, xác nhận và phương pháp</summary>
      {m.commentary.map(line=><p key={line}>{line}</p>)}
      <p>Breakout cần đóng trên đỉnh 20 phiên trước, RVOL20 ≥ 1,3 và đóng ở 35% trên của biên nến.
        Xét 20 phiên gần nhất. Thất bại nếu đóng dưới mốc phá trong 5 phiên tiếp theo. Mỗi MA dùng mẫu số riêng của rổ quét.</p>
    </details>
    <div className="mh-heading mh-cycle"><h2>Chu kỳ cổ phiếu · <em>{current?.name??'Chưa rõ pha'}</em></h2>
      <span>Giả thuyết theo VNINDEX và rổ quét · đường cong minh họa</span></div>
    <p>{cycle.why} {current?.action}</p>
    <small>VNINDEX so MA50 {gap(cycle.ma50)} · so MA200 {gap(cycle.ma200)} · Độ rộng MA50 đổi {fmt(m.delta50,1)} điểm % trong 5 phiên trên {m.comparisonN} mã</small>
    {feeds&&scope&&<CycleHistory {...{feeds,scope,demo}}/>}
    <div className="mh-curve" aria-hidden="true">
      <svg viewBox="0 0 1000 72" preserveAspectRatio="none">
        <path d="M0 36H1000" stroke="#304159" strokeDasharray="5 5"/>
        <path d="M0 15 Q50 25 100 36 C175 52 205 62 300 62 C400 62 435 48 500 36 C565 24 620 10 700 10 C780 10 830 18 900 36 Q950 49 1000 54"
          stroke="#6483a3" strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke"/>
      </svg>
      {[36,62,36,10,36].map((top,i)=><i key={i} data-current={i===cycle.phase} style={{left:(10+i*20)+'%',top}}/>)}
    </div>
    <div className="mh-steps" role="group" aria-label="Tham khảo từng pha">
      {phases.map((p,i)=><button key={p.name} aria-pressed={selected===i} aria-current={i===cycle.phase?'step':undefined}
        onClick={()=>setPreview(i===selected||i===cycle.phase?null:i)}>
        <small>{i===cycle.phase?'● Hiện tại':'0'+(i+1)}</small>{p.name}</button>)}
    </div>
    {shown&&<div className="mh-guide">
      <div><small>{selected===cycle.phase?'Ngành cần kiểm chứng':'Tham khảo · '+shown.name}</small>{shown.sectors}</div>
      <div><small>Tài sản tham khảo</small>{shown.assets}</div>
      <div><small>Biến số cần theo dõi</small>{shown.drivers}</div>
    </div>}
    <div className="mh-leaders"><b>Ngành xác nhận bằng giá</b>
      {cycle.leaders.length?cycle.leaders.slice(0,4).map(g=><span key={g.name}>{g.name} · +{fmt(g.rs20,1)} đ.% · {g.above50}/{g.n}</span>):
      <span>Chưa có ngành đủ mẫu và vượt chỉ số.</span>}</div>
    <small>So VNINDEX 20 phiên · ít nhất 3 mã, phủ 70% ngành trong danh sách và ít nhất một nửa trên MA50.
      Pha cổ phiếu có thể đi trước hoặc lệch chu kỳ GDP.</small>
    <details className="mh-sectors"><summary>Lan tỏa ngành · sức mạnh và tỷ trọng GTGD</summary>
      <p>So 5 phiên cuối với 5 phiên trước trên {m.cashN} mã có lịch MA50, gồm {m.estimated} mã dùng giá × KL. Cần RS20 dương, tỷ trọng tăng, đủ 3 mã và 70% ngành. Tập trung khi một mã chiếm trên nửa tổng mức tăng dương 20 phiên. Lan tỏa khi tối thiểu một nửa trên MA50 và không tập trung.</p>
      <div className="table-scroll"><table><thead><tr><th>Ngành</th><th>RS20 (đ.%)</th><th>Δ GTGD (đ.%)</th><th>Trên MA50</th><th>Xác nhận</th></tr></thead>
        <tbody>{m.sectors.map(g=><tr key={g.name}><td>{g.name}</td><td>{fmt(g.rs20,2)}</td><td>{fmt(g.deltaShare,2)}</td>
          <td>{g.above50}/{g.n}</td><td>{g.label}</td></tr>)}</tbody></table></div>
    </details>
    {m.session&&<MacroRead session={m.session} demo={demo} active={active}/>}
  </div>;
}
