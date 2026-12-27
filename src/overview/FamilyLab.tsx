import {useEffect,useRef,useState} from 'react';
import type {Candle} from '../quant/types';
import type {Settings} from '../model';
import type {Quote} from './market';
import {FAMILIES} from './families';
import {marketStance} from './horizons';
import {REGIMES,ENOUGH,regimeAdvice,type familyReport} from './regime-lab';
import {SMART_PRESETS} from '../smart-filters';

type Report=ReturnType<typeof familyReport>;
const r=(v:number)=>`${v>0?'+':''}${v.toFixed(2)}R`;

export default function FamilyLab({index,quotes,settings,breadth50}:{index:Candle[];quotes:Quote[];settings:Settings;breadth50:{above:number;covered:number}}){
  const worker=useRef<Worker|null>(null);
  const [state,setState]=useState<{quotes?:Quote[];report?:Report;failed?:string[];progress?:string;error?:string}>({});
  const stop=()=>{worker.current?.terminate();worker.current=null;};
  useEffect(()=>stop,[]);
  const run=()=>{
    stop();
    const w=new Worker(new URL('./families.worker.ts',import.meta.url),{type:'module'});
    worker.current=w;setState({progress:'Đang chuẩn bị'});
    w.onmessage=e=>{
      if(e.data.report){setState({quotes,report:e.data.report,failed:e.data.failed});stop();}
      else setState({progress:`Đã chạy ${e.data.done}/${e.data.total} mã`});
    };
    w.onerror=()=>{setState({error:'Không chạy được. Thử tải lại trang.'});stop();};
    w.postMessage({index,quotes,settings});
  };
  const report=state.quotes===quotes?state.report:undefined,now=report?.current;
  const column=(row:Report['matrix'][number])=>row.cells.find(c=>c.regime===now)?.stat?.avgR??-99;
  const best=report?.qualified.slice().sort((a,b)=>b.avg!-a.avg!)[0];
  return <section className="ov-card hz" aria-label="Họ chiến thuật theo trạng thái thị trường">
    <h2>10 họ chiến thuật theo thị trường</h2>
    <p><button onClick={run} disabled={!!state.progress}>Chạy {FAMILIES.reduce((n,f)=>n+f.ids.length,0)} rule trên {quotes.length} mã (khoảng 5–10 phút)</button>{' '}
      {state.progress&&<><button onClick={()=>{stop();setState({});}}>Dừng</button> <span role="status">{state.progress}</span></>}</p>
    {state.error&&<p role="alert">{state.error}</p>}
    {report&&<>
      <p>{now?<>Hiện tại: <b>{REGIMES[now]}</b>. {regimeAdvice(marketStance(index,breadth50).label,best?{name:`${FAMILIES.find(f=>f.key===best.strategy)!.name}, ngoài mẫu`,avgR:best.avg!}:null)}</>:'Chưa đủ phiên để gắn nhãn thị trường.'} {state.failed?.length?`${state.failed.length} mã lỗi, không tính.`:''}</p>
      <div className="hz-scroll"><table><thead><tr><th>Họ chiến thuật</th>{Object.entries(REGIMES).map(([k,v])=><th key={k}>{v}{k===now?' (nay)':''}</th>)}</tr></thead>
        <tbody>{[...report.matrix].sort((a,b)=>column(b)-column(a)).map(row=>{const family=FAMILIES.find(f=>f.key===row.strategy)!;return <tr key={row.strategy}>
          <td><details><summary>{family.name}</summary><small>{family.note}<br/>Gồm {family.ids.length} rule: {family.ids.map(id=>SMART_PRESETS.find(p=>p.id===id)?.name??id).join('; ')}.</small></details></td>
          {row.cells.map(({regime,stat:s})=><td key={regime}>{!s?'—':<><b className={s.n<ENOUGH?'':s.avgR>0?'hz-up':'hz-down'}>{r(s.avgR)}</b><br/><small>{s.n} lệnh · {s.win.toFixed(0)}%<br/>gần đây {s.recentR===null?'—':r(s.recentR)}</small></>}</td>)}</tr>;})}</tbody></table></div>
      <p><small>Sắp theo cột hiện tại. Chỉ rule khung ngày, chung một cách thoát (cắt lỗ 2×ATR, tối đa 10 phiên, đã trừ phí) để so được với nhau, nên khác kết quả Backtest Lab. Thử nhiều nhóm thì dễ có nhóm đẹp do may mắn.</small></p>
    </>}
  </section>;
}
