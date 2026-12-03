import type {Analysis} from './model';
import {price,fmt} from './model';
import {ACCUMULATION_NAMES,type AccumulationRead} from './accumulation';
import {SHORT_BASE_MAX_AGE,SHORT_BASE_MIN_CLOSE_LOCATION,SHORT_BASE_MIN_RVOL,SHORT_BASE_NAMES,type ShortBaseRead} from './short-base';
import {cmf} from './market-map/engine.mjs';
import {formatVnSession} from './quant/dates';

const shortBaseTones:Partial<Record<ShortBaseRead['state'],string>>={PREPARE:'amber',UNCONFIRMED:'amber',BREAKOUT:'up',FAILED:'down'};

function FibBase({read,open}:{read:AccumulationRead;open:boolean}){
 const hasBase=read.matched||read.state==='BROKEN';
 return <details className="base-fib-context" open={open||undefined}>
  <summary>Nền SMC/Fibo 0.618 · {ACCUMULATION_NAMES[read.state]}</summary>
  <p>{hasBase&&<>{formatVnSession(read.startTime)}–{formatVnSession(read.endTime)} · </>}{read.reason}</p>
  {hasBase&&<>
   <div className="candidate-levels">
    <span>Đáy–đỉnh nền {price(read.floor)}–{price(read.ceiling)}</span>
    <span>SMC low–high {price(read.swingLow)}–{price(read.swingHigh)}</span>
    <span>Fibo 0.618 {price(read.fib618)}</span>
    <span>Biên thân giá {fmt(read.bodyBandPct,2)}% · biên đóng cửa {fmt(read.closeBandPct,2)}%</span>
    <span>Thân nến lớn nhất {fmt(read.maxBodyPct,2)}% · biên nến lớn nhất {fmt(read.maxRangePct,2)}%</span>
    <span>MA9 / 5 phiên {fmt(read.ma9DriftPct,2)}% · MA20 / 10 phiên {fmt(read.ma20DriftPct,2)}%</span>
   </div>
   {read.state==='RECENT_BREAKOUT'&&<p>Đã rời nền {read.breakoutAge} phiên. Theo dõi kiểm tra lại vùng nền nếu giá quay về.</p>}
   {read.extended&&<p className="warning">Giá đã cao hơn đỉnh nền trên 5%: tránh mua đuổi.</p>}
  </>}
 </details>;
}

function measure(value:number|null|undefined,suffix:string,digits=2){
 return value!=null&&Number.isFinite(value)?fmt(value,digits)+suffix:'—';
}

function ShortBaseDetail({a,read}:{a:Analysis;read:ShortBaseRead}){
 const {state,asOfTime,ceiling,evidenceAt,invalidationPrice}=read;
 const bars=a.feed.candles,evidenceIndex=bars.findIndex(bar=>bar.time===evidenceAt);
 const flow=evidenceIndex>=19?cmf(bars.slice(evidenceIndex-19,evidenceIndex+1)):null;
 const levels=read.floor!=null&&ceiling!=null&&invalidationPrice!=null;
 const closeLocation=read.closeLocation==null?null:100*read.closeLocation;
 const nearMa9=read.nearMa9Ratio==null?null:100*read.nearMa9Ratio;
 const minRvol=measure(SHORT_BASE_MIN_RVOL,'×',1),minLocation=measure(SHORT_BASE_MIN_CLOSE_LOCATION*100,'%',0);
 const below=read.form==='BELOW_MA9';
 const name=below?'Nền co dưới MA9':read.context==='TREND'?'Nền tiếp diễn':read.context==='RECOVERY'?'Nền hồi phục':'Nền ngắn';
 return <div className="short-base-read">
  <div className="guidance-heading"><h2>Nền ngắn · giá và dòng tiền</h2><span className={'badge '+(shortBaseTones[state]??'neutral')}>{SHORT_BASE_NAMES[state]}</span></div>
  <p className="short-base-session">{asOfTime?`D1 đã chốt · ${formatVnSession(asOfTime)}`:'Chưa có D1 đã chốt'}{a.priceBasis?.provisional?' · Nến tạm tính đang chờ chốt':''}</p>
  {!levels?<p>{read.reason}</p>:<>
   <p>{name} · {read.days} phiên từ {formatVnSession(read.startTime)} đến {formatVnSession(read.endTime)} · giữ mốc từ ngày {formatVnSession(read.knownAt)}.</p>
   <dl className="short-base-levels">
    <div><dt>Vùng nền · nghìn đồng/CP</dt><dd>{price(read.floor)}–{price(ceiling)}</dd></div>
    <div><dt>Mốc vượt nền · nghìn đồng/CP</dt><dd>{price(ceiling)}</dd></div>
    <div><dt>Mất hiệu lực · nghìn đồng/CP</dt><dd>D1 đóng dưới {price(invalidationPrice)}</dd></div>
   </dl>
   <p>Giá đóng co trong biên {measure(read.closeBandPct,'%')}. {below?`Khoảng cách tới MA9 thu hẹp ${measure(read.ma9GapChangePct,' điểm %')}. Khối lượng bình quân bằng ${measure(read.volumeRatio,'×')} mức bình quân 20 phiên trước nền. `:`${measure(nearMa9,'%',0)} số phiên bám MA9. `}Trung vị biên dao động chuẩn hóa còn {measure(read.rangeRatio,'×')} so với 20 phiên trước nền.</p>
   {state==='BREAKOUT'&&<p><b>Phiên xác nhận {formatVnSession(read.triggerAt)}</b> · RVOL {measure(read.rvol,'×')} · đóng tại {measure(closeLocation,'%',0)} chiều cao nến. Theo dõi vùng {price(ceiling)} khi giá quay lại.{read.extended&&<> Giá đã cách đỉnh nền {measure(read.extensionPct,'%')}.</>}</p>}
   {state==='PREPARE'&&<p><b>Chờ gì?</b> D1 đóng trên {price(ceiling)}, RVOL từ {minRvol} và giá đóng từ {minLocation} chiều cao nến tính từ đáy.</p>}
   {state==='UNCONFIRMED'&&<p><b>Phiên vượt gần nhất {formatVnSession(evidenceAt)}</b> · RVOL {measure(read.rvol,'×')} · đóng tại {measure(closeLocation,'%',0)} chiều cao nến. Chờ phiên vẫn đóng trên {price(ceiling)} với RVOL từ {minRvol} và giá đóng từ {minLocation} chiều cao nến.</p>}
   {state==='FAILED'&&<p><b>Phiên mất mốc {formatVnSession(read.resolutionAt)}.</b> {read.reason}</p>}
   <details className="short-base-details">
    <summary>Tiêu chí và số liệu</summary>
    <ul>
     <li>MA9 lúc lập nền {price(read.ma9)} nghìn đồng · độ dốc 5 phiên {measure(read.ma9SlopePct,'%')} · biên từ đáy đến đỉnh {measure(read.bandPct,'%')}.</li>
     <li>Khối lượng bình quân trong nền bằng {measure(read.volumeRatio,'×')} so với 20 phiên trước nền.</li>
     <li>Phiên đối chiếu {formatVnSession(evidenceAt)} · RVOL {measure(read.rvol,'×')} so với 20 phiên trước đó · đóng tại {measure(closeLocation,'%',0)} chiều cao nến · CMF20 {measure(flow,'',3)}.</li>
    </ul>
    <p className="muted">Bộ lọc theo dõi mốc nền trong {SHORT_BASE_MAX_AGE} phiên sau ngày lập. CMF20 là chỉ báo dựa trên vị trí đóng cửa và khối lượng. Xác nhận vượt nền dùng RVOL và vị trí đóng cửa.</p>
   </details>
   <p className="muted">Vùng nền dùng để theo dõi kỹ thuật. {a.ticket?'Đối chiếu entry, cap, SL và R:R trong ticket T+.':'Xem trạng thái kế hoạch T+ để biết điều kiện còn thiếu.'}</p>
  </>}
 </div>;
}

export function AccumulationPanel({a}:{a:Analysis}){
 const legacy=a.accumulation,read=a.shortBase;
 if(!read&&!legacy.matched&&legacy.state!=='BROKEN')return null;
 return <section className="panel trade-guidance short-base-panel" aria-label="Nền ngắn và nền SMC/Fibo">
  {read&&<ShortBaseDetail a={a} read={read}/>}
  <FibBase read={legacy} open={!read||(!read.matched&&legacy.matched)}/>
 </section>;
}
