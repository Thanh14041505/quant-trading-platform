import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {loadIndustries} from '../hold/client.mjs';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import type {Feed} from '../model';
import {closedChartFrame} from '../quant/chart-structure';
import {vnDateFromUnix} from '../quant/dates';
import {demoIndustryMembership} from '../market-map/demo-industry.mjs';
import {loadMarketCaps,marketCapTiers,type CapSector,type MarketCapObservation,type MarketCapTierRead} from './market-caps';
import {PROPERTY_CLASSIFICATIONS,type PropertyClassification} from './property-classification';
import {sectorWave,type SectorWaveGroup,type SectorWaveReport,type SectorWaveRow} from './sector-wave';

import {tradingIndustryMembership,type IndustryCatalogRow,type TradingMembership,type TradingIndustry} from './industries';
export {tradingIndustryMembership,type IndustryCatalogRow,type TradingMembership,type TradingIndustry} from './industries';

export interface SectorSymbolContext {
  industry:TradingIndustry|null;
  cap?:MarketCapTierRead;
  sector?:SectorWaveRow;
  capWave?:SectorWaveRow;
  property?:PropertyClassification;
}

export interface SectorContext {
  wave:SectorWaveReport;
  membership:TradingMembership;
  capBySymbol:Record<string,MarketCapTierRead>;
  bySymbol:Record<string,SectorSymbolContext>;
  catalog:IndustryCatalogRow[];
  loadingIndustries:boolean;
  industryError:string;
  syncIndustries:()=>Promise<void>;
  loadingCaps:boolean;
  capIssues:string[];
  syncCaps:()=>Promise<void>;
  acceptCatalog:(rows:IndustryCatalogRow[])=>void;
}

const BANK='8300';
const BROKER='8777';
const PROPERTY='8600';
const NO_OBSERVATIONS:MarketCapObservation[]=[];
export function sectorCapScope(symbols:readonly string[],membership:TradingMembership):Record<CapSector,string[]> {
  return {
    banks:symbols.filter(symbol=>membership[symbol]?.id===BANK),
    brokers:symbols.filter(symbol=>membership[symbol]?.id===BROKER),
  };
}

export function groupSectorWaves(symbols:readonly string[],membership:TradingMembership,capBySymbol:Record<string,MarketCapTierRead>) {
  const groups=new Map<string,SectorWaveGroup & {symbols:string[]}>();
  const capGroupBySymbol:Record<string,string>={};
  const knownCaps:Record<string,number>={};
  for(const symbol of new Set(symbols)){
    const industry=membership[symbol];
    if(!industry||industry.id===`${PROPERTY}:mixed`||industry.id===`${PROPERTY}:unclassified`)continue;
    let group=groups.get(industry.id);
    if(!group){
      group={id:industry.id,name:industry.name,symbols:[]};
      groups.set(industry.id,group);
    }
    group.symbols.push(symbol);
    const cap=capBySymbol[symbol];
    if(!cap||cap.tier==='unknown'||industry.id!==(cap.sector==='banks'?BANK:BROKER))continue;
    const capGroup=`${industry.id}:${cap.tier}`;
    capGroupBySymbol[symbol]=capGroup;
    knownCaps[industry.id]=(knownCaps[industry.id]??0)+1;
    let tier=groups.get(capGroup);
    if(!tier){
      tier={id:capGroup,name:`${industry.name} vốn hóa ${cap.tier==='large'?'lớn':'nhỏ'}`,parentId:industry.id,symbols:[]};
      groups.set(capGroup,tier);
    }
    tier.symbols.push(symbol);
  }
  return {groups:[...groups.values()].map(group=>group.parentId?{...group,capCoverage:{
    covered:knownCaps[group.parentId],total:groups.get(group.parentId)!.symbols.length,
  }}:group),capGroupBySymbol};
}

function benchmarkDay(feed:Feed|undefined,mode:'live'|'demo') {
  if(!feed||!Number.isFinite(feed.fetchedAt)||/DEMO/i.test(feed.source)!==(mode==='demo')
    ||feed.frequency&&!/^(?:1D|D1?)$/i.test(feed.frequency))return null;
  const bar=closedChartFrame(feed.candles,'D',feed.fetchedAt).bars.at(-1);
  return bar?vnDateFromUnix(bar.time):null;
}

export function useSectorContext({feeds,symbols,mode,apiKey,scanning}: {
  feeds:Record<string,Feed>;symbols:readonly string[];mode:'live'|'demo';apiKey:string;scanning:boolean;
}):SectorContext {
  const [catalog,setCatalog]=useState<IndustryCatalogRow[]>([]),[catalogReady,setCatalogReady]=useState(false);
  const catalogExpiry=useRef(0);
  const [industryError,setIndustryError]=useState(''),[loadingIndustries,setLoadingIndustries]=useState(false);
  const [capResponse,setCapResponse]=useState<{key:string;observations:MarketCapObservation[];issues:string[]}>();
  const [capRequestKey,setCapRequestKey]=useState<string>();
  const industryRequest=useRef<AbortController|undefined>(undefined),capRequest=useRef<AbortController|undefined>(undefined),triedCatalogKey=useRef<string|undefined>(undefined);

  useEffect(()=>{
    let active=true;
    void readRecord('industry-catalog').then(record=>{
      if(active){if(Array.isArray(record?.rows)){setCatalog(record.rows);catalogExpiry.current=record.responses?.[0]?.expiresAt??0;}setCatalogReady(true);}
    });
    return()=>{active=false;industryRequest.current?.abort();};
  },[]);

  const syncIndustries=useCallback(async()=>{
    if(industryRequest.current)return;
    const controller=new AbortController();
    industryRequest.current=controller;setLoadingIndustries(true);setIndustryError('');
    try {
      const packet=await loadIndustries({apiKey,signal:controller.signal});
      if(!packet.rows.length)throw Error('Phân ngành trả về trống, giữ bản đã lưu.');
      if(!controller.signal.aborted){catalogExpiry.current=packet.responses[0]?.expiresAt??0;setCatalog(packet.rows);await writeRecord('industry-catalog',packet);}
    } catch(error){
      if(!controller.signal.aborted)setIndustryError(error instanceof Error?error.message:String(error));
    } finally{industryRequest.current=undefined;if(!controller.signal.aborted)setLoadingIndustries(false);}
  },[apiKey]);

  const marketDay=useMemo(()=>benchmarkDay(feeds.VNINDEX,mode),[feeds.VNINDEX,mode]);
  useEffect(()=>{
    const attempt=marketDay+'|'+apiKey;
    if(!catalogReady||(catalog.length&&catalogExpiry.current>Date.now())||mode!=='live'||!marketDay||triedCatalogKey.current===attempt)return;
    triedCatalogKey.current=attempt;
    void syncIndustries();
  },[catalogReady,catalog.length,mode,marketDay,apiKey,syncIndustries]);

  const membership=useMemo(()=>{
    const live=tradingIndustryMembership(catalog).map;
    return mode==='demo'?{...demoIndustryMembership('2')} as TradingMembership:live;
  },[catalog,mode]);
  const capScope=useMemo(()=>sectorCapScope(symbols,membership),[symbols,membership]);
  const capCodes=useMemo(()=>[...new Set([...capScope.banks,...capScope.brokers])].sort().join(','),[capScope]);
  const capKey=mode==='live'&&marketDay&&catalog.length&&capCodes&&!scanning?`${marketDay}:${capCodes}`:'';
  const syncCaps=useCallback(async()=>{
    if(!capKey||!marketDay||capRequest.current)return;
    const controller=new AbortController();
    capRequest.current=controller;setCapRequestKey(capKey);
    try {
      const packet=await loadMarketCaps(capCodes.split(','),marketDay,{apiKey,signal:controller.signal});
      if(!controller.signal.aborted)setCapResponse(previous=>{
        if(previous?.key!==capKey||!packet.issues.length)return {key:capKey,...packet};
        const returned=new Set(packet.observations.map(row=>row.symbol));
        return {key:capKey,issues:packet.issues,observations:[...packet.observations,...previous.observations.filter(row=>!returned.has(row.symbol))]};
      });
    } catch(error){
      if(!controller.signal.aborted)setCapResponse(previous=>({key:capKey,observations:previous?.key===capKey?previous.observations:[],
        issues:[error instanceof Error?error.message:String(error)]}));
    } finally{
      if(capRequest.current===controller){capRequest.current=undefined;setCapRequestKey(undefined);}
    }
  },[apiKey,marketDay,capKey,capCodes]);
  useEffect(()=>{
    void syncCaps();
    return()=>{const current=capRequest.current;capRequest.current=undefined;current?.abort();};
  },[syncCaps]);

  const currentCaps=capResponse?.key===capKey?capResponse:undefined;
  const capBySymbol=useMemo(()=>marketDay&&mode==='live'
    ? marketCapTiers(capScope,currentCaps?.observations??NO_OBSERVATIONS,marketDay):{},[mode,marketDay,capScope,currentCaps]);
  const {groups,capGroupBySymbol}=useMemo(()=>groupSectorWaves(symbols,membership,capBySymbol),[symbols,membership,capBySymbol]);
  const wave=useMemo(()=>sectorWave(scanning?{}:feeds,symbols,groups,{mode}),[scanning,feeds,symbols,groups,mode]);
  const bySymbol=useMemo(()=>Object.fromEntries(symbols.map(symbol=>{
    const industry=membership[symbol]??null;
    return [symbol,{industry,cap:capBySymbol[symbol],sector:industry?wave.byGroup[industry.id]:undefined,
      capWave:wave.byGroup[capGroupBySymbol[symbol]],property:mode==='live'?PROPERTY_CLASSIFICATIONS[symbol]:undefined}];
  })),[symbols,membership,capBySymbol,capGroupBySymbol,wave,mode]);
  return {wave,membership,capBySymbol,bySymbol,catalog,loadingIndustries,industryError,syncIndustries,loadingCaps:!!capKey&&capRequestKey===capKey,
    capIssues:currentCaps?.issues??[],syncCaps,acceptCatalog:setCatalog};
}
