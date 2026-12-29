import {stageExit} from '../recommend/hold-stage2';
import {closedDaily,closedWeekly} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {useState} from 'react';
import {chandelierStop} from '../alpha/chandelier';
import {manageConfig} from '../alpha/manage';
import {boardFor,limitsFor,presets,type PlanKind} from '../entry-pricing';
import {sessionIndex} from '../quant/dates';
import {price,type Settings,type Feed} from '../model';
import {nextLeg} from '../position-policy';

type Holding={symbol:string;opened:string;qty:number;sold:number;basis:number;adjusted?:boolean;verified:boolean};
export function PositionGuide({position:p,feed,storage,settings}:{position:Holding;feed?:Feed;storage:string;settings:Settings}){
 const key=[storage,p.symbol,p.opened,'manage1'].join('/');
 const [form,edit]=useState<Record<string,string>>(()=>{
  try{return JSON.parse(localStorage.getItem(key)??'{}')??{};}catch{return {};}
 });
 const [message,say]=useState('');
 const kind=Object.hasOwn(presets,form.kind)?form.kind as PlanKind:'SWING';
 const board=boardFor(settings,p.symbol,feed?.sessionDate),rules=limitsFor(kind,settings,board);
 const cost=p.basis/p.qty,sl=+form.sl,tp1=+form.tp1,tp2=+form.tp2;
 const trail=feed&&p.verified&&!p.adjusted&&sl>0&&sl<cost?chandelierStop(feed.candles,sessionIndex(feed.candles,p.opened),
  sl,manageConfig.period,rules.trailAtr??manageConfig.multiple,feed.fetchedAt,{cost,board,settings}):null;
 const weeks=feed&&kind==='HOLD'&&settings.alphaHold?closedWeekly(closedDaily(feed.candles,feed.fetchedAt)):[];
 const exit=stageExit(weeks,weeks.findIndex(b=>day(b.time)>=p.opened));
 const leg=tp1>cost?nextLeg(p.qty+p.sold,p.sold,tp1,tp2,rules):null;
 return <details><summary>{p.symbol} · Theo dõi SL và từng phần chốt</summary>
  <p>Từ lần thay đổi giá vốn {p.opened}. Dùng nến ngày đã chốt và giá vốn gồm phí. Đối chiếu lại nếu giá lịch sử bị điều chỉnh quyền.</p>
  <div className="form-grid">
   <label className="form-field">Hồ sơ<select value={kind} onChange={e=>edit({...form,kind:e.target.value})}>{Object.keys(presets).map(k=><option key={k}>{k}</option>)}</select></label>
   {['sl','tp1','tp2'].map(k=><label className="form-field" key={k}>{k.toUpperCase()} (đ)<input type="number" min="0" value={form[k]??''} onChange={e=>edit({...form,[k]:e.target.value})}/></label>)}
  </div>
  <button type="button" className="button ghost" onClick={()=>{try{localStorage.setItem(key,JSON.stringify(form));window.dispatchEvent(new Event('holding-saved'));say('Đã lưu tại máy.');}catch{say('Không lưu được.');}}}>Lưu mốc</button> {message}
  {exit&&<p className="warning">Stage 2 · {exit}</p>}
  {trail?<p>SL hiện tại {price(trail.stop)} · gốc {price(sl)} · hiệu lực sau {trail.knownOn}. {trail.hit?'Đã chạm SL ngày '+trail.hit+', đối chiếu giao dịch thực tế.':leg?
   'Mốc kế tiếp '+leg.label+' · '+leg.quantity+' CP tại '+price(leg.target):'Theo dõi phần còn lại bằng SL.'}</p>:
   <p>Cần SL dưới giá vốn, lịch sử từ ngày mua và dữ liệu đã xác minh. Tạm dừng sau điều chỉnh cổ phiếu thưởng.</p>}
 </details>;
}
