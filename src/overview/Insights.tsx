import {useMemo,useState} from 'react';
import {ArrowUpRight,ChartColumn,Landmark} from 'lucide-react';
import {actorCoverage,actorNet} from '../institutional/ParticipantSummary';
import type {ParticipantHistoryRow,ParticipantPeriod} from '../institutional/participant-history';
import {Heat,Periods} from './Heat';
import {Hold} from './Hold';
import {Highlights} from './SessionHighlights';
import './insights.css';
import type {Feed} from '../model';
import type {TradingMembership} from '../workspace/sector-context';
import {signed,tint} from './IndexChart';
import type {overviewMarket} from './market';
import {cachedParticipants} from './evidence';
import type {ScanSummary} from './signals';

import type {FilterProps} from './LiquidityFilter';

export interface Props extends FilterProps {
  apiKey:string;
  active:boolean;
  demo:boolean;
  market:ReturnType<typeof overviewMarket>;
  feeds:Record<string,Feed>;
  membership:TradingMembership;
  participants:ParticipantHistoryRow[];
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

function Participants({participants,market,demo}:Props){
  const [period,setPeriod]=useState<ParticipantPeriod>(1);
  const history=useMemo(()=>demo?null:cachedParticipants(participants,market.quotes.map(q=>q.symbol),market.benchmark,market.asOf),
    [demo,participants,market]);
  return <section className="ov-card ov-wide">
    <div className="ov-head">
      <h2><Landmark size={18}/> Giao dịch ròng</h2>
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
  const {flow,market}=props;
  const positive=flow.filter(r=>r.value>0).slice(0,3);
  const negative=flow.filter(r=>r.value<0).reverse().slice(0,3);
  return <div className="ov-grid ov-insights">
    <Heat {...props}/>
    <Highlights {...props}/>
    <section className="ov-card">
      <div className="ov-head"><h2><ChartColumn size={18}/> Áp lực dòng tiền</h2>
        <a href="#money-flow">Money Flow <ArrowUpRight size={14}/></a></div>
      <p>CMF20 · {flow.length}/{market.quotes.length} mã. Ước lượng từ giá và khối lượng.</p>
      <Ranks rows={[...positive,...negative]} format={signed}/>
      {!positive.length&&!negative.length&&<p>{flow.length?'CMF20 bằng 0 ở các mã có số liệu.':'Chưa có CMF20 cùng phiên.'}</p>}
    </section>
    <Hold {...props}/>
    <Participants {...props}/>
  </div>;
}
