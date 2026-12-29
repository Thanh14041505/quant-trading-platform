import {transferBoard} from '../quant/hnx-transfer';
import {ftseNotice} from '../overview/events';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ChartColumn,ScanLine} from 'lucide-react';
import {loadUniverse} from '../hold/client.mjs';
import {fmt} from '../model';
import {calendarLagDays,formatVnSession,vnDateFromUnix} from '../quant/dates';
import {loadMarketCaps} from '../workspace/market-caps';
import {closeExtreme,contraction,contractionConfig as dry,impact,streak} from './highlights';
import {signed,tint} from './IndexChart';
import type {Props} from './Insights';
import {volumeLeaders} from './market';

const tabs={
  extremes:['Sát đỉnh / đáy','Tăng sát đỉnh','Giảm sát đáy','Giá tăng đóng ở 10% trên cùng hoặc giá giảm đóng ở 10% dưới cùng biên độ phiên.'],
  streaks:['Chuỗi tăng / giảm','Tăng liên tiếp','Giảm liên tiếp','Từ 3 phiên liên tiếp, xét tối đa 10 phiên. Hiển thị biến động lũy kế của chuỗi.'],
  dry:['Co khối lượng','','',`Phiên gốc tăng ≥ ${dry.risePct}% và RVOL20 ≥ ${fmt(dry.minRatio,1)}×. Xác nhận từ phiên thứ 2 khi KL bình quân sau đó giảm ≥ ${dry.minDropPct}% so với phiên gốc và KL phiên xét thấp hơn phiên đầu sau đó. Giữ mã đến khi giá đóng cửa vượt đỉnh, thủng đáy, hoặc khối lượng một phiên vượt phiên gốc.`],
  moves:['Top giá','Tăng mạnh','Giảm mạnh','Thay đổi so với đóng cửa phiên trước · Khối lượng triệu cổ phiếu.'],
  volume:['Bùng nổ / KL thấp','Bùng nổ ≥ 2×','KL thấp ≤ 0,7×','RVOL20 so với 20 phiên trước. Loại phiên không có giao dịch.'],
  impact:['Tác động VN-Index','Kéo lên','Kéo xuống',''],
};
type Tab=keyof typeof tabs;
type Click=Pick<Props,'ready'|'onOpen'>;
interface Bar {symbol:string;value:number;detail:string;rank?:number}
function Pair({tab,left,right,format,ready,onOpen}:Click&{
  tab:Tab;left:Bar[];right:Bar[];format:(v:number)=>string;
}){
  const scale=Math.max(...left.concat(right).map(r=>Math.abs(r.value)),0);
  return <div className="ov-pair">{[left,right].map((rows,index)=>
    <div key={index} className={tab==='volume'?'ov-cyan':index?'fall':'rise'}>
      <h3>{tabs[tab][1+index]} <small>· {rows.length} mã</small></h3>
      {rows.slice(0,10).map(r=><button key={r.symbol} disabled={!ready.has(r.symbol)} onClick={()=>onOpen(r.symbol)}>
        <strong>{r.symbol}</strong><i aria-hidden="true"><i style={{width:(scale?Math.abs(r.value)/scale*100:0)+'%'}}/></i>
        <small>{r.detail}</small><b>{format(r.value)}</b>
      </button>)}
      {!rows.length&&<p>Chưa có mã phù hợp.</p>}
    </div>)}</div>;
}

function Contractions({market,ready,onOpen}:Props){
  const rows=useMemo(()=>market.quotes.flatMap(q=>contraction(q)??[])
    .sort((a,b)=>a.age-b.age||b.ratio-a.ratio||a.symbol.localeCompare(b.symbol)),[market.quotes]);
  if(!rows.length)return <p>Không có mã thỏa điều kiện trong rổ khớp phiên.</p>;
  return <>
    <div className="ov-head"><h3>Đang theo dõi · {rows.length} mã</h3>
      <small>KL bình quân so với phiên gốc · Giá tính bằng đồng</small></div>
    <div className="ov-contractions">
      <div><span>Mã</span><span>Phiên nổ</span><span>Tuổi · mức co khi xác nhận</span><span>KL TB hiện tại so gốc</span>
        <span>KL phiên cuối</span><span>Giá hiện tại</span><span>Đáy – đỉnh phiên nổ</span><span>Vị trí trong biên</span></div>
      {rows.map(r=><button key={r.symbol} disabled={!ready.has(r.symbol)} onClick={()=>onOpen(r.symbol)}>
        <strong>{r.symbol}</strong>
        <span><b className="rise">{signed(r.rise)}% · {fmt(r.ratio,1)}×</b><small>{formatVnSession(r.time)}</small></span>
        <span>{r.age} phiên<small>xác nhận {formatVnSession(r.confirmedAt)} · −{fmt(r.confirmedDrop,1)}%</small></span>
        <span>{signed(-r.drop)}%</span><span>{r.lastVolume===0?"Không giao dịch":fmt(r.lastVolume,1)+"%"}</span>
        <span><b>{r.price.toLocaleString('vi-VN')}</b><small className={tint(r.change)}>từ {r.origin.toLocaleString('vi-VN')} ({signed(r.change)}%)</small></span>
        <span>{r.low.toLocaleString('vi-VN')} – {r.high.toLocaleString('vi-VN')}</span>
        <span>{fmt(r.position,0)}%<small>{r.position>=75?'sát đỉnh':r.position<=25?'sát đáy':'giữa biên'}</small></span>
      </button>)}
    </div>
  </>;
}

function Impact({market,demo,apiKey,active,ready,onOpen}:Props){
  const [result,setResult]=useState<ReturnType<typeof impact>>();
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const request=useRef<AbortController|null>(null);
  useEffect(()=>{
    if(!active)setBusy(false);
    return ()=>request.current?.abort();
  },[active]);
  const prev=market.benchmark.at(-2)!;
  const delta=market.benchmark.at(-1)!.close-prev.close;
  const current=!demo&&calendarLagDays(market.asOf)===0;
  async function calculate(){
    const controller=new AbortController();
    request.current=controller;
    setBusy(true);setMessage('');setResult(undefined);
    try{
      const options={signal:controller.signal,apiKey};
      const universe=await loadUniverse(options);
      const hose=universe.rows.filter(r=>(transferBoard(r.code,market.asOf)??r.floor)==='HOSE').map(r=>r.code);
      if(!hose.length||universe.responses.some(r=>r.rejected||r.fetchedAt>Date.now()))throw Error();
      const previous=vnDateFromUnix(prev.time);
      const caps=await loadMarketCaps(hose,previous,options);
      if(controller.signal.aborted)return;
      const data=impact(market.quotes,hose,caps.observations.filter(c=>c.fetchedAt<=Date.now()),previous,prev.close);
      if(!data?.rows.length)throw Error();
      setResult(data);
      if(caps.issues.length)setMessage('Một số lô vốn hóa không tải được.');
    }catch{
      if(!controller.signal.aborted)setMessage('Chưa đủ dữ liệu HOSE và vốn hóa đúng phiên trước. Hãy thử lại sau.');
    }finally{if(!controller.signal.aborted)setBusy(false);}
  }
  const rows=result?.rows.map(r=>({...r,detail:signed(r.change)+'%'}))??[];
  return <>
    <div className="ov-head">
      <h3>VN-Index · <b className={tint(delta)}>{signed(delta)} điểm</b></h3>
      {current&&<button className="ov-link" disabled={busy} onClick={calculate}>{busy?'Đang tải vốn hóa…':'Tính theo vốn hóa HOSE ↗'}</button>}
    </div>
    <p>Ước tính theo vốn hóa HOSE phiên trước và biến động giá trong rổ quét. Trọng số có thể khác chỉ số chính thức.
      {!current&&' Chỉ tính cho phiên thực đã chốt hôm nay vì danh sách niêm yết là danh sách hiện tại.'}</p>
    {message&&<p role="status">{message}</p>}
    {result&&<>
      <p>Vốn hóa {result.covered}/{result.listed} mã HOSE · Khớp giá {rows.length} mã trong rổ · {result.points?'Đơn vị điểm ước tính.':'Thiếu vốn hóa toàn sàn. Chỉ tính đóng góp theo điểm % vào nhóm có vốn hóa, không quy ra điểm VN-Index.'}</p>
      <Pair tab="impact" left={rows.filter(r=>r.value>0).sort((a,b)=>b.value-a.value)}
        right={rows.filter(r=>r.value<0).sort((a,b)=>a.value-b.value)}
        format={n=>result.points?signed(n):(n>0?'+':'')+fmt(n,3)+' đpt'} {...{ready,onOpen}}/>
    </>}
  </>;
}

function Leaders({market,ready,onOpen,tab}:Props&{tab:Tab}){
  const {quotes}=market;
  let left:Bar[],right:Bar[];
  if(tab==='volume'){
    const entries=(filter:'spike'|'dry')=>volumeLeaders(quotes,filter).map(q=>({symbol:q.symbol,value:q.rvol20,detail:signed(q.change)+'%'}));
    left=entries('spike');right=entries('dry');
  }else{
    const rows:Bar[]=quotes.flatMap((q):Bar[]=>{
      const symbol=q.symbol;
      if(tab==='streaks'){
        const run=streak(q);
        return run?[{symbol,value:run.change,detail:run.count+' phiên',rank:run.count}]:[];
      }
      const position=tab==='extremes'?closeExtreme(q):null;
      if(tab==='extremes'&&position==null)return [];
      return [{symbol,value:q.change,detail:position==null?fmt(q.volume/1e6,2)+' tr':fmt(position*100,0)+'% biên'}];
    }).sort((a,b)=>(b.rank??0)-(a.rank??0)||Math.abs(b.value)-Math.abs(a.value)||a.symbol.localeCompare(b.symbol));
    left=rows.filter(r=>r.value>0);right=rows.filter(r=>r.value<0);
  }
  return <Pair {...{tab,left,right,ready,onOpen}} format={n=>tab==='volume'?fmt(n,2)+'×':signed(n)+'%'}/>;
}

export function Highlights(props:Props){
  const [tab,setTab]=useState<Tab>('extremes');
  return <section className="ov-card ov-wide ov-highlights">
    <div className="ov-head"><h2>{tab==='impact'?<ChartColumn size={18}/>:<ScanLine size={18}/>} Cổ phiếu nổi bật</h2>
      <small>Rổ khớp phiên · {props.market.quotes.length} mã</small></div>
    <div className="ov-switch" role="group" aria-label="Góc nhìn cổ phiếu">{(Object.keys(tabs) as Tab[]).map(key=>
      <button key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{tabs[key][0]}</button>)}</div>
    {tab==='impact'?<Impact key={props.market.asOf} {...props}/>:<>
      <p>{tabs[tab][3]}</p>
      {(tab==='dry'||tab==='volume')&&ftseNotice(props.market.asOf)&&<p className="warning">{ftseNotice(props.market.asOf)}</p>}
      {tab==='dry'?<Contractions {...props}/>:<Leaders {...props} tab={tab}/>}
    </>}
  </section>;
}
