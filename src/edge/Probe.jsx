import {useState} from 'react';
import {fmt} from './fit-store.mjs';
import {freeze,settle} from './paper.mjs';
import {appendRecords,loadRecords} from '../desk/storage';
import {warehouse} from '../overview/vault.mjs';

export default function Probe(props){
 const {p,quotes,index,settings,demo,result}=props;
 const [notes,set]=useState([]),[message,say]=useState('');
 const {latest:l,studies,overlaps}=p.diagnosis;
 const risk=l?.stress;
 const run=async save=>{
  try{
   if(save){
    const frame=freeze(props);
    if(!frame)return say('Cần tín hiệu đủ mẫu, phiên thật hôm nay sau chốt và rổ hiện tại.');
    say(await appendRecords(warehouse,[frame])?'Đã lưu đối chứng.':'Giữ lần đầu của mã trong ngày.');
   }
   const q=quotes.find(v=>v.symbol===p.symbol);
   const frames=(await loadRecords(warehouse)).filter(f=>f.id.startsWith('paper|')&&!f.id.startsWith('paper|diem2|')&&f.rows[0].symbol===p.symbol);
   set(frames.reverse().map(f=>({...f,study:q&&settle(f,q,index,settings)})));
   if(!save)say(frames.length+' cặp trong kho.');
  }catch(e){say(String(e));}
 };
 return <details><summary>Kiểm tra tín hiệu và rủi ro T+ · {p.symbol} · {l?.name||'Chưa có trạng thái'}</summary>
 <p>{p.profile.ADX14>=25?'Có xu hướng':p.profile['Tự tương quan']<-.1?'Có dấu hiệu hồi quy':'Chưa rõ tính bám xu hướng'} · CMF20 {fmt(l?.cmf,'')} · GTGD xấp xỉ {fmt(l?.turnover/1e9,' tỷ')} · đáy / đỉnh xác nhận {fmt(l?.floor,' đ')} / {fmt(l?.cap,' đ')}</p>
 {risk&&<><div className="ql-metrics">{[['Bất lợi 3 phiên · P95',fmt(risk.adverse)],['Gap giảm · P95',fmt(risk.overnight)],['ATR14',fmt(risk.atr,' đ')],['Khối lượng thử',risk.qty+' CP']].map(([k,v])=><span key={k}>{k}<b>{v}</b></span>)}</div>
 <p>{risk.n} cửa sổ · tính lô theo vốn và giới hạn cấu hình, lấy mức lớn hơn giữa 2 ATR và P95, chưa trừ phí. Có thể lỗ thêm khi khóa sàn.</p></>}
 <p>Gợi ý trong hồ sơ · {p.candidate||'Chưa đủ bằng chứng'}. Cần lọc đúng chế độ hiện tại, ngành khác cùng ủng hộ, cấu trúc còn giữ đáy và hạng Chính đang phát tín hiệu.</p>
 <p>Ngoài mẫu · EMA20 và bốn lọc tuần trên MA20, RS20 dương, CMF20 dương, KL ≥ trung bình 20 phiên trước. Δ = đủ lọc trừ bỏ một lọc, khác tập lệnh nên chỉ dùng so sánh.</p>
 {studies.map(r=><div key={r.name}>{r.name} · {r.n} lệnh · ròng {fmt(r.net)} · thắng {fmt(r.win)} {r.delta!=null&&' · Δ '+fmt(r.delta,' đpt')}</div>)}
 {!studies.length&&<p>Chưa có mẫu kiểm tra.</p>}
 <details><summary>{overlaps.length} cặp trùng ≥ 50% · không cộng phiếu trùng</summary>{overlaps.map(r=><div key={r.pair}>{r.pair} · {r.n} phiên chung · {fmt(r.score*100)} trên hợp hai tập</div>)}</details>
 {!demo&&!result.config.pit&&<>
 <p>Đối chứng từ phiên sau · lưu phương pháp chính hoặc tín hiệu nghiên cứu ròng dương từ 8 lệnh có điểm hiệu chỉnh cao nhất. So với mở phiên sau / 2 ATR / 10 phiên cùng ngày. Chỉ ghi lần đầu.</p>
 <button onClick={()=>run(true)}>Chốt cặp mô phỏng</button> <button onClick={()=>run(false)}>Xem lại đối chứng</button>
 <p>{message}</p>
 {notes.map(f=><p key={f.id}>{f.day} · {f.rows[0].method} · {f.rows[0].role} · {f.study?
  [f.study.trial,f.study.base].map(t=>t.state==='done'?fmt(t.net):t.state==='miss'?'Bỏ mua':'Chờ').join(' / ')+' · Δ '+fmt(f.study.delta,' đpt'):'Cấu hình, giá hoặc lịch sử đã đổi'}</p>)}
 </>}
 </details>;
}
