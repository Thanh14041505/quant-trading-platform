import {useEffect,useRef,useState} from 'react';
import {fmt,type Feed,type Settings} from '../model';
import {SMART_PRESETS} from '../smart-filters';
import {profileKey,profileTrials,studyCutoff,type SymbolProfile} from './profiles';
import {loadProfiles,saveProfile,useProfiles} from './profile-storage';

const names=new Map(SMART_PRESETS.map(p=>[p.id,p.name]));
interface Props {locked?:boolean;onSelect?:(p:SymbolProfile,r:SymbolProfile["rows"][number])=>void;feeds:Record<string,Feed>;settings:Settings;mode:string}
export function ProfileLab({feeds,settings,mode,onSelect,locked}:Props){
  const key=profileKey(settings,mode),saved=useProfiles(key);
  const [message,setMessage]=useState(''),[errors,setErrors]=useState<string[]>([]),[busy,setBusy]=useState(false);
  const [selected,setSelected]=useState('');
  const worker=useRef<Worker|null>(null),epoch=useRef(0);
  useEffect(()=>()=>{epoch.current++;worker.current?.terminate();},[]);
  function stop(){epoch.current++;worker.current?.terminate();worker.current=null;setBusy(false);
    setMessage('Đã dừng. Mã đã lưu xong được dùng lại khi đầu vào trùng khớp.');}
  const symbols=Object.keys(feeds).filter(k=>k!=='VNINDEX'&&k!=='VN30').sort();
  const profiles=Object.values(saved.items).sort((a,b)=>a.symbol.localeCompare(b.symbol));
  const profile=saved.items[selected]??profiles[0];
  async function run(){
    if(busy)return;
    const token=++epoch.current;
    setBusy(true);setErrors([]);setMessage('Đang chuẩn bị dữ liệu…');
    try{
      const benchmark=feeds.VNINDEX;
      if(!benchmark||!symbols.length)throw Error('Quét mã và VNINDEX trước khi chạy.');
      const cut=studyCutoff(benchmark),previous=await loadProfiles(key);
      if(token!==epoch.current)return;
      const cached=new Map(previous.map(p=>[p.symbol,p]));
      const w=new Worker(new URL('./profile.worker.ts',import.meta.url),{type:'module'});
      worker.current=w;w.postMessage({type:'configure',settings,mode,benchmark,cut});
      let i=0,reused=0,failed=0;
      const started=performance.now();
      const elapsed=()=>Math.round((performance.now()-started)/1000)+' giây';
      const finish=(msg:string)=>{w.terminate();worker.current=null;setMessage(msg);setBusy(false);};
      const next=()=>{
        if(i===symbols.length){finish(`Hoàn tất ${i-failed}/${i} mã · ${(i-failed-reused)*profileTrials} tổ hợp tính mới · dùng lại ${reused} hồ sơ · ${failed} mã lỗi · ${elapsed()}. Dữ liệu đến ${cut}.`);return;}
        const symbol=symbols[i];setMessage(`Mã ${i+1}/${symbols.length} · ${symbol} · đến ${cut}`);
        w.postMessage({symbol,feed:feeds[symbol],old:cached.get(symbol)});
      };
      w.onerror=e=>{if(epoch.current===token)finish('Worker dừng: '+e.message);};
      w.onmessage=async e=>{
        if(epoch.current!==token)return;
        const result=e.data,symbol=symbols[i];
        if(result.type==='progress'){setMessage(`${symbol} · mã ${i+1}/${symbols.length} · ${result.done}/${result.total} tổ hợp · đã dùng lại ${reused} · ${elapsed()}`);return;}
        try{
          if(result.type==='error')throw Error(result.message);
          if(result.cached)reused++;
          else await saveProfile(result.result as SymbolProfile);
        }catch(err){if(epoch.current!==token)return;failed++;setErrors(old=>[...old,symbol+' · '+String(err)]);}
        if(epoch.current===token){i++;next();}
      };
      next();
    }catch(err){if(epoch.current===token){worker.current?.terminate();worker.current=null;setMessage(String(err));setBusy(false);}}
  }
  return <section className="panel sl-panel"><h2>Hồ sơ chiến thuật từng mã</h2>
    <p>Chạy {profileTrials} tổ hợp rule × khung cho mỗi mã đã tải, dùng dữ liệu đến phiên trước nến VNINDEX đã chốt gần nhất. Chọn rule bằng 70% đầu, kiểm tra riêng trên 30% sau. Mỗi mã hoàn tất được lưu tại trình duyệt.</p>
    <button className="button primary" onClick={run} disabled={locked||busy||!symbols.length||!feeds.VNINDEX}>Chạy {symbols.length} mã × {profileTrials} tổ hợp</button>
    {busy&&<button className="button subtle" onClick={stop}>Dừng</button>}
    <p role="status">{message||saved.error||`Đã lưu ${profiles.length} hồ sơ cho cấu hình này.`}</p>
    {errors.length>0&&<details><summary>{errors.length} mã lỗi</summary>{errors.map(e=><p key={e}>{e}</p>)}</details>}
    {profile&&<><label>Mã có hồ sơ <select value={profile.symbol} onChange={e=>setSelected(e.target.value)}>{profiles.map(p=><option key={p.symbol}>{p.symbol}</option>)}</select></label>
    <p>{profile.source} · {profile.first} → {profile.cut} · chuẩn chọn tối thiểu {profile.min} lệnh đóng ở kỳ đầu. {profile.pick?'Rule đứng đầu kỳ chọn: '+names.get(profile.pick.id)+' · '+profile.pick.frame:'Chưa có rule đủ mẫu, lợi nhuận ròng và lãi bình quân dương ở kỳ chọn.'}</p>
    {profile.diagnostics?<p>Đối chứng Sharpe trên kỳ chọn · {profile.diagnostics.trials} tổ hợp, {profile.diagnostics.usable} có biến động · {profile.diagnostics.sessions} phiên · PBO {fmt(profile.diagnostics.pbo,3)} ({profile.diagnostics.folds}/70 lượt) · DSR {fmt(profile.diagnostics.dsr,3)}. Chỉ mô tả theo từng mã với một cấu hình phí và thoát. Không dùng để chọn rule. Dấu — khi thiếu mẫu hoặc không đủ phương sai.</p>:
      <p>{profile.rows.length} tổ hợp trong hồ sơ cũ. Chạy lại để đo rủi ro chọn nhiều phép thử.</p>}
    <details><summary>Xem {profile.rows.length} tổ hợp, gồm cả kết quả âm và không có lệnh</summary>
      <div className="table-scroll"><table><thead><tr>{['Rule / khung','Lệnh kỳ chọn','Lãi TB kỳ chọn %','Kỳ test từ','Lệnh test','Lãi TB test %','Return test %','DD test %','Win %','Fold dương / có lệnh','Return stress %','Bằng chứng'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>
      {[...profile.rows].sort((a,b)=>(b.trainMean??-Infinity)-(a.trainMean??-Infinity)).map(r=><tr key={r.id+r.frame}><td><button className="ticker" disabled={locked||busy||!onSelect} onClick={()=>onSelect?.(profile,r)}>{names.get(r.id)} · {r.frame}</button></td><td>{r.trainTrades}</td><td>{fmt(r.trainMean,2)}</td><td>{r.firstTest}</td><td>{r.trades}</td><td>{fmt(r.mean,2)}</td><td>{fmt(r.net,2)}</td><td>{fmt(r.dd,2)}</td><td>{fmt(r.win,1)}</td><td>{r.positiveFolds}/{r.nonemptyFolds}</td><td>{fmt(r.stress,2)}</td><td>{r.evidence}</td></tr>)}</tbody></table></div></details></>}
  </section>;
}
