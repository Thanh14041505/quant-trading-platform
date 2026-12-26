import {useEffect,useState} from 'react';
import {ledger} from '../research/portfolio.mjs';
import {HoldingsToday} from '../research/HoldingsToday';
import type {Feed,Settings} from '../model';
import type {RecommendReport} from '../recommend/engine';
import type {TradingMembership} from '../workspace/sector-context';
import type {ParticipantHistoryRow} from '../institutional/participant-history';

export default function PositionAlerts({demo,feeds,settings,report,membership,participants,asOf}:{
 demo:boolean;feeds:Record<string,Feed>;settings:Settings;report:RecommendReport|null;
 membership:TradingMembership;participants:readonly ParticipantHistoryRow[];asOf:string;
}){
 const storage='tplus-ledger-v1-'+(demo?'demo':'live');
 const read=()=>{try{return localStorage.getItem(storage)??'';}catch{return null;}};
 const [,refresh]=useState(0);
 useEffect(()=>{
  const update=()=>refresh(n=>n+1);
  window.addEventListener('storage',update);
  window.addEventListener('trade-ledger-saved',update);
  return ()=>{
   window.removeEventListener('storage',update);
   window.removeEventListener('trade-ledger-saved',update);
  };
 },[]);
 const text=read();
 if(text===null)return <p className="warning">Không đọc được sổ giao dịch. Chưa xác minh vị thế.</p>;
 const book=ledger(text,asOf);
 if('error' in book)return <p className="warning">Sổ giao dịch · {book.error}</p>;
 const held=book.stocks.filter(p=>p.qty>0).map(p=>({...p,verified:demo||feeds[p.symbol]?.priceBasis==='ADJUSTED_OHLC'}));
 if(!held.length)return null;
 const current=report?.asOf===asOf?report:null;
 const bySector=new Map(current?.sectorFlow.map(sector=>[sector.name,sector]));
 return <section className="ov-card" aria-label="Cảnh báo vị thế đang giữ">
  <HoldingsToday {...{held,storage,feeds,settings,participants}} context={symbol=>[
   bySector.get(membership[symbol]?.name??''),current?.dividendNotices?.[symbol],
  ]}/>
 </section>;
}
