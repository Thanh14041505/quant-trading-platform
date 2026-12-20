import {useEffect,useMemo,useState} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import type {TradingMembership} from '../workspace/industries';
import {hydrateCompanies} from '../hold/client.mjs';
import {readRecord} from '../hold/storage.mjs';
import {buildRecommendations,type prepareSignals} from './engine';

// One report for the two workspaces. Keep T+ execution, ranking and Hold evidence in sync.
export function useReport(analyses:Analysis[],feeds:Record<string,Feed>,settings:Settings,
  mode:'live'|'demo',membership:TradingMembership,signals:ReturnType<typeof prepareSignals>|undefined,
  scanScope:string[],scanning:boolean,holdOpen:boolean,decisionRun?:import('../decision/record').DecisionRun){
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
    const refresh=()=>{void readIncome().then(rows=>{if(alive)setPackets(rows);});};
    Promise.all([import('./hold-data'),hydrateCompanies(list),readIncome()]).then(([module,data,income])=>{
      if(!alive)return;
      setSource(module);
      setCompanies(data);
      setPackets(income);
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
  const {financials,missing,applied}=useMemo(()=>{
    const missing:Record<string,string>={},applied:Record<string,'pe'|'pb'>={};
    const day=feeds.VNINDEX?.sessionDate;
    const financials=source&&!scanning&&mode==='live'&&hydrated===scope&&day?
      source.holdEvidence(companies,industryMap,feeds,day,missing,applied):{};
    for(const [symbol,e] of Object.entries(financials)){
      e.income=source?.incomeAt(packets[symbol],symbol,companies[symbol]?.quote,day,financialClock,companies[symbol],industryMap[symbol]);
    }
    return {financials,missing,applied};
  },[scanning,mode,hydrated,scope,companies,industryMap,feeds,packets,source,financialClock]);
  const report=useMemo(()=>{
    if(scanning||!signals||!analyses.length)return null;
    try{return buildRecommendations(analyses,feeds,settings,industryMap,mode,financials,signals.clock,undefined,signals,scanScope);}
    catch(e){console.error(e);return null;}
  },[scanning,analyses,feeds,settings,industryMap,mode,financials,signals,scanScope]);
  const quick=useMemo(()=>report&&fast&&mode==='live'?
    fast.fastReport(analyses,feeds,scanScope,settings,report,industryMap):undefined,
    [analyses,feeds,scanScope,settings,report,industryMap,fast,mode]);
  const combined=useMemo(()=>{
    if(!report||!source||mode!=='live'||scope!==hydrated||report.provisional)return report;
    return {...report,cashScreen:source.cashScreen(scope.split(','),feeds,companies,packets,industryMap,financialClock,settings)};
  },[report,source,mode,scope,hydrated,feeds,companies,packets,industryMap,settings,financialClock]);
  const enriched=useMemo(()=>{
    if(!combined)return combined;
    const bySymbol=new Map(decisionRun?.records.map(r=>[r.symbol,r])??[]);
    return {...combined,...(quick?{fast:quick}:{}),decisionRun,decisions:combined.decisions.map(row=>{
      const record=bySymbol.get(row.symbol);
      return record?{...row,decisionId:record.id,rawStatus:record.rawStatus,finalStatus:record.finalStatus,finalSource:record.source}:row;
    })};
  },[combined,quick,decisionRun]);
  return {report:enriched,scope,industryMap,financials,missing,applied,hydrated,companies,setCompanies};
}
