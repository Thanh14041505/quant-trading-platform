import {flowLabels,interpretations,locationLabel,type EffortResult} from '../effort-result';
import type {PvRead} from '../price-volume';
import {price} from '../model';

export const position=(n:number|null)=>n==null?'—':Math.round(n*100)+'%';
export const signedPct=(n:number)=>(n>0?'+':'')+n.toFixed(2)+'%';

export function FiveSessionComparison({value}:{value?:EffortResult}){
  const c=value?.comparison;
  if(!c)return null;
  return <small className="pv-compare">5 phiên trước → 5 phiên gần nhất · KL {signedPct(c.volumePct)} · Giá {signedPct(c.beforePct)} → {signedPct(c.currentPct)}</small>;
}

export function EffortReadout({value,brief=false,read}:{value?:EffortResult;brief?:boolean;read?:PvRead}){
  const e=read?.effort??value;
  if(!e)return null;
  return <div className="effort-read">
    <small className={e.caution?'negative':e.supportive?'positive':''}>
      <b>{flowLabels[e.state]} · {locationLabel(e.mid,e.long)}</b><br/>{e.context}
    </small>
    <details>
      <summary>Nỗ lực và kết quả{!brief&&' · 1 / 5 / 10 / 20 phiên'}</summary>
      <small>Vị trí trong biên đáy → đỉnh · 63 phiên {position(e.mid)} · 252 phiên {position(e.long)}</small>
      {e.windows.map(w=><small key={w.sessions} style={{display:'block'}}>
        <b>{w.sessions}P</b> · KL {w.relativeVolume.toFixed(2)}× · giá {signedPct(w.changePct)} · hiệu suất {position(w.efficiency)} · {interpretations[w.reading]}
      </small>)}
      <FiveSessionComparison value={e}/>
      {read?.ready&&<small>{read.session} · {read.reason} · Hỗ trợ {price(read.support)} · Cản 20 phiên trước {price(read.resistance)}</small>}
      <small>KL so với 20 phiên trước mỗi cửa sổ. Hiệu suất đo tỷ lệ dịch chuyển ròng trên tổng biến động đóng cửa. Bỏ cửa sổ thiếu giao dịch.</small>
    </details>
  </div>;
}
