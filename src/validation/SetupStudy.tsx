import {setupStudyConfig as config} from './setup-config';
import {useState} from 'react';
import type {compareSetup} from '../../scripts/setup-metrics';

type StudyWindow=ReturnType<typeof compareSetup>[number];
type Row=StudyWindow['rows'][number];
type Metrics=Omit<Row['legacy'],'decisions'|'states'|'barriers'>&{decisions:Record<string,number|undefined>};
type Window=Omit<StudyWindow,'rows'>&{rows:(Omit<Row,'legacy'|'trial'>&{legacy:Metrics;trial:Metrics})[]};
export interface SetupReport {
 settings:{symbols:number;requested:number;horizon:number;buyFee:number;sellFee:number;sellTax:number;slippage:number};
 windows:Window[];
}
const names:Record<string,string>={all:'Toàn kỳ',development:'Phát triển',validation:'Xác thực',test:'Kiểm tra cuối'};
const format=(n:number|null,suffix='')=>n===null?'—':n.toFixed(2)+suffix;

export function SetupComparison({report}:{report:SetupReport}){
 const {settings:s,windows}=report;
 const [segment,setSegment]=useState('test');
 const w=windows.find(x=>x.segment===segment)??windows[0];
 return <>
  <p>Ảnh chụp nghiên cứu · {s.symbols}/{s.requested} mã · {s.horizon} phiên. Dùng rổ và sàn hiện tại, có thiên lệch sống sót. Kết quả độc lập với dữ liệu đang quét.</p>
  <label>Giai đoạn so sánh <select value={w.segment} onChange={e=>setSegment(e.target.value)}>
   {windows.map(x=><option key={x.segment} value={x.segment}>{names[x.segment]} · {x.first} → {x.last}</option>)}
  </select></label>
  <p>{w.total.signals.toLocaleString('vi-VN')} lượt kích hoạt · {w.total.shared} lệnh đóng chung. Trung bình theo lệnh, một mã có thể xuất hiện nhiều lần.</p>
  {[w.total.legacy,w.total.trial].map((t,i)=><p key={i}><b>{i?'SETUP-1':'v1.127'}</b> · {t.n} lệnh đóng · R:R dự kiến {format(t.plannedRR)} · Kỳ vọng {t.meanR===null?'—':t.meanR.toFixed(3)+'R'}</p>)}
  <p>Loại {w.excluded} tín hiệu qua biên kỳ. Hai dòng mỗi quy tắc so cùng tín hiệu. Dấu — là thiếu dữ liệu. Dưới {config.smallSample} lệnh đóng chỉ dùng để khảo sát.</p>
  <div className="table-scroll"><table><thead><tr>
   {['Quy tắc','Định giá','Tín hiệu','Phát lệnh','Không khớp','Chưa rõ','Đóng / ngày','R:R dự kiến','Kỳ vọng R','Ròng','MFE','MAE','Thoát TP1','DD / lệnh'].map(x=><th key={x}>{x}</th>)}
  </tr></thead><tbody>
   {w.rows.flatMap(row=>[row.legacy,row.trial].map((r,i)=><tr key={row.id+i}>
    <td>{row.id}</td><td>{i?'SETUP-1':'v1.127'}</td><td>{row.signals}</td><td>{r.issued}</td>
    <td>{r.noFill}</td><td>{r.pending}</td><td>{r.n} / {r.days}{r.n<config.smallSample&&<small> Mẫu nhỏ</small>}</td>
    <td>{format(r.plannedRR)}</td><td>{format(r.expectancyR,'R')}</td><td>{format(r.netPct,'%')}</td>
    <td>{format(r.mfe,'%')}</td><td>{format(r.mae,'%')}</td><td>{format(r.tpPct,'%')}</td>
    <td>{format(r.maxDrawdown,'%')} / {r.trades}</td>
   </tr>))}
  </tbody></table></div>
  <details><summary>Vì sao tín hiệu chưa thành lệnh?</summary>
   <p>Mỗi ô ghi số lần theo v1.127 / SETUP-1. Mỗi tín hiệu chỉ tính theo lý do chính Scanner trả về. Cột giới hạn khác gồm lãi tối thiểu, biên giá, khoảng SL và bước giá. Cột khớp chung đếm lệnh đã đóng ở cả hai cách trên cùng mã và ngày.</p>
   <div className="table-scroll"><table><thead><tr>
    {['Quy tắc','Thiếu R:R','Giới hạn khác','Chờ giá','Chờ xác nhận','Quá vùng','Thiếu kế hoạch','Bị chặn','Khớp chung'].map(x=><th key={x}>{x}</th>)}
   </tr></thead><tbody>
    {w.rows.map(row=><tr key={row.id}>
     <td>{row.id}</td>
     {['LOW_RR','LOW_REWARD','WAIT_PRICE','WAIT_CONFIRMATION','EXTENDED','NO_PLAN','BLOCKED'].map(key=>
      <td key={key}>{row.legacy.decisions[key]??0} / {row.trial.decisions[key]??0}</td>)}
     <td>{row.shared}</td>
    </tr>)}
   </tbody></table></div>
  </details>
  <details><summary>Cách đọc kết quả SETUP-1</summary>
   <p>So từng trigger trước xếp hạng. Bật thăm dò ở cả hai nhánh. BASE riêng chỉ là bối cảnh. DG tháng cần ít nhất 65 tháng. Không dùng kết quả này để tự thay đổi cấu hình.</p>
   <p>Mua mở cửa phiên kế trong vùng, theo bước giá từng sàn. Phí mua {s.buyFee}%, bán {s.sellFee}%, thuế {s.sellTax}%, trượt {s.slippage}% mỗi chiều. Chờ đủ ba phiên sau khi mua mới xét bán. Thoát tại SL, TP1 hoặc hết kỳ, có thể hoãn nếu chưa bán được.</p>
   <p>R:R dự kiến đo tới TP1 tại giá khớp. Kỳ vọng R là lãi lỗ ròng trung bình tính theo rủi ro ban đầu từng lệnh. MFE và MAE đo biên giá thuận và nghịch khi giữ, bỏ cực trị ngày bán. Lệnh chưa đóng không tính vào trung bình.</p>
   <p>Tín hiệu có thể trùng thời gian. Riêng DD đo sụt vốn sau từng lần bán, mỗi quy tắc tối đa một vị thế, ưu tiên theo mã. Số sau dấu / là số lệnh dùng tính DD. Mẫu nhỏ hoặc trùng ngày chưa đủ để chọn cách định giá.</p>
  </details>
 </>;
}

export function SetupStudy(){
 const [data,setData]=useState<SetupReport>(),[failed,setFailed]=useState(false);
 return <details onToggle={e=>{
  if(!e.currentTarget.open||data)return;
  setFailed(false);
  import('../../docs/SETUP-STUDY.json').then(m=>setData(m.default.data)).catch(()=>setFailed(true));
 }}>
  <summary>So sánh định giá theo setup · v1.127 và SETUP-1</summary>
  {data?<SetupComparison report={data}/>:<p>{failed?'Không tải được báo cáo. Đóng và mở lại để thử lại.':'Đang tải báo cáo…'}</p>}
 </details>;
}
