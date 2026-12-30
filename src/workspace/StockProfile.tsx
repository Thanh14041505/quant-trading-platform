import {Detail} from '../decision/Reasons';
import {useMemo,useState,type ReactNode} from 'react';
import {InvestmentRead} from '../decision/InvestmentRead';
import {ticketEntry} from '../execution';
import {billions,displayHistory} from '../institutional/display';
import {participantCalendar} from '../institutional/participant-history';
import type {ParticipantHistoryClient} from '../institutional/client';
import type {DecisionRecord} from '../decision/record';
import type {RecommendReport,HoldEvidence} from '../recommend/engine';
import {SymbolSectorWave} from '../recommend/SectorWaveRead';
import type {SectorContext} from './sector-context';
import {price,type Analysis} from '../model';
import {useRegime} from '../overview/regime-store';
import {REGIMES,STRATEGIES} from '../overview/regime-lab';
import {vnDateFromUnix} from '../quant/dates';
import './stock-profile.css';

const tabs={price:'Giá và vùng mua',sector:'Ngành',actors:'Tổ chức',fund:'Cơ bản',income:'Cổ tức',study:'Backtest',strategy:'Các chiến thuật',safety:'Rủi ro T+',saving:'Luận điểm dài hạn',criteria:'Điều kiện'} as const;
type Tab=keyof typeof tabs;

function Evidence({conclusion,reason,data,link,action}:{
  conclusion:string;reason:string;data?:ReactNode;link?:{href:string;label:string};action?:ReactNode;
}){
  return <div className="stock-profile-evidence">
    <strong>{conclusion}</strong>
    <p>{reason}</p>
    {data&&<details><summary>Xem số liệu gốc</summary>{data}</details>}
    {link&&<a className="button ghost" href={link.href}>{link.label}</a>}
    {action}
  </div>;
}

const pct=(value:number|null|undefined)=>value==null?'Thiếu':value.toLocaleString('vi-VN',{maximumFractionDigits:2})+'%';

export default function StockProfile({active,decision,sectorContext,participants,financial,report,openBacktest,children}:{
  active:Analysis;decision?:DecisionRecord;sectorContext:SectorContext;participants:ParticipantHistoryClient;
  financial?:HoldEvidence;report:RecommendReport|null;openBacktest:()=>void;children:ReactNode;
}){
  const [tab,pick]=useState<Tab>('price');
  const {symbol}=active.row,day=active.feed.sessionDate;
  const profile=report?.investment?.day===day?report.investment.profiles.get(symbol):undefined;
  const sector=sectorContext.bySymbol[symbol]?.industry;
  const ticket=decision?.finalTicket??decision?.rawTicket??active.ticket;
  const zone=ticketEntry(ticket);
  const {benchmark,rows,display}=participants;
  const flows=useMemo(()=>displayHistory({calendar:participantCalendar(benchmark),rows,symbols:[symbol],asOf:display.day}),
    [benchmark,rows,symbol,display.day]);
  const window=flows.bySymbol[symbol]?.windows[display.period];
  const incomes=(report?.horizonRun?.records??report?.horizonRecords??[]).find(row=>
    row.symbol===symbol&&row.horizon==='INCOME'&&row.evidence.session===day);
  const fund=financial?.day===day?financial:undefined;
  const match=useRegime();
  const hasStudy=match?.quotes.some(q=>{
    const last=q.sessions.at(-1);
    return q.symbol===symbol&&last&&vnDateFromUnix(last.time)===day;
  });
  const fit=hasStudy?match?.report.fits.find(row=>row.symbol===symbol):undefined;
  const actorName=(net:number|null|undefined)=>net==null?'thiếu dữ liệu':billions(net)+' tỷ';
  return <>
    <section className="panel stock-profile" aria-label="Hồ sơ mã">
      <header><div><h2>{symbol}</h2><p>{sector?.name||'Thiếu phân ngành'} · Phiên {day}</p></div>
        <div><small>Giá quan sát · nghìn đ</small><strong>{price(active.row.price)}</strong></div></header>
      {profile&&<InvestmentRead profile={profile}/>}
      <div role="group" aria-label="Thông tin chi tiết mã" className="stock-profile-tabs">
        {(Object.keys(tabs) as Tab[]).map(key=><button type="button" key={key} aria-pressed={key===tab} onClick={()=>pick(key)}>{tabs[key]}</button>)}
      </div>
      {['strategy','safety','saving','criteria'].includes(tab)&&<Detail tab={tab} profile={profile}/>}
      {tab==='price'&&<Evidence conclusion={decision?.finalStatus==='READY'?'Có thể mua theo quyết định phiên':
        decision?.finalStatus==='PROBE'?'Có thể thăm dò theo quyết định phiên':'Điều kiện mua cần đối chiếu'}
        reason={decision?.nextCondition??active.reason} data={<dl><dt>Vùng theo ticket · nghìn đ</dt>
          <dd>{zone?price(zone.low)+' – '+price(zone.high):'Chưa có vùng đủ căn cứ'}</dd>
          <dt>Mốc vô hiệu · nghìn đ</dt><dd>{ticket?.sl!=null?price(ticket.sl):'Thiếu'}</dd>
          <dt>Nguồn giá</dt><dd>{active.feed.source} · {day}</dd></dl>}
        link={{href:'#scanner-list',label:'Mở T+ Scanner'}}/>}
      {tab==='sector'&&<Evidence conclusion={sector?.name??'Thiếu dữ liệu ngành'}
        reason="Đọc nhóm ngành và độ lan tỏa so với rổ đã quét."
        data={<SymbolSectorWave context={sectorContext} symbol={symbol} asOf={day} detail/>}
        link={{href:'#money-flow',label:'Mở Money Flow'}}/>}
      {tab==='actors'&&<Evidence conclusion={window?.foreign.net!=null&&window?.proprietary.net!=null
        ?`Ngoại ${actorName(window.foreign.net)} · Tự doanh ${actorName(window.proprietary.net)}`:'Chưa đủ dữ liệu hai bên'}
        reason={flows.asOf?`Kỳ ${display.period} phiên đến ${flows.asOf} · Ngoại ${window?.foreign.covered??0}/${display.period} · Tự doanh ${window?.proprietary.covered??0}/${display.period}`:'Chưa có lịch VNINDEX đã chốt.'}
        data={window&&<dl><dt>Khối ngoại</dt><dd>{actorName(window.foreign.net)}</dd><dt>Tự doanh</dt><dd>{actorName(window.proprietary.net)}</dd></dl>}
        link={{href:'#institutional',label:'Mở Ngoại & tự doanh'}}/>}
      {tab==='fund'&&<Evidence conclusion={fund?(fund.quality?'Đạt bộ tiêu chí chất lượng ngành':'Chưa đạt đủ tiêu chí chất lượng ngành'):'Thiếu dữ liệu cơ bản cùng phiên'}
        reason={fund?.qualityFailures?.join(' · ')||fund?.qualityText||'Đối chiếu báo cáo và định giá trong Fundamental & Hold.'}
        data={fund&&<dl><dt>{fund.metric==='pb'?'P/B':'P/E'}</dt><dd>{fund.multiple.toFixed(2)}× · {fund.day}</dd>
          <dt>So nhóm tham chiếu</dt><dd>{fund.reference.toFixed(2)}× · {fund.basis}</dd><dt>ROE / ROA</dt><dd>{pct(fund.roe==null?null:fund.roe*100)} / {pct(fund.roa==null?null:fund.roa*100)}</dd></dl>}
        link={{href:'#hold',label:'Mở Fundamental & Hold'}}/>}
      {tab==='income'&&<Evidence conclusion={incomes?.evidence.yieldPct==null?'Thiếu lợi suất cổ tức cùng phiên':
        `Lợi suất cổ tức ${pct(incomes.evidence.yieldPct)}`}
        reason={incomes?.reason||'Cần lịch cổ tức tiền mặt và giá gốc cùng phiên.'}
        data={incomes?.evidence.yieldPct!=null&&<dl><dt>Lợi suất</dt><dd>{pct(incomes.evidence.yieldPct)}</dd>
          <dt>Nhận dữ liệu</dt><dd>{incomes.evidence.incomeObservedAt==null?'Thiếu thời điểm':new Date(incomes.evidence.incomeObservedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</dd></dl>}
        link={{href:'#hold',label:'Mở cổ tức trong Fundamental & Hold'}}/>}
      {tab==='study'&&<Evidence conclusion={fit?STRATEGIES[fit.strategy]:hasStudy?'Chưa có chiến thuật đủ bằng chứng':'Chưa chạy backtest cho phiên này'}
        reason={fit&&match?.report.current?`${REGIMES[match.report.current]} · ${fit.n} lệnh trong mẫu của mã.`:'Có thể chạy nghiên cứu riêng cho mã ở Backtest Lab.'}
        data={fit&&<dl><dt>Kỳ vọng sau co về ngành</dt><dd>{fit.score.toFixed(2)}R · {fit.n} lệnh</dd></dl>}
        action={<button type="button" className="button ghost" onClick={openBacktest}>Mở Backtest Lab cho {symbol}</button>}/>}
    </section>
    <div hidden={tab!=='price'}>{children}</div>
  </>;
}
