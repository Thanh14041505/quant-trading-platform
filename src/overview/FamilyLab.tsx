import {useEffect,useMemo,useRef,useState} from 'react';
import {vnDateFromUnix} from '../quant/dates';
import type {Candle} from '../quant/types';
import type {Settings} from '../model';
import {savedUniverse} from './family-history';
import type {Quote} from './market';
import {FamilyExplorer,type LaunchRule} from './FamilyExplorer';
import {FAMILIES,type Family} from './families';
import {marketStance} from './horizons';
import {REGIMES,type Regime,ENOUGH,regimeAdvice,type familyReport} from './regime-lab';
import {SMART_PRESETS} from '../smart-filters';
import {RuleTable,SymbolFits} from './FamilyDetail';
import TodayPicks from './TodayPicks';
import {todayPicks} from './today-picks';
import {buildPicks,savePicks} from '../journal/picks';
import {marketState} from '../journal/market-state';
import {remainingSeconds,runFamilies} from './families-run';
import {currentRun,dataStamp,loadRun,saveRun,type SavedRun} from './family-store';

type Report=ReturnType<typeof familyReport>;
const r=(v:number)=>`${v>0?'+':''}${v.toFixed(2)}R`;

export default function FamilyLab({onBacktest,feeds,history,demo,index,quotes:currentQuotes,settings,breadth50,onOpen}:{onBacktest?:LaunchRule;feeds:Parameters<typeof savedUniverse>[2];history:Parameters<typeof savedUniverse>[1];demo:boolean;onOpen:(s:string)=>void;index:Candle[];quotes:Quote[];settings:Settings;breadth50:{above:number;covered:number}}){
  const [cell,pick]=useState<{family:Family;regime:Regime}|null>(null);
  const [pit,setPit]=useState(false);
  const replay=useMemo(()=>pit?savedUniverse(index,history,feeds,demo):null,[pit,index,history,feeds,demo]);
  const quotes=replay?.quotes??currentQuotes;
  const count=useMemo(()=>new Set(quotes.map(q=>q.symbol)).size,[quotes]);
  const explorer=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(cell)explorer.current?.focus();},[cell]);
  const cancel=useRef<(()=>void)|null>(null);
  const [lastRun,setSaved]=useState<SavedRun|null>(loadRun);
  // Giữ nguyên dấu đầu vào lúc khởi chạy kể cả khi đổi rổ giữa chừng.
  const stamp=useMemo(()=>dataStamp(index,quotes,settings,demo),[index,quotes,settings,demo]);
  const saved=currentRun(lastRun,stamp);
  useEffect(()=>pick(null),[stamp]);
  const [state,setState]=useState<{progress?:string;percent?:number;error?:string;unsaved?:boolean}>({});
  const [tab,setTab]=useState<'all'|'rules'|'symbols'|'today'>('all');
  const stop=()=>{cancel.current?.();cancel.current=null;};
  useEffect(()=>stop,[]);
  const run=()=>{
    stop();pick(null);
    setState({progress:'Đang chuẩn bị'});
    const started=performance.now();
    cancel.current=runFamilies({index,quotes,settings},{
      progress:(done,total)=>{
        const eta=remainingSeconds(done,total,performance.now()-started);
        const unit=pit?'đoạn giá':'mã';
        setState({percent:done/total,progress:done===total?'Đang tổng hợp':
          `Chấm ${done}/${total} ${unit}`+(eta===null?'':` · còn khoảng ${eta} giây`)});
      },
      done:out=>{
        const next:SavedRun={stamp,asOf:vnDateFromUnix(index.at(-1)!.time),...out};
        setState({progress:'Đang lưu',percent:1});
        const timer=window.setTimeout(()=>{
          setSaved(next);setState({unsaved:!saveRun(next)});cancel.current=null;
          // Chỉ ghi rổ hiện tại (không ghi lượt phát lại rổ cũ) và chỉ mã có rule đã đạt chuẩn.
          if(!pit)void savePicks(buildPicks({source:'FAMILY',session:next.asOf,now:Date.now(),feeds,demo,costs:settings,
            market:marketState(index,currentQuotes,breadth50),symbols:todayPicks(next.detail.fits,next.today,false).map(row=>row.symbol)})).catch(()=>{});
        },0);
        cancel.current=()=>window.clearTimeout(timer);
      },
      error:()=>{setState({error:'Không chạy được. Thử tải lại trang.'});cancel.current=null;},
    });
  };
  const report=saved?.report,now=report?.current;
  const stance=marketStance(index,breadth50).label;
  const column=(row:Report['matrix'][number])=>row.cells.find(c=>c.regime===now)?.stat?.avgR??-99;
  const best=report?.qualified.slice().sort((a,b)=>b.avg!-a.avg!)[0];
  return <section className="ov-card hz family-lab" aria-label="Họ chiến thuật theo trạng thái thị trường">
    <h2>10 họ chiến thuật theo thị trường</h2>
    <div className="hz-switch">
      <button disabled={!!state.progress} aria-pressed={!pit} onClick={()=>setPit(false)}>Rổ hiện tại</button>
      <button disabled={!!state.progress} aria-pressed={pit} onClick={()=>setPit(true)}>Rổ đã lưu từng phiên</button>
    </div>
    <p>{replay?<>Có rổ cho {replay.days}/{index.length} phiên · {replay.covered}/{replay.expected} lượt mã có 50 nến liên tục. Bỏ phiên thiếu rổ, dùng giá đang lưu và không co theo ngành. {replay.days===0&&'Cần lưu quyết định cuối phiên để phát lại.'}</>:'Mẫu chỉ gồm mã còn trong rổ và khớp lịch hiện tại. Kết quả có thể thiên lệch do thiếu mã đã rời rổ.'}</p>
    <p className="family-run"><button onClick={run} disabled={!!state.progress||!quotes.length}>Chạy {FAMILIES.reduce((n,f)=>n+f.ids.length,0)} rule trên {count} mã</button>{' '}
      {state.progress&&<><button onClick={()=>{stop();setState({});}}>Dừng</button> <progress aria-label="Tiến độ Family Lab" value={state.percent} max={1}/> <span role="status">{state.progress}</span></>}</p>
    {state.error&&<p role="alert">{state.error}</p>}
    {state.unsaved&&<p role="alert">Không lưu được vào trình duyệt, tải lại trang sẽ mất kết quả.</p>}
    {lastRun&&!saved&&<p role="status">Bản lưu phiên {lastRun.asOf} khác dữ liệu, cấu hình hoặc phiên bản hiện tại. Chạy lại để xem tín hiệu.</p>}
    {report&&<>
      <p className="hz-empty">Phiên {saved!.asOf} · {quotes.length-saved!.failed.length}/{quotes.length} {pit?'đoạn giá':'mã'} đã xử lý.
        {!!saved!.failed.length&&<> Lỗi tại {saved!.failed.join(', ')}.</>}</p>
      <p>{now?<>Hiện tại: <b>{REGIMES[now]}</b>. {regimeAdvice(stance,best?{name:`${FAMILIES.find(f=>f.key===best.strategy)!.name}, ngoài mẫu`,avgR:best.avg!}:null)}</>:'Chưa đủ phiên để gắn nhãn thị trường.'} </p>
      <div className="hz-switch">{([['all','Bảng chung'],['rules','Chi tiết từng rule'],['symbols','Mã phù hợp hiện tại'],['today','Có tín hiệu phiên cuối']] as const).map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
      {tab==='rules'&&saved&&<RuleTable detail={saved.detail} now={now??null}/>}
      {tab==='symbols'&&saved&&<SymbolFits detail={saved.detail} onOpen={onOpen}/>}
      {tab==='today'&&saved&&<TodayPicks detail={saved.detail} today={saved.today} asOf={saved.asOf} restricted={stance==='Hạn chế mua mới'} onOpen={onOpen}/>}
      {tab==='all'&&!cell&&<p>Chọn một ô có lệnh để xem từng rule và mở Backtest Lab cho mã cụ thể.</p>}
      {tab==='all'&&cell&&saved&&<div ref={explorer} tabIndex={-1}><FamilyExplorer key={cell.family.key+cell.regime} {...cell} detail={saved.detail} onOpen={onOpen} onBacktest={onBacktest} close={()=>pick(null)}/></div>}
      {tab==='all'&&<div className="hz-scroll family-matrix"><table><thead><tr><th>Họ chiến thuật</th>{Object.entries(REGIMES).map(([k,v])=><th key={k}>{v}{k===now?' (nay)':''}</th>)}</tr></thead>
        <tbody>{[...report.matrix].sort((a,b)=>column(b)-column(a)).map(row=>{const family=FAMILIES.find(f=>f.key===row.strategy)!;return <tr key={row.strategy}>
          <td><details><summary>{family.name}</summary><small>{family.note}<br/>Gồm {family.ids.length} rule: {family.ids.map(id=>SMART_PRESETS.find(p=>p.id===id)?.name??id).join('; ')}.</small></details></td>
          {row.cells.map(({regime,stat:s})=><td key={regime}>{!s?'—':<button aria-label={family.name+' · '+REGIMES[regime]+' · '+s.n+' lệnh · '+r(s.avgR)}
            aria-pressed={cell?.family.key===family.key&&cell.regime===regime}
            onClick={()=>pick({family,regime})}><b className={s.n<ENOUGH?'':s.avgR>0?'hz-up':'hz-down'}>{r(s.avgR)}</b><br/><small>{s.n} lệnh · {s.win.toFixed(0)}%<br/>gần đây {s.recentR===null?'—':r(s.recentR)}</small></button>}</td>)}</tr>;})}</tbody></table></div>}
      {tab==='all'&&<details><summary>Kiểm định ngoài mẫu theo trạng thái</summary>
        <p>Chọn họ sau 60 phiên, xét lại mỗi 20 phiên. Chỉ dùng lệnh đã thoát trước mỗi đoạn. Khoảng tin cậy cần ít nhất 10 phiên vào khác nhau. Kiểm định này chỉ áp dụng cho họ.</p>
        <div className="hz-scroll"><table><thead><tr><th>Trạng thái</th><th>Họ được chọn</th><th>Lệnh</th><th>Phiên vào</th><th>R bình quân</th><th>Khoảng 95%</th><th>Sụt vốn</th></tr></thead>
        <tbody>{report.validation.map(v=>{
          const rows=v.byStrategy.filter(s=>s.n);
          const label=REGIMES[v.regime]+' · '+v.sessions+' phiên';
          return rows.length?rows.map(s=><tr key={v.regime+s.strategy}><th>{label}</th>
            <td>{FAMILIES.find(f=>f.key===s.strategy)?.name}</td><td>{s.n}</td><td>{s.days}</td>
            <td>{r(s.avg!)}</td><td>{s.interval?.map(r).join(' đến ')??'Thiếu mẫu'}</td><td>{s.drawdown?.toFixed(2)}%</td></tr>):
            <tr key={v.regime}><th>{label}</th><td colSpan={6}>Chưa có lệnh ngoài mẫu</td></tr>;
        })}</tbody></table></div>
      </details>}
      <p><small>Sắp theo cột hiện tại. Chỉ rule khung ngày, chung một cách thoát (vào mở cửa phiên sau, cắt lỗ 2×ATR, giữ tối thiểu 3 phiên, dự kiến thoát sau 10 phiên, hoãn khi khóa sàn, phí khứ hồi 0,4%) để so được với nhau, nên khác kết quả Backtest Lab. Thử nhiều nhóm thì dễ có nhóm đẹp do may mắn.</small></p>
    </>}
  </section>;
}
