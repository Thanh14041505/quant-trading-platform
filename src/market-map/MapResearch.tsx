import {useEffect,useState} from 'react';
import {ArrowLeft,ChevronRight} from 'lucide-react';
import type {AnalysisReply,AnalysisRequest} from '../analysis-pipeline';
import {settingsKey} from '../desk/settings-key';
import {fmt,price,type Analysis,type Feed,type Settings} from '../model';
import {profileKey,profileMatch} from '../strategy-lab/profiles';
import {useProfiles} from '../strategy-lab/profile-storage';
import {StockStudy} from './StockStudy';
import type {SectorContext} from '../workspace/sector-context';

export interface MapOrigin {
  sectorId:string;
  sectorName:string;
  group:string;
  groupName:string;
  horizon:number;
  view:string;
  asOf?:string;
  previousAsOf?:string;
  reason:string;
  change:string;
  missing?:string;
  provisional?:boolean;
  feed?:Feed;
  benchmark?:Feed;
  mode:'demo'|'live';
}

export interface MapPending {asOf?:string;computing:boolean;moved?:{symbol:string;groupName:string}}

interface Props {
  symbol:string;
  origin:MapOrigin;
  settings:Settings;
  pending:MapPending|null;
  sectorContext?:SectorContext;
  onBack:()=>void;
}

const matrixNames:Record<string,string>={
  flow:'CMF20 × RS',rotation:'RS × ΔRS5',supply:'Cầu–cung × giá/MA20',
};

export function MapResearch({symbol,origin,settings,pending,sectorContext,onBack}:Props) {
  const {feed,benchmark,mode}=origin;
  const [analysis,setAnalysis]=useState<Analysis>();
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const key=profileKey(settings,mode),profiles=useProfiles(key);
  const saved=profiles.items[symbol];

  useEffect(()=>{
    if(!feed?.candles.length)return;
    let worker:Worker|undefined;
    try {
      worker=new Worker(new URL('../analysis.worker.ts',import.meta.url),{type:'module'});
      worker.onmessage=({data}:MessageEvent<AnalysisReply>)=>{
        const result=data.results[symbol];
        if(result)setAnalysis({...result,feed,analysisSettingsKey:settingsKey(settings)});
        else setError(data.errors[symbol]||'Worker chưa trả phân tích cho mã này.');
        worker?.terminate();
      };
      worker.onerror=worker.onmessageerror=()=>{
        setError('Không dựng được phân tích từ dữ liệu của lượt quét này.');
        worker?.terminate();
      };
      const request:AnalysisRequest={job:1,epoch:1,detail:true,research:true,patch:{[symbol]:feed},benchmark,settings,mode};
      worker.postMessage(request);
    } catch {
      worker?.terminate();
      setError('Không khởi động được phân tích từ dữ liệu đã tải.');
    }
    return()=>worker?.terminate();
  },[feed,benchmark,settings,symbol,mode,attempt]);

  const loading=!!feed?.candles.length&&!analysis&&!error;
  const missing=error||(!feed?.candles.length?origin.missing||'Chưa có nến giá cho mã này. Quét lại hoặc tải lại phần còn thiếu trong Scanner.':undefined);
  const current=feed?.candles.at(-1)?.close;
  const profile=analysis?{match:profileMatch(analysis,saved,benchmark,key),cut:saved?.cut}:undefined;
  return <div className="map-research">
    <div className="map-research-top">
      <button type="button" className="button ghost" onClick={onBack}><ArrowLeft size={16}/> Về Market Map</button>
      <nav aria-label="Nguồn từ Market Map" className="map-research-path">
        <span>{origin.sectorName}</span><ChevronRight size={13} aria-hidden="true"/><strong>{origin.groupName}</strong>
      </nav>
    </div>
    <header className="map-research-heading">
      <div>
        <h1>{symbol} {current!=null&&<small>{price(current)} nghìn VNĐ</small>} {analysis&&<span className={analysis.row.changePct>=0?'positive':'negative'}>{analysis.row.changePct>=0?'+':''}{fmt(100*analysis.row.changePct,2)}%</span>}</h1>
        <div className="map-research-source">{mode==='demo'&&<b>DEMO · Dữ liệu tổng hợp</b>}<span>Market Map {origin.asOf||'chưa có phiên'} · RS{origin.horizon} · {matrixNames[origin.view]||origin.view}</span>{feed&&<span>Giá {feed.sessionDate} · {feed.source}{origin.provisional?' · Nến D tạm tính':''}</span>}</div>
      </div>
    </header>
    {pending&&<div className="map-research-update" role="status">
      {pending.computing?'Market Map đang tính kết quả mới.':`Market Map có kết quả mới${pending.asOf?' cho phiên '+pending.asOf:''}.`} {!pending.computing&&pending.moved&&`${pending.moved.symbol} chuyển sang nhóm ${pending.moved.groupName}. `}Bạn đang đọc theo lượt đã mở. Về Market Map để chọn cập nhật.
    </div>}
    <div className="map-research-origin">
      <p><b>Vì sao có mặt</b> {origin.reason}</p>
      <p><b>So với phiên trước{origin.previousAsOf?' '+origin.previousAsOf:''}</b> {origin.change}</p>
    </div>
    <StockStudy a={analysis} symbol={symbol} settings={settings} profile={profile} sectorContext={sectorContext} sectorAsOf={origin.asOf}
      profileError={profiles.error} loading={loading} missing={missing}
      chartEmpty={<section className="panel map-research-empty" aria-live="polite">
        <h2>{loading?'Đang dựng đồ thị':'Chưa có đồ thị'}</h2>
        <p>{loading?`Đang phân tích ${symbol} từ dữ liệu của lượt quét đã mở.`:missing}</p>
        {error&&<button type="button" className="button ghost" onClick={()=>{setError('');setAttempt(value=>value+1);}}>Thử dựng lại</button>}
      </section>}/>
  </div>;
}
