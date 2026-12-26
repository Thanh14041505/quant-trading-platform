import {ScannerRegime} from './ScannerRegime';
import {SetupEvidencePanel} from './SetupEvidencePanel';
import {SetupStudy} from './SetupStudy';
import {WalkPanel} from './WalkPanel';
import {Adaptive} from '../research/Adaptive.jsx';
import {RankStudy,TicketResults} from '../signal-events/ForwardBook';
import {scannerLabels} from '../portfolio/scanner-labels';
import {AccountControls,ScannerPanel} from '../portfolio/ScannerPanel';
import {scannerDefaults} from '../portfolio/scanner';
import {RegimePanel} from './RegimePanel';
import {PhaseResults} from './PhaseResults';
import {useEffect,useMemo,useRef,useState} from 'react';
import {parseWatchlist,type Feed,type Settings} from '../model';
import type {TradingMembership} from '../workspace/sector-context';
import {defaultOptions,type StudyOptions,type StudyReport} from './study';
import {groupIds,groups,horizons,segmentNames,segments,stats,type Group,type Horizon,type Segment} from './statistics';

const fmt=(x:number|null,d=2)=>x==null?'—':x.toFixed(d);
const pct=(x:number|null)=>x==null?'—':fmt(x)+'%';
function download(report:StudyReport){
 const url=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}));
 const link=document.createElement('a');
 link.href=url;link.download='kiem-dinh-'+report.dates.last+'.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function summarize(r:StudyReport,g:Group,h:Horizon,s:Segment){
 const filter=(x:{group:Group;horizon:Horizon;segment:Segment})=>x.group===g&&x.horizon===h&&x.segment===s;
 return stats(r.observed.filter(filter),r.excluded.filter(filter));
}
export function StudyResults({report:r,accountOnly=false}:{report:StudyReport,accountOnly?:boolean}){
 const [segment,setSegment]=useState<Segment>('test');
 const [horizon,setHorizon]=useState<Horizon>(5);
 const rows=useMemo(()=>groupIds.map(id=>({id,...summarize(r,id,horizon,segment)})),[r,horizon,segment]);
 const [group,setGroup]=useState<Group>(()=>rows.find(x=>x.n>0)?.id??'READY');
 const selected=rows.find(x=>x.id===group)!;
 const compare=useMemo(()=>segments.map(id=>({id,...summarize(r,group,horizon,id)})),[r,group,horizon]);
 const stability=useMemo(()=>{
  const events=r.observed.filter(x=>x.group===group&&x.horizon===horizon&&x.segment===segment);
  return [((x:typeof events[number])=>x.day.slice(0,4)),((x:typeof events[number])=>x.regime)].flatMap(key=>
    [...new Set(events.map(key))].sort().map(label=>{
     const sample=events.filter(x=>key(x)===label);
     return {label,n:sample.length,mean:sample.reduce((a,x)=>a+x.net,0)/sample.length};
    }));
 },[r,group,horizon,segment]);
 const tickets=(r.tickets??[]).filter(x=>x.horizon===horizon&&x.segment===segment);
 const results=new Map(tickets.map(x=>[x.ticket.id,x.result]));
 const pairs=(r.rankPairs??[]).filter(pair=>pair.baseline.every(t=>results.has(t.id))&&pair.adjusted.every(t=>results.has(t.id)));
 return <div className="validation-result">
  <div className="validation-header"><div><h3>Kết quả đã chụp · {r.symbols.length} mã · {r.scans.length} ngày lấy mẫu</h3>
   <p>{r.dates.first} → {r.dates.last} · xác thực từ {r.dates.validation} · kiểm tra cuối từ {r.dates.test}</p></div>
   <button className="button ghost" onClick={()=>download(r)}>Xuất JSON</button></div>
  {r.rolling&&<WalkPanel study={r.rolling}/>}
  <details><summary>Nguồn, cấu hình và độ phủ</summary>
   <p>v{r.version} · {r.protocol} · {r.engine} · {r.cost} · bước {r.options.stride} · lịch sử tối đa {r.options.lookback} nến · {r.scans.reduce((n,x)=>n+x.missing.length,0)} lượt mã thiếu phiên hoặc chưa đủ 250 nến.</p>
   <p>Phí mua {r.settings.buyFee}% · bán {r.settings.sellFee}% · thuế {r.settings.sellTax}% · trượt giá {r.settings.slippage}% mỗi chiều.</p>
   <p>{r.sources.map(x=>x.symbol+' · '+x.source+' '+x.basis+' '+x.session).join(' / ')}</p>
  </details>
  {r.sources.some(f=>f.symbol!=='VNINDEX'&&f.basis!=='ADJUSTED_OHLC')&&
   <p className="validation-note">Có giá thô hoặc chưa xác minh điều chỉnh. Chỉ dùng để khảo sát.</p>}
  {r.portfolio?<ScannerPanel report={r.portfolio}/>:<p>Danh mục Scanner cần bước 1 và tối đa 400 mã.</p>}
  <div hidden={accountOnly}>
  <div className="validation-fields">
   <label>Tập thời gian<select value={segment} onChange={e=>setSegment(e.target.value as Segment)}>
    {segments.map(id=><option key={id} value={id}>{segmentNames[id]}</option>)}</select></label>
   <label>Thời gian theo dõi<select value={horizon} onChange={e=>setHorizon(+e.target.value as Horizon)}>
    {horizons.map(h=><option key={h} value={h}>{h} phiên</option>)}</select></label>
  </div>
  <details><summary>Replay ticket T+ · ba rào cản · {horizon} phiên · {segmentNames[segment]}</summary>
    <p>Dữ liệu lịch sử tách khỏi sổ forward. Chỉ lấy cửa sổ nằm trọn trong tập đã chọn, loại mã thiếu cơ sở giá điều chỉnh. Lệnh còn kẹt cuối kỳ chưa tính lãi.</p>
    <RankStudy replay pairs={pairs} score={t=>results.get(t.id)??{state:'MISSING'}}/>
    <TicketResults rows={tickets}/>
    <Adaptive rows={tickets} horizon={horizon} sectors={r.sectors} pool={(r.tickets??[]).filter(x=>x.horizon===horizon)}/>
  </details>
  <RegimePanel report={r} segment={segment} horizon={horizon}/>
  <ScannerRegime report={r} horizon={horizon}/>
  {r.phases?<PhaseResults data={r.phases} segment={segment} horizon={horizon}/>:
   <p>Chọn bước lấy mẫu 1 và chạy lại để xem chuyển pha Wyckoff và VSA.</p>}
  <p>Chọn tên nhóm để xem chi tiết. Dấu — chỉ dữ liệu chưa đủ. Kéo ngang để xem hết các cột. Các lượt cùng mã và cửa sổ chồng lấn có thể phụ thuộc nhau.</p>
  <div className="table-scroll"><table><thead><tr><th>Nhóm</th><th>Mẫu / ngày</th><th>Thắng</th><th>TB ròng</th><th>Trung vị</th>
   <th>Vượt VNINDEX</th><th>MFE ròng</th><th>MAE ròng</th><th>Phí ×2</th></tr></thead><tbody>
   {rows.map(x=><tr key={x.id} className={group===x.id?'picked':''}><td>
    <button type="button" aria-pressed={group===x.id} onClick={()=>setGroup(x.id)}>{groups[x.id]}</button></td>
    <td>{x.n} / {x.days}</td><td>{pct(x.win)}</td><td>{pct(x.mean)}</td><td>{pct(x.median)}</td>
    <td>{fmt(x.excess)} đpt</td><td>{pct(x.mfe)}</td><td>{pct(x.mae)}</td><td>{pct(x.stress)}</td></tr>)}
  </tbody></table></div>
  <h3>{groups[group]} · {segmentNames[segment]} · {horizon} phiên</h3>
  <p>{selected.symbols} mã · {selected.n} lượt đủ kỳ · {selected.purged} vượt ranh giới · {selected.pending} chưa đủ kỳ · {selected.missing} thiếu dữ liệu · {selected.noTrade} có phiên không giao dịch</p>
  <p>Khoảng Wilson 95% của tỷ lệ thắng {selected.wilson?.map(pct).join(' – ')??'—'} · Vượt trung bình nhóm ngành {fmt(selected.sector)} đpt ({selected.sectorN} lượt) · Sụt giảm lớn nhất ở cuối kỳ {pct(selected.drawdown)} ({selected.periods} kỳ rời nhau)</p>
  {!!stability.length&&<p>{stability.map(v=>v.label+' · '+pct(v.mean)+' ('+v.n+')').join(' / ')}</p>}
  {(selected.n<30||selected.periods<5)&&<p className="validation-note">Mẫu nhỏ hoặc ít kỳ độc lập. Chưa đủ căn cứ kết luận hiệu quả.</p>}
  <div className="table-scroll"><table><thead><tr><th>Tập</th><th>Mẫu</th><th>TB ròng</th><th>Ngày so hạng</th><th>Spearman hiện tại / đều</th>
   <th>Top 1 hiện tại / đều</th><th>Ngày so Top</th></tr></thead><tbody>
   {compare.map(x=><tr key={x.id}><td>{segmentNames[x.id]}</td><td>{x.n}</td><td>{pct(x.mean)}</td><td>{x.pairs}</td>
    <td>{fmt(x.baseIC,3)} / {fmt(x.equalIC,3)}</td><td>{pct(x.top)} / {pct(x.uniform)}</td><td>{x.topDays}</td></tr>)}
  </tbody></table></div>
  {groupIds.indexOf(group)<6&&selected.pairs<10&&<p className="validation-note">Chỉ có {selected.pairs} ngày so hạng hợp lệ. Chưa đủ căn cứ chọn bộ trọng số.</p>}
  <p>So hạng cho 6 nhóm đầu khi có ít nhất 3 mã đủ kỳ cùng ngày và không thiếu kết quả. Bỏ ngày có điểm hoặc lợi suất đồng hạng toàn bộ khi đo Spearman. Top 1 lấy trung bình nếu đồng điểm.</p></div>
 </div>;
}

export function StudyPanel({feeds,settings,mode,membership,scanning,accountOnly=false}:{accountOnly?:boolean;
 feeds:Record<string,Feed>;settings:Settings;mode:string;membership:TradingMembership;scanning:boolean;
}){
 const [labels,setLabels]=useState('');
 const [scope,setScope]=useState(''),[options,setOptions]=useState<StudyOptions>(defaultOptions);
 const [report,setReport]=useState<StudyReport|null>(null),[message,setMessage]=useState('');
 const [progress,setProgress]=useState<{done:number;total:number}|null>(null);
 const worker=useRef<Worker|null>(null);
 useEffect(()=>()=>{worker.current?.terminate();worker.current=null},[]);
 const codes=Object.keys(feeds).filter(s=>s!=='VNINDEX'&&s!=='VN30');
 const stop=(msg:string)=>{worker.current?.terminate();worker.current=null;setProgress(null);setMessage(msg);};
 const run=(whole=false)=>{
  if(worker.current||mode!=='live'||scanning)return;
  try{
   const symbols=scope.trim()?parseWatchlist(scope):codes;
   if(whole&&symbols.length>400)throw Error('Chọn tối đa 400 mã cho danh mục.');
   if(!symbols.length||!feeds.VNINDEX)throw Error('Quét giá thật gồm VNINDEX trước.');
   const subset:Record<string,Feed>={VNINDEX:feeds.VNINDEX},sectors:Record<string,string>={};
   for(const symbol of symbols){
    if(!feeds[symbol])throw Error(symbol+' chưa có giá trong snapshot.');
    subset[symbol]=feeds[symbol];
    const id=membership[symbol]?.id;
    if(id)sectors[symbol]=id;
   }
   const manual=scannerLabels(labels,symbols);
   Object.assign(sectors,manual.sectors);
   const w=new Worker(new URL('./study.worker.ts',import.meta.url),{type:'module'});
   worker.current=w;setProgress({done:0,total:1});setMessage('Đang kiểm tra dữ liệu…');
   w.onmessage=({data})=>{
    if(worker.current!==w)return;
    if(data.type==='progress'){setProgress({done:data.done,total:data.total});setMessage(data.done+'/'+data.total+' ngày · '+data.date);return;}
    if(data.type==='result'){setReport(data.report);stop('Đã hoàn tất. Kết quả giữ nguyên cấu hình lúc bấm chạy.');}
    else stop(data.message);
   };
   w.onerror=e=>{if(worker.current===w)stop(e.message||'Không chạy được worker.')};
   w.onmessageerror=()=>{if(worker.current===w)stop('Không đọc được kết quả.')};
   const captured=whole||options.walkForward?{...options,stride:1}:options;
   if(whole||options.walkForward)setOptions(captured);
   w.postMessage({feeds:subset,sectors,exchanges:manual.exchanges,settings,options:captured});
  }catch(e){stop(e instanceof Error?e.message:String(e));}
 };
 return <section className="panel validation">
  {!accountOnly&&<><SetupEvidencePanel feeds={feeds} mode={mode} settings={settings}/>
  <span className="eyebrow">NGHIÊN CỨU · D1</span>
  <h2>Kiểm định tín hiệu và trọng số</h2>
  <SetupStudy/></>}{accountOnly&&<h2>Danh mục Scanner T+ · dùng chung vốn</h2>}
  <p>Đo biến động sau tín hiệu trên giá thực đã quét. So trọng số hiện hành với chia đều, giữ nguyên quy tắc chọn mã. Kết quả không tự thay đổi Scanner.</p>
  <details><summary>Phương pháp và giới hạn</summary>
   <p>Ngoài bảng danh mục, các bảng đo lợi suất sau khi xuất hiện tín hiệu. Phép đo này không giả định đã khớp ticket, chạm dừng lỗ hoặc chốt lời. Một mã có thể xuất hiện nhiều ngày và thuộc nhiều nhóm.</p>
   <p>Chỉ đọc nến đã đóng tới ngày xét. Chia 60% phát triển, 20% xác thực, 20% kiểm tra cuối theo lịch VNINDEX. Loại cửa sổ vượt ranh giới. Bước 1 xét từng phiên, bước lớn hơn có thể bỏ qua tín hiệu ngắn.</p>
   <p>Vào giả định tại mở cửa phiên kế, ra tại đóng cửa phiên thứ N, tính trượt giá rồi phí và thuế. Cột phí ×2 nhân đôi phí mua, bán và trượt giá, giữ thuế. MFE/MAE đo biên ròng tốt nhất và xấu nhất. Đây là nghiên cứu sự kiện, chưa xét khớp trong vùng, lệnh dừng, thanh toán hoặc danh mục. Kỳ 3 phiên có thể chưa bán được.</p>
   <p>So với VNINDEX cùng phí và trung bình ít nhất 2 mã cùng ngành hiện tại trong rổ, loại chính mã. Thống kê sụt giảm ghép các rổ đồng vốn đủ dữ liệu ở kỳ không chồng nhau, chỉ đo cuối kỳ. Wilson giả định độc lập nên có thể quá hẹp. Dữ liệu điều chỉnh có thể được sửa hồi tố và rổ hiện tại có thiên lệch sống sót. Hold kết hợp cần lịch sử công bố nên chỉ đánh giá Hold kỹ thuật.</p>
  </details>
  {mode!=='live'?<p className="validation-note">Chuyển sang giá thật để kiểm định. Dữ liệu demo không dùng làm bằng chứng.</p>:<>
   <div className="validation-fields">
    <label>Danh sách mã<input value={scope} disabled={!!progress} placeholder={'Trống = '+codes.length+' mã đã tải'} onChange={e=>setScope(e.target.value)}/></label>
    {([['sessions','Số phiên xét',100,3000],['stride','Bước lấy mẫu',1,20],['lookback','Nến tối đa mỗi mã',250,3000]] as const).map(([k,name,min,max])=>
     <label key={k}>{name}<input type="number" min={min} max={max} value={options[k]} disabled={!!progress}
      onChange={e=>setOptions({...options,[k]:+e.target.value})}/></label>)}
   </div>
   <label><input type="checkbox" disabled={!!progress} checked={!!options.walkForward}
    onChange={e=>setOptions({...options,walkForward:e.target.checked,stride:1,allowUnverified:false})}/> Walk-forward theo phiên · giữ riêng 20% cuối</label>
   {options.walkForward&&<div className="validation-fields">{(['trainBars','testBars'] as const).map(k=><label key={k}>{k==='trainBars'?'Phiên huấn luyện':'Phiên kiểm tra'}
     <input type="number" disabled={!!progress} min={20} value={options[k]??(k==='trainBars'?120:40)} onChange={e=>setOptions({...options,[k]:+e.target.value})}/></label>)}</div>}
   <label><input type="checkbox" disabled={!!progress||options.walkForward} checked={options.allowUnverified}
    onChange={e=>setOptions({...options,allowUnverified:e.target.checked})}/> Cho phép khảo sát cả giá thô hoặc chưa xác minh điều chỉnh</label>
   <AccountControls options={options.scanner??scannerDefaults} disabled={!!progress} settings={settings}
    update={scanner=>setOptions({...options,scanner})}/>
   <details className="lab-extra"><summary>Sàn và ngành bổ sung cho rổ xét</summary>
    <p>Tùy chọn. Mỗi dòng theo mẫu MÃ,SÀN,NGÀNH. Dùng HOSE, HNX hoặc UPCOM. Ngành tự điền từ ứng dụng khi để trống. Nếu sửa ngành, hãy dùng cùng nhãn cho toàn bộ mã cùng nhóm.</p>
    <textarea aria-label="Sàn và ngành" rows={3} disabled={!!progress} value={labels}
     placeholder={'HPG,HOSE,Thép\nHSG,HOSE,Thép'} onChange={e=>setLabels(e.target.value)}/>
   </details>
   <p>Bước 1 mở thống kê chuyển pha Wyckoff và VSA. Rổ lớn có thể mất nhiều phút. Nên thử vài mã trước. Cần ít nhất 349 nến VNINDEX. Khi lịch sử ngắn, số phiên xét tự giảm để dành 249 phiên khởi tạo.</p>
  </>}
  {progress?<><progress value={progress.done} max={progress.total}/><button className="button stop" onClick={()=>stop('Đã hủy lượt chạy.')}>Hủy kiểm định</button></>:
   mode==='live'&&<><button hidden={accountOnly} className="button primary" disabled={scanning} onClick={()=>run()}>Chạy kiểm định</button>{' '}
    <button className="button ghost" disabled={scanning} onClick={()=>run(true)}>Backtest Scanner từng phiên</button></>}
  <span role="status" aria-live="polite">{message}</span>
  {report&&<StudyResults report={report} accountOnly={accountOnly}/>}
 </section>;
}
