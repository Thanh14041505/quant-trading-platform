import {lazy,Suspense} from 'react';
const Reasons=lazy(()=>import('./Reasons').then(m=>({default:m.Reasons})));
const FitNote=lazy(()=>import('../edge/FitNote'));
import {longLabels,type InvestmentProfile,type LongPlan} from './action-plan';

export const vnd=(value:number|null|undefined)=>value==null?'—':Math.round(value).toLocaleString('vi-VN');
export const band=(zone:[number,number]|null)=>zone?zone.map(vnd).join(' – ')+' đ':'—';

export function LongEvidence({plan}:{plan:LongPlan}){
 const s=plan.study;
 return <details className="investment-evidence">
   <summary>{s.valuation} · {s.ratioDate}</summary>
   <p>{s.sector} · {s.qualityText}</p>
   <p>Động lượng kinh doanh theo ngành {s.momentum==null?'chưa xác nhận':(100*s.momentum).toFixed(1)+'%'} · trần tham chiếu {vnd(s.ceiling)} đ</p>
   <p>MA20 tuần {vnd(s.week)} · tháng {vnd(s.month)} · vị trí trong biên 252 phiên {s.position==null?'chưa đủ mẫu':s.position.toFixed(0)+'%'}</p>
   <p>Cản gần {vnd(s.resistance)} · xem lại khi mất {vnd(plan.stop)}.</p>
 </details>;
}

export function InvestmentRead({profile}:{profile:InvestmentProfile}){
 const {decision,short,long,why}=profile;
 const t=decision.finalStatus;
 return <div className="investment-read">
   <p><strong>{profile.symbol} · {vnd(decision.price)} đ</strong> · {profile.day}</p>
   <p><strong>T+ · {t==='READY'?'Có thể mua':t==='PROBE'?'Thăm dò':t==='UNKNOWN'?'Thiếu dữ liệu':t==='WAIT'?'Chờ':'Chưa mở mua'}</strong>
     {short&&<> · {vnd(short.zone.low)} – {vnd(short.zone.high)} đ · SL {vnd(short.stop)} đ ({short.distanceSL>0?short.distanceSL.toFixed(1)+'% từ giá phiên':'đã chạm SL'})</>}</p>
   <a href={'#opportunities?symbol='+encodeURIComponent(profile.symbol)}>Đối chiếu cơ hội {profile.symbol} ở mọi pha ↗</a>
   <Suspense fallback={null}><Reasons decision={decision}/><FitNote profile={profile}/></Suspense>
   <p><strong>Tích sản · {long?longLabels[long.tier]:'Chưa vào danh sách'}</strong> · {long?.reason??why}</p>
   {!long&&profile.yieldPct!=null&&profile.yieldPct>=10&&<p className="amber-text">Cổ tức 12 tháng {profile.yieldPct.toFixed(1)}% · kiểm tra cổ tức đặc biệt và nguồn chi trả.</p>}
   {long&&<>
    <p>{long.reference&&<>Quan sát {band(long.reference)} · {long.zoneFrom}. </>}
      {long.zone?'Vùng đủ biên sau phí '+band(long.zone):'Chưa có vùng đủ biên sau phí'}
     {long.yieldPct!=null&&<> · Cổ tức 12 tháng {long.yieldPct.toFixed(1)}%</>}</p>
    <LongEvidence plan={long}/>
   </>}
 </div>;
}
