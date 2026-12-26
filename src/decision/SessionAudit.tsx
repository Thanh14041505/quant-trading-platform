import {useMemo} from 'react';
import {sessionAudit} from './session-audit';
import type {ScanSnapshot} from './snapshot';
import type {Feed,Settings} from '../model';
import type {RecommendReport} from '../recommend/engine';
const labels={OK:'Đủ giá',PENDING:'Chờ chốt',NA:'Không giao dịch',MISSING:'Thiếu giá',ERROR:'Lỗi dữ liệu',STALE:'Khác phiên',CONFLICT:'Xung đột sàn'};
export function SessionAudit({snapshot,feeds,settings,report}:{snapshot:ScanSnapshot;feeds:Record<string,Feed>;settings:Settings;report?:RecommendReport|null}){
 const {rows,revision}=useMemo(()=>sessionAudit(snapshot,feeds,settings),[snapshot,feeds,settings]);
 const valid=report?.asOf===snapshot.asOf&&!report.provisional;
 const level=valid?report.marketObservation?.level:null;
 const applied=valid?report.market?.level:null;
 const issue=rows.filter(r=>r.price.state!=='OK');
 return <>
 <p>T+ · Tỷ trọng quan sát {level==null?'—':level+'%'} · Giới hạn theo phiếu {!settings.alphaExposure?'chưa bật':applied==null?'chưa xác định':applied+'%'} · Sức mua cần đối chiếu tài khoản.</p>
 <details><summary>Đối chiếu giá và sàn · {rows.length-issue.length}/{rows.length} đủ giá · {issue.length} cần xem</summary>
 <p>Phiên {snapshot.asOf??'—'} · Báo cáo {revision.id} · Sàn theo QĐ 122 chỉ xác nhận lịch chuyển giao. Cần kiểm tra quyền, giá tham chiếu và hạn chế từng mã trước giao dịch.</p>
 <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Trạng thái</th><th>Nguồn</th><th>Ngày giá</th><th>Giờ nhận ICT</th><th>Lịch sàn</th></tr></thead><tbody>
 {rows.map(({symbol,price,venue})=><tr key={symbol}><td>{symbol}</td><td>{labels[price.state]}</td><td>{price.source||'—'}</td><td>{price.session??'—'}</td><td>{price.observedAt?new Date(price.observedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—'}</td>
 <td>{venue?.board??'Chưa xác minh theo QĐ 122'} {venue?.state==='SUSPENDED'?'· Tạm ngừng':venue?.state==='CLOSED'?'· Nghỉ':venue?.roundLotOnly?'· Chỉ lô chẵn, kiểm tra giá ngày 23/12 và quyền':''}</td></tr>)}
 </tbody></table></div></details></>;
}
