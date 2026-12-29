import {sessionClose} from '../session-clock.mjs';
import {isIsoDay} from '../hold/catalog.mjs';
import {resource} from '../hold/client.mjs';

export type CapSector = 'banks'|'brokers';
export type MarketCapTier = 'large'|'small'|'unknown';

/** Fixed VND thresholds for research cohorts across all three exchanges. */
export const MARKET_CAP_THRESHOLDS: Readonly<Record<CapSector,number>> = {banks:100e12,brokers:20e12};
export const MARKET_CAP_MAX_AGE_DAYS = 7;
const DAY = 86_400_000;
const SOURCE = 'VNDirect Finfo';
const SYMBOL = /^[A-Z][A-Z0-9]{1,7}$/;
const CHUNK_SIZE = 20;

export interface MarketCapObservation {
  symbol: string;
  valueVnd: number;
  reportDate: string;
  fetchedAt: number;
  source: typeof SOURCE;
}

export interface MarketCapTierRead {
  symbol: string;
  sector: CapSector;
  tier: MarketCapTier;
  marketCapVnd: number|null;
  reportDate: string|null;
  thresholdVnd: number;
  asOf: string|null;
  status: 'ready'|'stale'|'conflict'|'missing';
  observation: MarketCapObservation|null;
}

type CapScope = Partial<Record<CapSector,readonly string[]>>;

function isObservation(value: MarketCapObservation): boolean {
  return !!value&&SYMBOL.test(value.symbol)&&value.source===SOURCE&&isIsoDay(value.reportDate)
    &&Number.isFinite(value.valueVnd)&&value.valueVnd>0
    &&Number.isFinite(value.fetchedAt)&&value.fetchedAt>=sessionClose(value.reportDate);
}

/** Grade a symbol on dated capital only. A close from a later date never moves the earlier tier. */
export function marketCapTiers(
  symbolsBySector: CapScope, observations: readonly MarketCapObservation[], asOf: string|null,
): Record<string,MarketCapTierRead> {
  const cutoff=asOf&&isIsoDay(asOf)?asOf:null;
  const bySymbol=new Map<string,MarketCapObservation[]>();
  for(const observation of observations){
    if(!cutoff||!isObservation(observation)||observation.reportDate>cutoff)continue;
    const same=bySymbol.get(observation.symbol)??[];
    const latest=same[0];
    if(!latest||observation.reportDate>latest.reportDate
      ||observation.reportDate===latest.reportDate&&observation.fetchedAt>latest.fetchedAt){
      bySymbol.set(observation.symbol,[observation]);
    }else if(observation.reportDate===latest.reportDate&&observation.fetchedAt===latest.fetchedAt)same.push(observation);
  }
  const result:Record<string,MarketCapTierRead>={};
  for(const sector of ['banks','brokers'] as const){
    const thresholdVnd=MARKET_CAP_THRESHOLDS[sector];
    for(const symbol of new Set(symbolsBySector[sector])){
      if(!SYMBOL.test(symbol)||result[symbol])continue;
      const candidates=bySymbol.get(symbol)??[];
      const reportDate=candidates[0]?.reportDate??null;
      const unique=new Set(candidates.map(row=>row.valueVnd));
      const observation=unique.size===1?candidates[0]:null;
      const status=!cutoff||!reportDate?'missing':!observation?'conflict'
        :Date.parse(cutoff)-Date.parse(reportDate)>MARKET_CAP_MAX_AGE_DAYS*DAY?'stale':'ready';
      const marketCapVnd=status==='ready'?observation?.valueVnd??null:null;
      const tier=marketCapVnd===null?'unknown':marketCapVnd>=thresholdVnd?'large':'small';
      result[symbol]={symbol,sector,tier,marketCapVnd,reportDate,thresholdVnd,asOf:cutoff,status,observation};
    }
  }
  return result;
}

type FinfoRequest = (input:Record<string,string>,options:{apiKey?:string;signal?:AbortSignal})=>Promise<unknown>;
type LoadOptions = {apiKey?:string;signal?:AbortSignal;request?:FinfoRequest};
interface MarketCapPacket {source?:unknown; fetchedAt?:unknown; data?:unknown; complete?:unknown}
interface RatioRow {code?:unknown;ratioCode?:unknown;reportDate?:unknown;value?:unknown}

function marketCapRows(packet:MarketCapPacket,requested:readonly string[],from:string,asOf:string):MarketCapObservation[] {
  const {data,source,fetchedAt}=packet??{};
  if(source!==SOURCE||typeof fetchedAt!=='number'||!Number.isFinite(fetchedAt)||!Array.isArray(data)||packet.complete!==true){
    throw Error('Phản hồi vốn hóa sai nguồn hoặc thiếu trang.');
  }
  const requestedSet=new Set(requested);
  const rows:MarketCapObservation[]=[];
  for(const item of data){
    const {code,ratioCode,reportDate,value}=(item??{}) as RatioRow;
    if(typeof code!=='string'||!requestedSet.has(code)||ratioCode!=='MARKETCAP')throw Error('Nguồn trả sai mã hoặc chỉ tiêu vốn hóa.');
    if(typeof reportDate!=='string'||!isIsoDay(reportDate)||typeof value!=='number')continue;
    if(reportDate<from||reportDate>asOf)throw Error('Nguồn trả ngoài kỳ vốn hóa yêu cầu.');
    const row={symbol:code,valueVnd:value,reportDate,fetchedAt,source} as const;
    if(isObservation(row))rows.push(row);
  }
  return rows;
}

/** Batch only requested bank/broker codes and reuse the Finfo rate gate and resource cache. */
export async function loadMarketCaps(symbols:readonly string[],asOf:string,{
  apiKey='',signal,request=resource,
}:LoadOptions={}):Promise<{observations:MarketCapObservation[];issues:string[]}> {
  if(!isIsoDay(asOf))throw Error('Cần ngày phiên đã đóng để đồng bộ vốn hóa.');
  const from=new Date(Date.parse(asOf)-MARKET_CAP_MAX_AGE_DAYS*DAY).toISOString().slice(0,10);
  const codes=[...new Set(symbols.map(symbol=>symbol.trim().toUpperCase()))].filter(symbol=>SYMBOL.test(symbol)).sort();
  const observations:MarketCapObservation[]=[],issues:string[]=[];
  for(let offset=0;offset<codes.length;offset+=CHUNK_SIZE){
    signal?.throwIfAborted();
    const chunk=codes.slice(offset,offset+CHUNK_SIZE);
    try{
      const packet=await request({action:'ratios',metric:'marketcap',symbols:chunk.join(','),asOf,from,page:'1'},{apiKey,signal});
      signal?.throwIfAborted();
      observations.push(...marketCapRows(packet as MarketCapPacket,chunk,from,asOf));
    }catch(error){
      signal?.throwIfAborted();
      issues.push(chunk.join(', ')+ ' · '+(error instanceof Error?error.message:String(error)));
      if([401,403,429].includes((error as {status?:number}|null)?.status??0))break;
    }
  }
  return {observations,issues};
}
