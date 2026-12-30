import {longBasket} from '../overview/long-basket';
import {appendRecords} from '../desk/storage';
import {useEffect,useMemo,useState} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import type {TradingMembership} from '../workspace/industries';
import {hydrateCompanies} from '../hold/client.mjs';
import {readRecord} from '../hold/storage.mjs';
import {buildRecommendations,type prepareSignals,type ResearchPicks} from './engine';

// One report for the two workspaces. Keep T+ execution, ranking and Hold evidence in sync.
export function useReport(analyses:Analysis[],feeds:Record<string,Feed>,settings:Settings,
  mode:'live'|'demo',membership:TradingMembership,signals:ReturnType<typeof prepareSignals>|undefined,
  scanScope:string[],scanning:boolean,holdOpen:boolean,decisionRun?:import('../decision/record').DecisionRun){
  const [horizons,setHorizons]=useState<typeof import('../decision/horizons')>();
  useEffect(()=>{if(!scanning&&analyses.length&&!horizons)void import('../decision/horizons').then(setHorizons).catch(e=>console.error('Thiếu hồ sơ kỳ hạn',e));},[scanning,analyses.length,horizons]);
  const [fast,setFast]=useState<typeof import('./fast-report')>();
  useEffect(()=>{
    if(!scanning&&mode==='live'&&analyses.length&&!fast)
      void import('./fast-report').then(setFast).catch(e=>console.error('Chưa tải được bộ lọc T+ nhanh',e));
  },[scanning,mode,analyses.length,fast]);
  const [source,setSource]=useState<typeof import('./hold-data')>();
  const [hydrated,setHydrated]=useState('');
  const [companies,setCompanies]=useState<Record<string,any>>({});
  const [packets,setPackets]=useState<Record<string,unknown>>({});
  const scope=useMemo(()=>analyses.map(a=>a.row.symbol).sort().join(','),[analyses]);
  useEffect(()=>{
    if(scanning||mode!=='live'||!scope||holdOpen)return;
    let alive=true;
    const list=scope.split(',');
    setHydrated('');
    async function readIncome(){
      const entries=await Promise.all(list.map(async s=>[s,await readRecord('income:'+s)] as const));
      return Object.fromEntries(entries);
    }
    // Một lần đọc lúc mở trang có thể hoàn tất sau khi lô mới đã được lưu.
    let revision=0;
    const refresh=()=>{
      const own=++revision;
      void readIncome().then(rows=>{if(alive&&own===revision)setPackets(rows);});
    };
    Promise.all([import('./hold-data'),hydrateCompanies(list),readIncome()]).then(([module,data,income])=>{
      if(!alive)return;
      setSource(module);
      setCompanies(data);
      if(!revision)setPackets(income);
      setHydrated(scope);
    }).catch(e=>{if(alive)console.error('Không thể đọc bằng chứng Hold',e);});
    window.addEventListener('tplus-income',refresh);
    return ()=>{alive=false;window.removeEventListener('tplus-income',refresh);};
  },[scanning,mode,scope,holdOpen]);

  const industryMap=useMemo(()=>Object.fromEntries(Object.entries(membership).flatMap(([symbol,industry])=>
    industry?[[symbol,industry] as const]:[])),[membership]);
  // Financial downloads are a separate read-only revision; a new income packet
  // must not be hidden behind an older T+ scan cutoff.
  const financialClock=useMemo(()=>Date.now(),[companies,packets,hydrated,source,signals?.clock]);
  const {financials,missing,applied,incomes,incomeObservedAt}=useMemo(()=>{
    const missing:Record<string,string>={},applied:Record<string,'pe'|'pb'>={};
    const day=feeds.VNINDEX?.sessionDate;
    const financials=source&&!scanning&&mode==='live'&&hydrated===scope&&day?
      source.holdEvidence(companies,industryMap,feeds,day,missing,applied):{};
    const income=mode==='live'&&source&&day&&hydrated===scope&&!scanning?
      source.researchIncomes(scope,packets,companies,industryMap,day,financialClock,financials):{incomes:{},incomeObservedAt:{}};
    return {financials,missing,applied,...income};
  },[scanning,mode,hydrated,scope,companies,industryMap,feeds,packets,source,financialClock]);
  const report=useMemo(()=>{
    if(scanning||!signals||!analyses.length)return null;
    try{
      let picks:ResearchPicks|undefined;
      const report=buildRecommendations(analyses,feeds,settings,industryMap,mode,financials,signals.clock,p=>{picks=p;},signals,scanScope);
      let horizonRecords:ReturnType<typeof import('../decision/horizons').horizonResearch>|undefined;
      try{if(horizons&&picks)horizonRecords=horizons.horizonResearch({analyses,scope:scanScope,feeds,day:report.asOf,clock:signals.clock,
        mode,missing,review:report.holdReview,technical:picks.technicalAll,combined:picks.combined,nearValue:picks.nearValue,bases:picks.bases,financials,incomes,incomeObservedAt});}
      catch(e){console.error('Không thể dựng hồ sơ kỳ hạn',e);}
      return {...report,horizonRecords,longBasket:report.provisional?undefined:longBasket(horizonRecords??[],financials,incomes,report.asOf)};
    }
    catch(e){console.error(e);return null;}
  },[scanning,analyses,feeds,settings,industryMap,mode,financials,missing,signals,scanScope,incomes,incomeObservedAt,horizons]);
  const quick=useMemo(()=>report&&fast&&mode==='live'?
    fast.fastReport(analyses,feeds,scanScope,settings,report,industryMap):undefined,
    [analyses,feeds,scanScope,settings,report,industryMap,fast,mode]);
  const combined=useMemo(()=>{
    if(!report||!source||mode!=='live'||scope!==hydrated||report.provisional)return report;
    return {...report,dividendNotices:source.dividendNotices(packets,scanScope,report.asOf,financialClock),cashScreen:source.cashScreen(scope.split(','),feeds,companies,packets,industryMap,financialClock,settings)};
  },[report,source,mode,scope,scanScope,hydrated,feeds,companies,packets,industryMap,settings,financialClock]);
  const enriched=useMemo(()=>{
    if(!combined)return combined;
    const bySymbol=new Map(decisionRun?.records.map(r=>[r.symbol,r])??[]);
    const horizonRun=decisionRun&&combined.horizonRecords&&horizons?horizons.horizonRevision(decisionRun.snapshot,combined.horizonRecords,financialClock):undefined;
    const investment=horizonRun&&decisionRun&&horizons&&!combined.provisional&&combined.asOf===decisionRun.snapshot.asOf?
      horizons.investmentBook(decisionRun,horizonRun):undefined;
    return {...combined,investment,horizonRun,...(quick?{fast:quick}:{}),decisionRun,decisions:combined.decisions.map(row=>{
      const record=bySymbol.get(row.symbol);
      return record?{...row,decisionId:record.id,rawStatus:record.rawStatus,finalStatus:record.finalStatus,finalSource:record.source}:row;
    })};
  },[combined,quick,decisionRun,financialClock,horizons]);
  const [horizonStatus,setHorizonStatus]=useState('');
  const horizonRun=enriched?.horizonRun;
  useEffect(()=>{
    if(!horizonRun||mode!=='live')return;
    let alive=true;
    setHorizonStatus('Đang lưu revision nghiên cứu…');
    appendRecords('tplus-horizon-runs-v1',[horizonRun]).then(()=>{if(alive)setHorizonStatus('Đã lưu revision nghiên cứu.');})
      .catch(e=>{if(alive)setHorizonStatus('Chưa lưu: '+String(e));});
    return()=>{alive=false;};
  },[horizonRun?.id,mode]);
  return {report:enriched,scope,industryMap,financials,missing,applied,hydrated,companies,setCompanies,packets,horizonStatus};
}
