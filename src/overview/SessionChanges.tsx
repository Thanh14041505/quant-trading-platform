import {useEffect,useState} from 'react';
import {strategyKey as settingsKey} from '../desk/settings-key';
import {appendRecords,readObservation} from '../desk/storage';
import {price,type Settings} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import type {RecommendReport,TplusExecution} from '../recommend/engine';
import type {overviewMarket} from './market';

const journal='tplus-overview-changes-v1';
const labels={READY:'Đủ điều kiện',PROBE:'Thăm dò',WAIT:'Chờ',BLOCKED:'Bị chặn'};
type Market=ReturnType<typeof overviewMarket>;
type Snapshot={id:string;session:string;states:Record<string,TplusExecution['status']>;ma50:Market['ma50']};
export function snapshot(report:RecommendReport,market:Market,scope:string[],settings:Settings,session=market.asOf):Snapshot{
  const symbols=[...scope].sort();
  const missing=new Set(market.excluded);
  const states=Object.fromEntries(symbols.flatMap(s=>{
    const x=report.tplusExecution.get(s);
    return x&&!missing.has(s)&&!x.gates?.some(g=>g.id==='data')?[[s,x.status]]:[];
  }));
  return {id:JSON.stringify([session,symbols,settingsKey(settings)]),session,states,ma50:market.ma50};
}
export function changes(old:Snapshot,current:Snapshot,report:RecommendReport){
  const picks=[...(report.issued??[]),...report.watch];
  return Object.entries(current.states).flatMap(([symbol,state])=>{
    const previous=old.states[symbol];
    if(!previous||state===previous)return [];
    const p=picks.find(x=>x.symbol===symbol);
    const detail=report.tplusExecution.get(symbol)?.reason||p?.reasons?.[0]||p?.strategy;
    const zone=p?.buyZone?' · Vùng '+p.buyZone.map(price).join('–'):'';
    return [{symbol,state,label:labels[previous]+' → '+labels[state],detail:(detail??'')+zone}];
  }).sort((a,b)=>Object.keys(labels).indexOf(a.state)-Object.keys(labels).indexOf(b.state));
}
export function SessionChanges({scope,settings,market,report,onOpen}:{
  scope:string[];settings:Settings;market:Market;report:RecommendReport;onOpen:(s:string)=>void;
}){
  const [prior,setPrior]=useState<Snapshot>();
  const [error,setError]=useState('');
  const previous=vnDateFromUnix(market.benchmark.at(-2)!.time);
  const current=snapshot(report,market,scope,settings);
  const id=snapshot(report,market,scope,settings,previous).id;
  const complete=Object.keys(current.states).length>=scope.length*.7;
  useEffect(()=>{
    let live=true;
    if(!complete)return;
    setError('');
    async function sync(){
      await appendRecords(journal,[current]);
      const record=await readObservation<Snapshot>(journal,id);
      if(live)setPrior(record);
    }
    sync().catch(()=>{if(live)setError('Chưa đọc hoặc lưu được bản chốt phiên.');});
    return ()=>{live=false;};
  },[id,current.id,complete]);
  if(!complete)return <small>Cần ít nhất 70% rổ có dữ liệu cùng phiên để lưu thay đổi.</small>;
  if(error||prior?.id!==id)return <small>{error||'Chưa có bản chốt '+previous+' cùng rổ và cấu hình.'}</small>;
  const rows=changes(prior,current,report);
  const common=scope.filter(s=>prior.states[s]&&current.states[s]);
  if(common.length<scope.length*.7)return <small>Thiếu mẫu chung để so hai phiên · {common.length}/{scope.length} mã.</small>;
  const ma=scope.filter(s=>s in prior.ma50&&s in current.ma50);
  const delta=100*ma.reduce((sum,s)=>sum+Number(current.ma50[s])-Number(prior.ma50[s]),0)/ma.length;
  return <details className="session-changes" open={rows.length>0}>
    <summary>So với {previous} · {rows.length} mã đổi trạng thái T+ trên {common.length} mã chung {ma.length>=scope.length*.7&&' · Độ rộng MA50 '+(delta>0?'+':'')+delta.toFixed(1)+' đ.% trên '+ma.length+' mã'}</summary>
    <div>{rows.map(r=><button key={r.symbol} onClick={()=>onOpen(r.symbol)}>
      <b>{r.symbol} · {r.label}</b> {r.detail}</button>)}</div>
  </details>;
}
