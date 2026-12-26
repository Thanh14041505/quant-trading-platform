import {ftseNotice} from '../overview/events';
import {useMemo,useState} from 'react';
import {ArrowUpRight,ChartColumn,Landmark} from 'lucide-react';
import {actorCoverage,actorNet} from '../institutional/ParticipantSummary';
import type {ParticipantHistoryRow,ParticipantPeriod} from '../institutional/participant-history';
import {Heat,Periods} from './Heat';
import {Hold} from './Hold';
import {Highlights} from './SessionHighlights';
import './insights.css';
import {FlowPressure} from './FlowPressure';
import type {Feed} from '../model';
import type {TradingMembership} from '../workspace/sector-context';
import {signed,tint} from './IndexChart';
import type {overviewMarket} from './market';
import {displayHistory,type DisplayWindow} from '../institutional/display';
import {participantCalendar} from '../institutional/participant-history';
import type {ScanSummary} from './signals';

import type {FilterProps} from './LiquidityFilter';

export interface Props extends FilterProps {
  apiKey:string;
  active:boolean;
  demo:boolean;
  market:ReturnType<typeof overviewMarket>;
  feeds:Record<string,Feed>;
  membership:TradingMembership;
  participants:ParticipantHistoryRow[];scanSymbols?:string[];display?:DisplayWindow;
  ready:Set<string>;
  onOpen:(symbol:string)=>void;
  flow:ScanSummary['flow'];
}

function Ranks({rows,format}:{rows:{symbol:string;value:number}[];format:(n:number)=>string}){
  const scale=Math.max(...rows.map(r=>Math.abs(r.value)),0);
  return <div className="ov-ranks">{rows.map(({symbol,value})=><div key={symbol} className={tint(value)}>
    <strong>{symbol}</strong><i aria-hidden="true"><i style={{width:(scale?100*Math.abs(value)/scale:0)+'%'}}/></i><b>{format(value)}</b>
  </div>)}</div>;
}

function Participants({participants,market,demo,scanSymbols,display,feeds}:Props){
  const [local,setLocal]=useState<ParticipantPeriod>(5);
  const {period,setPeriod,day:displayDay}=display??{period:local,setPeriod:setLocal,day:""};
  const history=useMemo(()=>demo||!participants.length?null:displayHistory({rows:participants,symbols:scanSymbols??market.quotes.map(q=>q.symbol),calendar:participantCalendar(feeds.VNINDEX),asOf:displayDay}),
    [demo,participants,market,scanSymbols,displayDay,feeds]);
  return <section className="ov-card ov-wide">
    <div className="ov-head">
      <h2><Landmark size={18}/> Giao dịch ròng {history?.asOf}</h2>
      {history&&<Periods label="Kỳ giao dịch ròng" period={period} change={setPeriod}/>}
      <a href="#institutional">Ngoại &amp; Tự doanh <ArrowUpRight size={14}/></a>
    </div>
    {!history?<p>{demo?'Demo không có số liệu giao dịch của tổ chức.':'Mở Ngoại & Tự doanh để đồng bộ giao dịch trong rổ.'}</p>:
      <div className="ov-actors">{(['foreign','proprietary'] as const).map(actor=>{
        const window=history.scope.windows[period][actor];
        const {buyers,sellers,currentEligible}=history.windows[period].rankings[actor];
        const rows=[...buyers.slice(0,3),...sellers.slice(0,3)].map(r=>({symbol:r.symbol,value:r.net}));
        return <div key={actor}>
          <div className="ov-head"><h3>{actor==='foreign'?'Khối ngoại':'Tự doanh'}</h3>
            <b className={window.observedNet==null?'':tint(window.observedNet)}>{actorCoverage(window)}</b>
          </div>
          <p>{window.covered}/{window.expected} lượt mã–phiên · {currentEligible} mã đủ {period} phiên để xếp hạng</p>
          <Ranks rows={rows} format={actorNet}/>
        </div>;
      })}</div>}
  </section>;
}

export default function Insights(props:Props){
  const {market}=props;
  return <div className="ov-grid ov-insights">
    <Heat {...props}/>
    <Highlights {...props}/>
    <section className="ov-card">
      <div className="ov-head"><h2><ChartColumn size={18}/> Áp lực dòng tiền</h2>
        <a href="#money-flow">Money Flow <ArrowUpRight size={14}/></a></div>
      {ftseNotice(market.asOf)&&<p className="warning">{ftseNotice(market.asOf)}</p>}
      <FlowPressure symbols={market.quotes.map(q=>q.symbol)} feeds={props.feeds} benchmark={market.benchmark} ready={props.ready} onOpen={props.onOpen}/>
    </section>
    <Hold {...props}/>
    <Participants {...props}/>
  </div>;
}
