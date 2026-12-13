import {interpretations,type EffortResult} from '../effort-result';

const position=(n:number|null)=>n==null?'—':Math.round(n*100)+'%';
export function EffortReadout({value,brief=false}:{value?:EffortResult;brief?:boolean}){
  if(!value)return null;
  return <div className="effort-read">
    <small className={value.caution?'negative':value.supportive?'positive':''}>{value.context}</small>
    <details>
      <summary>Nỗ lực và kết quả{!brief&&' · 1 / 5 / 10 / 20 phiên'}</summary>
      <small>Vị trí trong biên đáy → đỉnh · 63 phiên {position(value.mid)} · 252 phiên {position(value.long)}</small>
      {value.windows.map(w=><small key={w.sessions} style={{display:'block'}}>
        <b>{w.sessions}P</b> · KL {w.relativeVolume.toFixed(2)}× · giá {w.changePct>0?'+':''}{w.changePct.toFixed(2)}% · hiệu suất {position(w.efficiency)} · {interpretations[w.reading]}
      </small>)}
      <small>KL bình quân so với 20 phiên trước mỗi cửa sổ. Hiệu suất là độ dịch chuyển ròng tuyệt đối chia tổng biến động đóng cửa. Bỏ cửa sổ thiếu giao dịch. Vùng thấp hoặc cao cần cả hai biên cùng ở mức tối đa 25% hoặc từ 75%.</small>
    </details>
  </div>;
}
