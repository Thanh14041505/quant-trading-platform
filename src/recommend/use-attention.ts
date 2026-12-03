import {useEffect,useMemo,useState} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex,vnDateFromUnix} from '../quant/dates';
import {scanRelative} from '../workspace/scan-relative';
import type {ScanRelativeReport} from '../workspace/scan-relative';
import {settingsKey} from '../desk/settings-key';
import {captureSessionPlan} from '../desk/session-plan';
import {attentionStudy,saveAttentionStudy} from '../desk/attention-study';
import type {AttentionContext,AttentionEventSource,AttentionStudy} from '../desk/attention-study';
import {health} from '../desk/engine';
import {shortRadar} from './short-radar';
import {readAttentionRadar} from './attention-radar';
import {readEditorialAttention} from './attention-news';
import type {NewsPacket} from './attention-news';
import {buildSessionOpportunities} from './session-opportunities';
import type {RecommendReport} from './engine';

const POLL_MS=20*60_000;
const closeAt=(day:string)=>Date.parse(day+'T16:00:00+07:00');
type Industries=Record<string,{id:string;name:string}>;

export interface AttentionDisclosures {
  ready:boolean;
  bySymbol:ReadonlyMap<string,AttentionDisclosureItem>;
}
export interface AttentionDisclosureItem {
  ids:string[];resilientEvent:string|null;knownAt:number|null;eventSource:AttentionEventSource|null;adverse:boolean;coverage:boolean;
}

function useNews(mode:'demo'|'live',scope:readonly string[],apiKey:string) {
  const key=[...scope].sort().join(',');
  const [result,setResult]=useState<{scope:string;packet:NewsPacket|null;error:string|null}>();
  useEffect(()=>{
    if(mode!=='live'||!key)return;
    const stop=new AbortController();
    const collect=async()=>{
      try {
        const response=await fetch(`/api/attention-news?symbols=${encodeURIComponent(key)}`,{
          headers:apiKey?{'x-market-key':apiKey}:{}, signal:AbortSignal.any([stop.signal,AbortSignal.timeout(20_000)]),
        });
        if(!response.ok)throw Error(`HTTP ${response.status}`);
        const packet:NewsPacket=await response.json();
        if(packet.schema!==1||!Array.isArray(packet.items)||!Array.isArray(packet.feeds)||!Array.isArray(packet.supportedSymbols))
          throw Error('Định dạng nguồn tin chưa được hỗ trợ.');
        if(!stop.signal.aborted)setResult({scope:key,packet,error:null});
      } catch(error) {
        if(!stop.signal.aborted)setResult({scope:key,packet:null,error:error instanceof Error?error.message:String(error)});
      }
    };
    void collect();
    const timer=window.setInterval(collect,POLL_MS);
    return ()=>{stop.abort();window.clearInterval(timer);};
  },[mode,key,apiKey]);
  return mode==='live'&&result?.scope===key?result:null;
}

function samePeerWindows(feeds:Record<string,Feed>,scope:readonly string[],current:ScanRelativeReport) {
  if(!current.asOf)return {prior:null,today:current};
  const previousDay=current.sessions.at(-2);
  if(!previousDay)return {prior:null,today:current};
  const previousFeeds:Record<string,Feed>={};
  for(const [symbol,feed] of Object.entries(feeds)) {
    const i=sessionIndex(feed.candles,previousDay);
    if(i>=0)previousFeeds[symbol]={...feed,sessionDate:previousDay,candles:feed.candles.slice(0,i+1)};
  }
  const prior=scanRelative(previousFeeds,scope);
  if(prior.asOf!==previousDay)return {prior:null,today:current};
  const todayNames=Object.keys(current.rows),common=todayNames.filter(name=>prior.rows[name]);
  if(common.length===todayNames.length&&common.length===Object.keys(prior.rows).length)return {prior,today:current};
  return {prior:scanRelative(previousFeeds,common),today:scanRelative(feeds,common)};
}

function researchRegime(feeds:Record<string,Feed>,scope:readonly string[]):AttentionStudy['regime'] {
  const benchmark=feeds.VNINDEX;
  const last=closedDaily(benchmark?.candles??[],benchmark?.fetchedAt).slice(-50);
  const breadth=health(feeds,[...scope]);
  if(last.length<50||breadth.ma20==null||breadth.n<Math.max(4,scope.length*0.7))return 'MISSING';
  const average=last.reduce((sum,bar)=>sum+bar.close,0)/last.length;
  return last.at(-1)!.close<average&&breadth.ma20<40?'WEAK':'OTHER';
}

export function useAttentionWorkspace({analyses,feeds,scope,settings,report,relative,industry,mode,apiKey,disclosures}: {
  analyses:Analysis[];feeds:Record<string,Feed>;scope:readonly string[];settings:Settings;report:RecommendReport|null;
  relative:ScanRelativeReport;industry:Industries;mode:'demo'|'live';apiKey:string;disclosures:AttentionDisclosures;
}) {
  const source=useNews(mode,scope,apiKey);
  const [studyError,setStudyError]=useState('');
  const queue=useMemo(()=>{
    const calendar=relative.calendarSource==='VNINDEX'?feeds.VNINDEX:undefined;
    const original=new Map(analyses.map(a=>{
      const symbol=a.row.symbol,peer=relative.rows[symbol];
      return [symbol,shortRadar(feeds[symbol],calendar,{asOf:relative.asOf??undefined,
        relative5Pct:peer?.horizons[5].excessPp??null,minValue:settings.minValue*1e6})];
    }));
    return buildSessionOpportunities(analyses,original,relative.rows,report?.tplusExecution??new Map());
  },[analyses,feeds,relative,report?.tplusExecution,settings.minValue]);
  const technical=useMemo(()=>{
    const result=new Map<string,ReturnType<typeof readAttentionRadar>>();
    if(!report||report.provisional)return result;
    const {prior,today}=samePeerWindows(feeds,scope,relative);
    const now=Date.now();
    const benchmark=relative.calendarSource==='scan-mode'?undefined:feeds.VNINDEX;
    for(const symbol of scope) {
      const original=queue.bySymbol.get(symbol);
      result.set(symbol,readAttentionRadar({feed:feeds[symbol],benchmark,radar:original?.radar,
        relative:today.rows[symbol],priorExcess5:prior?.rows[symbol]?.horizons[5].excessPp,
        analysis:original?.analysis,execution:original?.execution,asOf:report.asOf,now,minValue:settings.minValue*1e6}));
    }
    return result;
  },[feeds,queue,relative,report,scope,settings.minValue]);
  const context=useMemo(()=>{
    const rows=new Map<string,AttentionContext>();
    if(!report)return rows;
    const benchmark=feeds.VNINDEX;
    const days=closedDaily(benchmark?.candles??[],benchmark?.fetchedAt).map(bar=>vnDateFromUnix(bar.time));
    const peers=[...technical].map(([symbol,read])=>({symbol,industry:industry[symbol]?.id,exchange:source?.packet?.exchanges?.[symbol],
      liquidity:read.avgValue20,basis:read.liquidityBasis}));
    // A historical snapshot may show its price signal. Editorial observations made later stay out of that replay.
    const today=vnDateFromUnix(Date.now()/1000);
    const editorial=readEditorialAttention(peers,days,report.asOf,mode==='live'&&report.asOf===today?source?.packet??null:null,Date.now());
    for(const peer of peers) {
      const read=technical.get(peer.symbol)!,news=editorial.get(peer.symbol)!;
      const disclosure=disclosures.bySymbol.get(peer.symbol);
      const editorialRead=mode==='live'&&report.asOf!==today?{...news,reason:'Chưa có bản ghi tin đúng thời điểm của phiên lịch sử.'}:news;
      rows.set(peer.symbol,{technical:read,news:editorialRead,originRadar:queue.bySymbol.get(peer.symbol)?.radar?.state??null,
        disclosureIds:disclosure?.ids??[],resilientEvent:disclosure?.resilientEvent??null,eventKnownAt:disclosure?.knownAt??null,
        eventSource:disclosure?.eventSource??null,adverseEvent:disclosure?.adverse??false,disclosureCoverage:disclosure?.coverage??false,
        sector:peer.industry??null,exchange:peer.exchange??null});
    }
    return rows;
  },[disclosures,feeds,industry,mode,queue,report,source,technical]);

  useEffect(()=>{
    if(mode!=='live'||!report||report.provisional||!source||!disclosures.ready||!context.size||!analyses.length)return;
    const recordedAt=Date.now(),day=report.asOf;
    if(day!==vnDateFromUnix(recordedAt/1000)||recordedAt<closeAt(day)||!feeds.VNINDEX||
      feeds.VNINDEX.sessionDate!==day||feeds.VNINDEX.fetchedAt<closeAt(day))return;
    const key=settingsKey(settings);
    if(analyses.some(analysis=>analysis.analysisSettingsKey!==key||analysis.feed!==feeds[analysis.row.symbol]&&
      (analysis.feed.fetchedAt!==feeds[analysis.row.symbol]?.fetchedAt||analysis.feed.sessionDate!==feeds[analysis.row.symbol]?.sessionDate)))return;
    try {
      const plan=captureSessionPlan({day,mode,scope,settings,benchmark:feeds.VNINDEX,relative,
        ordered:queue.ranked,selectedSymbols:[],now:recordedAt});
      void saveAttentionStudy(attentionStudy(plan,context,researchRegime(feeds,scope)))
        .catch(error=>setStudyError(error instanceof Error?error.message:String(error)));
    } catch(error) {setStudyError(error instanceof Error?error.message:String(error));}
  },[analyses,context,disclosures.ready,feeds,mode,queue,relative,report,scope,settings,source]);
  return {queue,context,source,studyError};
}
