import type {Analysis} from './model';
import {fmt} from './model';
import {strengthRank,strengthLabel} from './strength';

export function StrengthCell({a}:{a:Analysis}){
 const s=a.strength,score=s?.score??null;
 return <div className="strength-cell" title={s?`${s.version} · ${s.asOf} · ${s.summary}`:'Chưa có điểm sức mạnh'} data-tone={score==null?'unknown':score>=70?'strong':score<40?'weak':'neutral'}>
  <strong className="score">{score??'—'}</strong><div className="score-track"><i style={{width:(score??0)+'%'}}/></div>
  <small>{strengthLabel(score)}</small>{s?.excludedIntraday&&<small>Phiên chốt {s.asOf}</small>}
 </div>;
}

export function StrengthPanel({a,cohort,working}:{a:Analysis;cohort:Analysis[];working:boolean}){
 const s=a.strength;if(!s)return null;
 const rank=strengthRank(a.row.symbol,s,cohort),primary=a.playbooks.find(p=>p.id===a.primaryId);
 return <section className="panel strength-panel" aria-label="Giải thích điểm sức mạnh">
  <div className="strength-heading"><div><span className="eyebrow">{s.version} · D20/60 · NẾN ĐÃ CHỐT {s.asOf??'N/A'}</span><h2>Sức mạnh kỹ thuật: {s.score??'N/A'}/100</h2><p>{s.label}{rank?` · hạng ${rank.rank}/${rank.n} mã đủ dữ liệu cùng phiên trong mẫu scan${working?' (tạm thời, còn phân tích)':''}`:''}.</p></div><StrengthCell a={a}/></div>
  <p>{s.summary}</p><p><b>Điểm mạnh không đồng nghĩa mua ngay.</b> {a.action}: {a.reason} {primary?`Checklist setup “${primary.name}” đạt ${primary.score}/100; đây là thang điểm riêng.`:''}</p>
  {s.excludedIntraday&&<p className="warning">Đã bỏ nến chưa chốt của cổ phiếu/chỉ số. Điểm này có thể dùng phiên trước trong khi giá/ticket D1 đang hiển thị phiên mới.</p>}
  <div className="strength-relative">{s.relative.map(r=><div key={r.period}><b>{r.period} phiên · RS {fmt(r.relative,2)}%</b><span>Mã {fmt(r.stock,2)}% · VNINDEX {fmt(r.benchmark,2)}%</span><small>{r.from} → {r.to}</small></div>)}</div>
  <div className="strength-groups">{s.groups.map(g=><details key={g.id} open><summary><b>{g.label}</b><span>{fmt(g.points,1)} / {g.max}</span></summary><div className="strength-group-track"><i style={{width:100*g.points/g.max+'%'}}/></div>{g.terms.map(t=><div className="strength-term" key={t.label}><div><b>{t.label}</b><span>{t.value==null?'N/A':`${fmt(t.value,2)} ${t.unit}`}</span><strong>{fmt(t.points,1)} / {t.max}</strong></div><small>{t.formula}{t.value==null?' · thiếu dữ liệu: 0 điểm, không phân bổ lại trọng số':''}</small></div>)}</details>)}</div>
  <div className="strength-adjustments"><h3>Khoản trừ và trần điểm</h3>{s.adjustments.length?s.adjustments.map(x=><p key={x.label}><b>−{fmt(x.points,1)}: {x.label}.</b> {x.reason}</p>):<p>Không phát sinh khoản trừ kéo dài/áp lực cung theo quy tắc hiện tại.</p>}{s.caps.map(x=><p key={x.reason}><b>Trần {x.max}/100.</b> {x.reason}</p>)}</div>
  {!!s.missing.length&&<p className="warning">Dữ liệu thiếu / điều kiện chưa đủ: {s.missing.join(' · ')}. Độ phủ trọng số {s.coverage}/100; không chuẩn hóa phần đã có lên100.</p>}
  <details><summary>Công thức, nguồn và giới hạn</summary><p>Điểm = round(tổng5 nhóm − kéo dài tối đa12 − áp lực cung tối đa8), giới hạn0–100 và áp dụng trần nếu có. Từng thành phần làm tròn0.1 điểm. clamp(x;0;1) = giới hạn x trong0…1. RS = ((C cuối/C đầu)/(VNINDEX cuối/VNINDEX đầu) −1)×100%; cần đầy đủ phiên chung, không nội suy. GTGD20 xấp xỉ close điều chỉnh × volume, không phải tiền mua ròng.</p><p>MA cùng nằm trong nhóm25 điểm; CMF và cân bằng volume cùng nằm trong nhóm20 điểm vì có tương quan. Giữ giá và xu hướng vẫn có phần trùng thông tin. Không cộng thêm RSI/MFI/OBV/A-D thành nhiều phiếu. Nền đáy mới chuẩn bị có thể điểm thấp vì chưa chứng minh sức mạnh, vẫn được tìm bằng bộ lọc nền.</p><p>≥85 rất mạnh theo quy tắc;70–84 mạnh;55–69 khá;40–54 trung bình;&lt;40 yếu. Các khoảng, trọng số và ngưỡng là giả thuyết công bố trước kiểm tra, chưa hiệu chỉnh thành xác suất/lợi thế cho VN. Không ép điểm theo phân vị hoặc bảo đảm có mã đạt85/100. Hạng chỉ trong mẫu đủ dữ liệu đã scan, không phải toàn thị trường hay xếp hạng định giá/ngành.</p><p>Nguồn cổ phiếu: {a.feed.source} · tải {new Date(a.feed.fetchedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}. Khả năng mua còn phụ thuộc trigger, giá, SL/TP, R:R ròng, dữ liệu, thanh khoản, vốn và regime. Điểm này không thay đổi các gate đó. Điểm “Ưu tiên theo dõi” riêng vẫn đo mức phù hợp của cơ hội; không trộn với thang sức mạnh.</p></details>
 </section>;
}
