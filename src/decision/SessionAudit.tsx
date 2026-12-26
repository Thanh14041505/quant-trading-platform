import {Compact,Tag} from './Compact';
import {useMemo} from 'react';
import {sessionAudit} from './session-audit';
import type {ScanSnapshot} from './snapshot';
import type {Feed,Settings} from '../model';
import type {RecommendReport} from '../recommend/engine';
const tones={OK:'mint',PENDING:'sky',NA:'lilac',MISSING:'gold',ERROR:'red',STALE:'gold',CONFLICT:'red'};
const labels={OK:'Đủ giá',PENDING:'Chờ chốt',NA:'Không giao dịch',MISSING:'Thiếu giá',ERROR:'Lỗi dữ liệu',STALE:'Khác phiên',CONFLICT:'Xung đột sàn'};
export function SessionAudit({snapshot,feeds,settings,report}:{snapshot:ScanSnapshot;feeds:Record<string,Feed>;settings:Settings;report?:RecommendReport|null}){
 const {rows,revision}=useMemo(()=>sessionAudit(snapshot,feeds,settings),[snapshot,feeds,settings]);
 const valid=report?.asOf===snapshot.asOf&&!report.provisional;
 const level=valid?report.marketObservation?.level:null;
 const applied=valid?report.market?.level:null;
 const issue=rows.filter(r=>r.price.state!=='OK');
 return <>
 <div className="ql-line"><Tag>T+ · Tỷ trọng quan sát {level==null?'—':level+'%'}</Tag><Tag tone="gold">Giới hạn theo phiếu {!settings.alphaExposure?'chưa bật':applied==null?'chưa xác định':applied+'%'}</Tag><small>Sức mua cần đối chiếu tài khoản</small></div>
 <details><summary>Đối chiếu giá và sàn · {rows.length-issue.length}/{rows.length} đủ giá <progress value={rows.length-issue.length} max={rows.length||1}/><Tag tone={issue.length?"gold":"mint"}>{issue.length} cần xem</Tag></summary>
 <p>Phiên {snapshot.asOf??'—'} · Báo cáo {revision.id} · Sàn theo QĐ 122 chỉ xác nhận lịch chuyển giao. Cần kiểm tra quyền, giá tham chiếu và hạn chế từng mã trước giao dịch.</p>
 <Compact name="giá và sàn" identify={r=>r.symbol+' '+r.price.source}
 initial={issue.length?'Cần xem':'Đủ giá'}
 groups={[{label:'Cần xem',items:issue,tone:'gold'},...Object.keys(labels).map(k=>{
 const state=k as keyof typeof labels;
 return {label:labels[state],tone:tones[state],items:rows.filter(r=>r.price.state===state)};
 }).filter(g=>g.items.length)]} unique={r=>r.symbol}>{page=><table><thead><tr><th>Mã</th><th>Trạng thái</th><th>Nguồn</th><th>Ngày giá</th><th>Giờ nhận ICT</th><th>Lịch sàn</th></tr></thead><tbody>
 {page.map(({symbol,price,venue})=><tr key={symbol}><td>{symbol}</td><td><Tag tone={tones[price.state]}>{labels[price.state]}</Tag></td><td>{price.source||'—'}</td><td>{price.session??'—'}</td><td>{price.observedAt?new Date(price.observedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—'}</td>
 <td className="ql-text">{venue?.board??'Chưa xác minh theo QĐ 122'} {venue?.state==='SUSPENDED'?'· Tạm ngừng':venue?.state==='CLOSED'?'· Nghỉ':venue?.roundLotOnly?'· Chỉ lô chẵn, kiểm tra giá ngày 23/12 và quyền':''}</td></tr>)}
 </tbody></table>}</Compact></details></>;
}
