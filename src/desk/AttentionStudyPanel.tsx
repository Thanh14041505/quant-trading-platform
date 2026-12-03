import {useEffect,useMemo,useState} from 'react';
import {fmt} from '../model';
import type {Feed} from '../model';
import {ATTENTION_STUDY_CHANGE,compareAttentionStudy,loadAttentionStudies} from './attention-study';
import type {AttentionStudy} from './attention-study';

const regimes={WEAK:'Thị trường yếu',OTHER:'Thị trường còn lại',MISSING:'Thiếu dữ liệu thị trường'};
const median=(values:number[])=>{
  if(!values.length)return null;
  const sorted=[...values].sort((a,b)=>a-b);
  return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
};

type Metrics=ReturnType<typeof compareAttentionStudy>['baseline'];
function MetricsRow({label,metrics}:{label:string;metrics:Metrics}) {
  return <tr><th scope="row">{label}</th><td>{metrics.total}</td><td>{metrics.inZone}<small>{metrics.ready} đạt mua/thăm dò</small></td>
    <td>{metrics.known?`${metrics.eligible}/${metrics.known}`:'—'}<small>Quan sát được {metrics.known}/{metrics.total}</small></td>
    <td>{metrics.net.length?`${fmt(median(metrics.net),2)}%`:'—'}<small>{metrics.net.length} có kết quả</small></td></tr>;
}

export function AttentionStudyPanel({feeds,mode}:{feeds:Record<string,Feed>;mode:string}) {
  const [history,setHistory]=useState<AttentionStudy[]>([]);
  const [selected,setSelected]=useState('');
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('Đang đọc các phiên đã lưu…');
  useEffect(()=>{
    if(mode!=='live')return;
    let active=true;
    const update=()=>loadAttentionStudies().then(records=>{
      if(active){setHistory(records);setStatus('');}
    }).catch(()=>{if(active)setStatus('Chưa đọc được kho nghiên cứu trong trình duyệt.');});
    void update();
    window.addEventListener(ATTENTION_STUDY_CHANGE,update);
    return ()=>{active=false;window.removeEventListener(ATTENTION_STUDY_CHANGE,update);};
  },[mode]);
  const record=history.find(item=>item.id===selected)??history.at(-1);
  const result=useMemo(()=>record&&mode==='live'?compareAttentionStudy(record,history,feeds):null,[record,history,feeds,mode]);
  const matches=record?.rows.filter(row=>row.symbol.includes(query.trim().toUpperCase()));
  return <section className="panel desk-panel attention-study" aria-label="Hậu kiểm radar mới">
    <h3>Hậu kiểm radar mới · toàn rổ</h3>
    <p>Ghi lần quét sau phiên đầu tiên theo rổ, cấu hình và phiên bản, gồm cả mã không có tín hiệu. Mẫu so với radar gốc ghép trong cùng phiên, ngành, sàn và dải thanh khoản.</p>
    {mode!=='live'?<p>Demo không tham gia lịch sử nghiên cứu.</p>:status?<p role="status">{status}</p>:!record||!result?<p>Chưa có phiên giá thật đủ điều kiện ghi. Lịch sử sẽ bắt đầu từ lượt quét sau phiên tiếp theo trên bản này.</p>:<>
      <label>Phiên nghiên cứu <select value={record.id} onChange={event=>setSelected(event.target.value)}>
        {[...history].reverse().map(item=><option key={item.id} value={item.id}>{item.day} · {item.rows.length} mã · {new Date(item.recordedAt).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</option>)}
      </select></label>
      <p>{record.day} · {regimes[record.regime]} · {result.scope} mã, {result.quietWithoutDemand}/{result.quiet} mã giao dịch trầm chưa có cầu mới · {result.withoutNews} mã thiếu lịch sử tin.</p>
      <p>Đếm giá mở hợp lệ ở phiên kế sau ticket đầu tiên có thể hành động trong tối đa 5 phiên. Cần đủ lịch quét và D1 đúng phiên để tính mẫu số. Sau khi có điểm vào mới đo lợi suất ròng theo ticket.</p>
      <div className="table-scroll"><table><thead><tr><th>Nhóm</th><th>Mã</th><th>Trong vùng lúc ghi</th><th>Mở hợp lệ / đo được</th><th>Trung vị sau phí</th></tr></thead><tbody>
        <MetricsRow label="Radar gốc · toàn rổ" metrics={result.baseline}/>
        <MetricsRow label="Cầu mới · giá và khối lượng" metrics={result.fresh}/>
        {result.comparisons.map(group=><MetricsRow key={group.id} label={group.label} metrics={group.all}/>)}
      </tbody></table></div>
      <details><summary>Đối chứng ghép và độ phủ</summary>
        <div className="table-scroll"><table><thead><tr><th>Nhóm cùng phiên và dải</th><th>Mã</th><th>Trong vùng lúc ghi</th><th>Mở hợp lệ / đo được</th><th>Trung vị sau phí</th></tr></thead><tbody>
          {result.comparisons.flatMap(group=>[
            <MetricsRow key={group.id} label={`${group.label} · ghép được ${group.matched.total}/${group.all.total}`} metrics={group.matched}/>,
            <MetricsRow key={`${group.id}-control`} label={`Radar gốc đối chứng · ${group.missing} mã thiếu dữ liệu của nhánh`} metrics={group.controls}/>,
          ])}
        </tbody></table></div>
      </details>
      <details><summary>Tra mọi mã đã ghi</summary>
        <label>Mã hậu kiểm <input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Ví dụ PCB"/></label>
        <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Radar gốc</th><th>Tín hiệu mới</th><th>Tin đã phủ</th><th>Vào được lúc ghi</th></tr></thead><tbody>
          {matches?.slice(0,40).map(row=><tr key={row.symbol}><th scope="row">{row.symbol}</th><td>{row.originRadar??'Thiếu dữ liệu'}</td>
            <td>{row.demand?row.demandDay??'Có cầu':row.quiet?'Giao dịch trầm':'—'}</td><td>{row.newsCovered}/20 phiên</td><td>{row.canAct?'Đạt điều kiện':'—'}</td></tr>)}
        </tbody></table></div>
      </details>
    </>}
  </section>;
}
