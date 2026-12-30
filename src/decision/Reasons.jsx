import {fmt} from '../edge/fit-store.mjs';
import {vnd,band} from './InvestmentRead';

export function Reasons({decision}){
 const gates=decision.gates??[],blocked=gates.filter(g=>g.scope==='FINAL'&&g.result!=='PASS');
 return <details><summary>Vì sao có kết luận này · {blocked.length} điều kiện cần xem</summary>
 <p>{decision.reason} · {decision.nextCondition}</p>
 {gates.map((g,i)=><p key={i}><b>{({PASS:'Đạt',FAIL:'Chưa đạt',UNKNOWN:'Thiếu dữ liệu',NOT_EVALUATED:'Chưa xét'})[g.result]}</b>
  {' · '}{g.scope==='FINAL'?'Kết luận':g.scope==='FULL_BUY'?'Mua đủ':'Phương án khác'} · {g.reason}
  {Number.isFinite(g.actual)&&' · thực tế '+fmt(g.actual,g.unit??'')}
  {Number.isFinite(g.threshold)&&' · ngưỡng '+fmt(g.threshold,g.unit??'')}</p>)}
 <small>Phiên bản {decision.policyVersion} · lượt {decision.runId}</small>
 </details>;
}

export function Detail({tab,profile}){
 if(!profile)return <p>Chưa có hồ sơ khớp phiên.</p>;
 const {decision,short,long}=profile;
 if(tab==='strategy')return <>
  <p>{decision.candidates.length} phương án · chỉ kết luận cuối của phiên cấp vé.</p>
  {decision.candidates.map(c=><p key={c.id}><strong>{c.id===decision.selectedId?'Đã chọn · ':''}{c.name}</strong> · {c.trigger} · {c.triggerOk?'Đã xác nhận':'Chờ'} · {c.conflicts.join(' · ')}</p>)}
 </>;
 if(tab==='safety')return short?<><p>SL {vnd(short.stop)} đ · cách giá {fmt(short.distanceSL)} · TP1 {vnd(short.target)} đ · R:R ròng {fmt(short.rr,'')}</p>
  <p>{short.obstacles.join(' · ')||short.next}</p>
  <p>Có thể xuyên dừng lỗ trong thời gian chờ bán. Xem P95 ba phiên trong ma trận.</p></>:<p>Chưa có kế hoạch T+ hợp lệ.</p>;
 if(tab==='saving')return long?<><p>{long.styles.join(' · ')} · {long.reason}</p>
  <p>Quan sát {band(long.reference)} · {long.zoneFrom} · đủ biên {band(long.zone)} · đánh giá lại ở {vnd(long.stop)} đ</p>
  <p>{long.study?.qualityText} · {long.study?.valuation}</p></>:<p>{profile.why}</p>;
 return <><p>{decision.nextCondition}</p><Reasons decision={decision}/></>;
}
