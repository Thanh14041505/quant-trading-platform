import type {Feed} from '../model';
import type {PolicySeriesReport,PolicyArchive} from '../decision/policy-series';
import type {Candle} from '../quant/types';
import {vnDateFromUnix as day,sessionIndex} from '../quant/dates';
import {lockedSide} from '../quant/fills';
import {closedDaily} from '../money-flow/pack';
import {estimate,meetsLimits} from '../entry-pricing';
import {forwardWindow} from '../desk/forward-window';
import {HORIZONS,scoreForward,type ForwardSignal,type Outcome} from '../signal-events/forward';
import {quantile,unitRisk} from '../signal-events/path';
import {effectiveSample,evidenceProtocol,hierarchicalWalk,purgedFolds,strategyEvidence,type EvidenceOutcome} from './strategy-evidence';

export const setupEvidenceProtocol={id:'SETUP-EVIDENCE-1',horizons:HORIZONS,train:40,test:20,tpPercentile:.6,minClusters:30};
type Source=ForwardSignal['source'];
type Closed=Extract<Outcome,{state:'CLOSED'}>;
export interface SetupCase {
 id:string;symbol:string;setup:string;source:Source;session:string;revision:string;signalOn:string|null;confirmedOn:string|null;
 ticket?:ForwardSignal;issued:boolean;validUntil?:string;
}
const key=(source:Source,setup:string)=>source+'/'+setup;
const mean=(xs:number[])=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const exposure=(source:Source,setup:string)=>source==='STRUCTURE'?setup.split(':',1)[0]:setup;

export function archivedCases(report:PolicySeriesReport,archive:PolicyArchive){
 if(report.kind!=='RECONSTRUCTED_POLICY_PORTFOLIO'||report.schema!==1||!report.sessions.length||report.blockedEconomics)
  throw Error('Cần báo cáo replay có dữ liệu mô phỏng đã đối chiếu.');
 const current=report.variants.find(v=>v.name==='CURRENT');
 const account=current?.accounts.find(a=>!a.grossCap);
 if(!account)throw Error('Thiếu tài khoản đối chứng CURRENT.');
 const bySignal=new Map(account.reservations.map(o=>[o.date+'/'+o.symbol,o]));
 const {buyFee,sellFee,sellTax,slippage}=report.manifest.settings;
 const costs={buyFee,sellFee,sellTax,slippage:slippage*(account.options.scenario==='CONSERVATIVE'?2:1)};
 const cases:SetupCase[]=[];
 let missingConfirmations=0;
 for(const s of report.sessions){
  const variant=s.variants.find(x=>x.name==='CURRENT');
  if(!variant||!s.revision)continue;
  for(const r of variant.rows){
   if(!r.confirmed)missingConfirmations++;
   const candidates=new Map<string,SetupCase>();
   for(const event of r.confirmed??[]){
    const k=key(event.source,event.setup);
    candidates.set(k,{id:r.decisionId+'/'+k,symbol:r.symbol,setup:event.setup,source:event.source,session:s.date,
     revision:s.revision.runId,signalOn:event.signalOn,confirmedOn:event.confirmedOn,issued:false});
   }
   if(r.issued&&r.setup&&r.source){
    const k=key(r.source,r.setup);
    const order=bySignal.get(s.date+'/'+r.symbol);
    const placed=r.order?.ticket??order?.ticket;
    const stop=r.order?.stop??order?.stop;
    const feed=archive.feeds[r.symbol],bar=feed?.candles[sessionIndex(feed.candles,s.date)];
    const exchange=report.manifest.exchanges[r.symbol];
    const base=candidates.get(k)??{id:r.decisionId+'/'+k,symbol:r.symbol,setup:r.setup,source:r.source,session:s.date,
     revision:s.revision.runId,signalOn:null,confirmedOn:null,issued:false};
    const ticket:ForwardSignal|undefined=placed&&stop!=null&&feed&&bar&&exchange?
     {id:base.id,symbol:r.symbol,session:s.date,observedAt:s.revision.observedAt,knownAt:s.revision.observedAt,
      source:r.source,status:r.status==='PROBE'?'PROBE':'READY',score:0,regime:s.marketRegime??placed.regime,playbook:r.setup,vsa:'',
      close:bar.close,low:placed.low,high:placed.high,stop,target:placed.tp1,shares:placed.shares,limits:placed.limits,atr:placed.atr,
      costs,exchange,minSellSessions:account.options.minSellSessions,provider:feed.source}:undefined;
    candidates.set(k,{...base,issued:true,ticket,...(placed?.expiresOn?{validUntil:placed.expiresOn}:{})});
   }
   cases.push(...candidates.values());
  }
 }
 const portfolio=current?.accounts.map(a=>({grossCap:a.grossCap,returnPct:a.metrics.netReturnPct,closed:a.metrics.closed,
  allocated:a.metrics.allocated,filled:a.metrics.filled,drawdownPct:a.metrics.maxDrawdownPct}))??[];
 return {cases,missingConfirmations,portfolio};
}

export function forwardCases(tickets:readonly ForwardSignal[],asOf:string,settingsId:string,revision?:string){
 const cutoff=Date.parse(asOf+'T23:59:59.999+07:00');
 const observed=tickets.filter(t=>t.observedAt<=cutoff&&t.knownAt<=cutoff);
 const tagged=observed.filter(t=>t.decision?.settingsId);
 const anchor=tagged.find(t=>t.decision?.revision===revision)?.decision?.settingsId??settingsId;
 const compatible=tagged.filter(t=>t.decision!.settingsId===anchor);
 const cases=compatible.flatMap(t=>t.decision?.setup?[{id:t.id,symbol:t.symbol,session:t.session,setup:t.decision.setup,source:t.source,
  revision:t.decision.revision,signalOn:t.decision.signalAt,confirmedOn:t.decision.confirmedAt,issued:true,ticket:t,
  ...(t.decision.validUntil?{validUntil:t.decision.validUntil}:{})}]:[]);
 return {cases,legacy:observed.length-tagged.length,excludedProfiles:tagged.length-compatible.length,settingsId:anchor};
}

function prefixFeeds(feeds:Record<string,Feed>,asOf:string){
 return Object.fromEntries(Object.entries(feeds).map(([s,f])=>{
  const discontinuities=new Set(f.jumps??[]);
  return [s,{...f,candles:closedDaily(f.candles,f.fetchedAt).filter(b=>{
   const on=day(b.time);
   return on<=asOf&&(s==='VNINDEX'||!discontinuities.has(on));
  })}];
 }));
}

function ma20Loss(candles:Candle[]){
 const dates=new Set<string>();
 let sum=0,above=false;
 for(let i=0;i<candles.length;i++){
  sum+=candles[i].close;
  if(i>=20)sum-=candles[i-20].close;
  if(i<19)continue;
  const next=candles[i].close>=sum/20;
  if(i>=20&&above&&!next&&candles[i].volume>0)dates.add(day(candles[i].time));
  above=next;
 }
 return dates;
}

export function excursions(t:ForwardSignal,bars:readonly Candle[],held:Closed,horizon:number){
 const span=(bars:readonly Candle[])=>bars.length?{
  mfe:100*Math.max(0,...bars.map(b=>b.high/held.entry-1)),
  mae:100*Math.min(0,...bars.map(b=>b.low/held.entry-1)),
 }:null;
 // The close or next-open exit leaves the order of exit-day extremes unknown.
 // A suspended or floor-locked session contributes no sellable excursion.
 const prior=bars.slice(0,held.held);
 const sellable=prior.filter((b,i)=>i>=t.minSellSessions&&!lockedSide(b,bars[i-1]?.close??t.close,t.exchange,'SELL'));
 return {fixed:span(bars.slice(0,horizon)),holding:{mfe:held.mfe??null,mae:held.mae??null},sellable:span(sellable),sellableSessions:sellable.length};
}

export function capTakeProfit(ticket:ForwardSignal,maxMfePct:number){
 if(!ticket.limits||!ticket.exchange||!Number.isFinite(maxMfePct)||maxMfePct<0)return {state:'UNAVAILABLE' as const};
 const target=Math.min(ticket.target,ticket.high*(1+maxMfePct/100));
 const e=estimate(ticket.high,ticket.stop,target,ticket.costs,ticket.exchange);
 if(!e||!meetsLimits(e,e.fill,ticket.stop,ticket.atr??0,ticket.limits))return {state:'REMOVED' as const,target};
 return {state:'OK' as const,ticket:{...ticket,target,target2:undefined}};
}

function tradeR(ticket:ForwardSignal,result:Outcome){
 if(result.state!=='CLOSED')return null;
 const risk=unitRisk(ticket,result.entry).pct;
 return risk>0&&Number.isFinite(result.netPct/risk)?result.netPct/risk:null;
}

type Labeled=EvidenceOutcome&{sellableMfe:number|null};
interface ExitComparison {
 id:string;baseline:Outcome['state'];baseR:number|null;ma20:Outcome['state'];ma20R:number|null;
 tp:Outcome['state']|'REMOVED'|'UNAVAILABLE'|'FALLBACK';tpR:number|null;trainN:number;trainClusters:number;
}
export function fitTakeProfit(rows:readonly Labeled[],setup:string,before:string){
 const eligible=rows.filter(r=>r.setup===setup&&r.signalOn<before&&r.knownOn<before&&r.sellableMfe!==null);
 const nEff=effectiveSample(eligible).nEff;
 const perDay=new Map<string,number[]>();
 for(const row of eligible){
  const values=perDay.get(row.signalOn)??[];
  values.push(row.sellableMfe!);perDay.set(row.signalOn,values);
 }
 return {n:eligible.length,nEff,cap:nEff>=setupEvidenceProtocol.minClusters?
  quantile([...perDay.values()].map(xs=>mean(xs)!),setupEvidenceProtocol.tpPercentile):null};
}

export function clusteredInterval(rows:readonly EvidenceOutcome[],block:number){
 if(effectiveSample(rows).nEff<setupEvidenceProtocol.minClusters)return null;
 const byDay=new Map<string,number[]>();
 for(const row of rows){
  const values=byDay.get(row.signalOn)??[];
  values.push(row.netR);byDay.set(row.signalOn,values);
 }
 const days=[...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([,xs])=>mean(xs)!);
 const length=Math.max(1,Math.min(block,days.length));
 let seed=139;
 const estimates=Array.from({length:999},()=>{
  let sum=0;
  for(let i=0;i<days.length;i+=length){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const start=seed%(days.length-length+1);
   for(let j=0;j<Math.min(length,days.length-i);j++)sum+=days[start+j];
  }
  return sum/days.length;
 });
 return {low:quantile(estimates,.025)!,high:quantile(estimates,.975)!,block,days:days.length};
}

function summarize(states:readonly string[]){
 return Object.fromEntries([...new Set(states)].map(state=>[state,states.filter(s=>s===state).length]));
}

export function runSetupEvidence(cases:readonly SetupCase[],feeds:Record<string,Feed>,calendar:readonly string[],asOf:string,
 origin:'ARCHIVE'|'FORWARD',legacyExcluded=0){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||
    new Date(asOf).toISOString().slice(0,10)!==asOf)throw Error('Ngày khóa bằng chứng không hợp lệ.');
 const cut=prefixFeeds(feeds,asOf);
 const cutoff=Date.parse(asOf+'T23:59:59.999+07:00');
 const days=calendar.filter(d=>d<=asOf);
 const available=new Set(days);
 const nextOn=new Map(days.map((d,i)=>[d,days[i+1]]));
 const assessExpiry=(c:SetupCase)=>{
  const first=nextOn.get(c.session);
  return !!(c.validUntil&&first&&first>c.validUntil);
 };
 const unique=new Map<string,SetupCase>();
 for(const c of cases){
  if(!available.has(c.session)||c.ticket&&c.ticket.observedAt>cutoff)continue;
  const id=[c.symbol,c.source,c.setup,c.session].join('/');
  const old=unique.get(id);
  if(!old||(!old.issued&&c.issued))unique.set(id,c);
 }
 const sourceList=Object.entries(feeds).map(([symbol,f])=>({symbol,source:f.source,basis:f.priceBasis??null,unit:f.unit??null,fetchedAt:f.fetchedAt}));
 const opposite=new Map<string,Set<string>>();
 const horizons=HORIZONS.map(h=>{
  const rows=[...unique.values()].map(c=>{
   const {ticket,...ref}=c;
   const f=cut[c.symbol],bm=cut.VNINDEX;
   const aligned=f?.priceBasis==='ADJUSTED_OHLC'&&f.unit==='VND'&&bm?.priceBasis==='INDEX_RAW'&&bm.unit==='INDEX_POINTS';
   const canScore=!!(ticket&&ticket.exchange&&aligned);
   // The signal diagnostic starts at the next open and counts h exact market sessions.
   const w=c.confirmedOn===c.session&&aligned?forwardWindow(f,bm,'live',c.session,c.session,h):null;
   const signal=w?.state==='COMPLETE'?{state:'COMPLETE' as const,knownOn:day(w.bars.at(-1)!.time),
    excessPct:100*(w.bars.at(-1)!.close/w.bars[0].open-w.benchmark.at(-1)!.close/w.benchmark[0].open)}:
    {state:w?.state??'UNAVAILABLE',knownOn:null,excessPct:null};
   const expired=assessExpiry(c);
   const baseline:Outcome|null=expired?{state:'NO_FILL'}:canScore?scoreForward(ticket!,cut,h):null;
   let paths:ReturnType<typeof excursions>|null=null;
   if(ticket&&baseline?.state==='CLOSED'){
    const window=forwardWindow(f,bm,'live',c.session,day(ticket.observedAt/1000),Math.max(h,baseline.held+1),true);
    if(window.state==='COMPLETE')paths=excursions(ticket,window.bars,baseline,h);
   }
   return {...ref,group:key(c.source,exposure(c.source,c.setup)),signal,baseline,expired,
    netR:baseline&&ticket?tradeR(ticket,baseline):null,paths};
  });
  const labels:Labeled[]=rows.flatMap(r=>r.baseline?.state==='CLOSED'&&r.baseline.knownOn&&available.has(r.baseline.knownOn)&&r.netR!==null?
   [{id:r.id,symbol:r.symbol,setup:r.group,sector:null,signalOn:r.session,knownOn:r.baseline.knownOn,netR:r.netR,sellableMfe:r.paths?.sellable?.mfe??null}]:[]);
  const gap=Math.max(evidenceProtocol.gap,h),{train,test}=setupEvidenceProtocol;
  const {folds,reservedFrom}=purgedFolds(labels,days,train,test,gap);
  const forecast=labels.length?hierarchicalWalk(labels,days,train,test,gap):null;
  const byGroup=new Map<string,typeof rows>();
  const labelsBySetup=new Map<string,Labeled[]>();
  for(const row of rows){
   const id=row.symbol+'/'+row.group;
   const bucket=byGroup.get(id)??[];
   bucket.push(row);byGroup.set(id,bucket);
  }
  for(const label of labels){
   const bucket=labelsBySetup.get(label.setup)??[];
   bucket.push(label);labelsBySetup.set(label.setup,bucket);
  }
  const predictions=forecast?.folds.flatMap(f=>f.predictions)??[];
  const predicted=new Map<string,number>();
  for(const p of predictions){
   const id=p.symbol+'/'+p.setup;
   predicted.set(id,(predicted.get(id)??0)+1);
  }
  const groups=[...byGroup].sort(([a],[b])=>a.localeCompare(b)).map(([id,selected])=>{
   const {symbol,group}=selected[0];
   const peers=labelsBySetup.get(group)??[];
   const own=peers.filter(r=>r.symbol===symbol);
   const until=new Date(Date.parse(asOf)+86400000).toISOString().slice(0,10);
   const estimate=strategyEvidence(peers,{symbol,setup:group,sector:null},evidenceProtocol.fallbackK,until);
   return {symbol,group,estimated:estimate,interval:clusteredInterval(own,h),
    confirmed:selected.filter(r=>r.confirmedOn===r.session).length,issued:selected.filter(r=>r.issued).length,
    signal:summarize(selected.filter(r=>r.confirmedOn===r.session).map(r=>r.signal.state)),
    meanExcessPct:mean(selected.flatMap(r=>r.signal.excessPct===null?[]:[r.signal.excessPct])),
    execution:summarize(selected.filter(r=>r.issued).map(r=>r.baseline?.state??'MISSING_TICKET')),
    pairedForecast:predicted.get(id)??0};
  });
  const ablations=folds.map(f=>{
   const fits=new Map<string,ReturnType<typeof fitTakeProfit>>();
   const items=rows.filter(r=>r.issued&&r.session>=f.from&&r.session<=f.to).flatMap<ExitComparison>(r=>{
    const c=unique.get([r.symbol,r.source,r.setup,r.session].join('/'));
    const ticket=c?.ticket;
    if(!ticket?.exchange||r.baseline===null)return [];
    const first=days.indexOf(r.session),boundary=days.indexOf(f.testBefore);
    const limit=boundary-first-1;
    if(limit<h)return [];
    if(r.expired)return [{id:r.id,baseline:'NO_FILL',baseR:null,ma20:'NO_FILL',ma20R:null,
     tp:'NO_FILL',tpR:null,trainN:0,trainClusters:0}];
    let byClose=opposite.get(r.symbol);
    if(!byClose){byClose=ma20Loss(cut[r.symbol].candles);opposite.set(r.symbol,byClose);}
    const baseline=scoreForward(ticket,cut,h,limit);
    const ma20=scoreForward(ticket,cut,h,limit,'OPEN',{exitAfterClose:byClose});
    const fit=fits.get(r.group)??fitTakeProfit(labelsBySetup.get(r.group)??[],r.group,f.trainBefore);
    fits.set(r.group,fit);
    const capped=fit.cap===null?null:capTakeProfit(ticket,fit.cap);
    const tp=capped?.state==='OK'?scoreForward(capped.ticket,cut,h,limit):capped;
    return [{id:r.id,baseline:baseline.state,baseR:tradeR(ticket,baseline),ma20:ma20.state,ma20R:tradeR(ticket,ma20),
     tp:tp?.state??'FALLBACK',tpR:tp?.state==='CLOSED'?tradeR(ticket,tp):null,trainN:fit.n,trainClusters:fit.nEff}];
   });
   const comparison=(field:'ma20R'|'tpR')=>{
    const common=items.filter(i=>i.baseR!==null&&i[field]!==null);
    return {baselineClosed:items.filter(i=>i.baseR!==null).length,variantClosed:items.filter(i=>i[field]!==null).length,
     common:common.length,meanDifferenceR:mean(common.map(i=>i[field]!-i.baseR!))};
   };
   return {from:f.from,to:f.to,trainBefore:f.trainBefore,purged:f.purged,items,ma20:comparison('ma20R'),tp:comparison('tpR')};
  });
  return {horizon:h,gap,reservedFrom:reservedFrom??null,rows,groups,forecast,ablations};
 });
 return {schema:1,kind:'SETUP_EVIDENCE' as const,protocol:setupEvidenceProtocol,asOf,origin,legacyExcluded,calendar:days,
  sources:sourceList,sectorCoverage:0,horizons,
  limitations:['Giá điều chỉnh cùng nguồn. Sàn và quyền cổ đông lịch sử chưa xác minh đầy đủ. Ngày gián đoạn do nguồn đánh dấu bị loại khỏi cửa sổ.',
   'Khoảng huấn luyện và kiểm tra tách theo ngày. Dữ liệu hồi cứu đã xem không phải đuôi xác nhận mới.',
   'MFE sellable chỉ dùng các nến được phép bán đã hoàn tất trước phiên thoát.',
   'Nhãn ngành PIT thiếu nên dùng lớp rổ. Không chọn setup thắng từ tập kiểm tra.']};
}
export type SetupEvidenceReport=ReturnType<typeof runSetupEvidence>;
