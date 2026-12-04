import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {fetchFeeds} from '../data';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import type {Feed} from '../model';
import {participantCalendar} from './participant-history';

export const PARTICIPANT_KEY = 'institutional-participants-v2';
const LEGACY_KEY = 'institutional-cafef-v1';
const WRITE_LOCK = 'tplus-participant-history';
const HISTORY_SESSIONS = 60;
const WORKERS = 3;
const CODE = /^[A-Z][A-Z0-9]{1,7}$/;

type Actor = 'f'|'p';
export interface ParticipantSource {source:string;fetchedAt:number;publishedAt:number|null}
export interface ParticipantRow {
  symbol:string;
  date:string;
  f:number|null;
  p:number|null;
  v:number|null;
  fSource?:ParticipantSource;
  pSource?:ParticipantSource;
}
export interface ParticipantSideCoverage {
  source:string;
  status:'complete'|'partial'|'unavailable';
  requested:number;
  rows:number;
  from:string|null;
  to:string|null;
  fetchedAt:number|null;
  pages:number;
  reportedTotal:number|null;
  exhausted:boolean;
}
export interface SymbolCoverage {
  f?:ParticipantSideCoverage;
  p?:ParticipantSideCoverage;
  checkedThrough?:string;
  fetchedAt?:number;
}
interface ParticipantStore {
  rows:ParticipantRow[];
  coverage:Record<string,SymbolCoverage>;
  benchmark?:Feed;
  source:string;
}
export interface ParticipantPacket {
  symbol:string;
  unit:'VND';
  fetchedAt:number;
  rows:ParticipantRow[];
  errors?:Partial<Record<Actor,string>>;
  coverage?:SymbolCoverage;
  invalidDays?:Partial<Record<Actor,string[]>>;
}

const SOURCES = 'VNDirect · ngoại | CafeF · tự doanh';
const EMPTY:ParticipantStore = {rows:[],coverage:{},source:SOURCES};
const SIDE_LABELS:Record<Actor,string> = {f:'khối ngoại',p:'tự doanh'};
const isDay = (d:string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d))
  && new Date(d).toISOString().slice(0,10)===d;
const numberOrNull = (value:number|null) => Number.isSafeInteger(value) ? value : null;
const nameOf = (e:unknown) => e instanceof Error ? e.message : 'Không tải được dữ liệu';

export function readParticipantStore(record:Partial<ParticipantStore>|undefined|null, legacy=false):ParticipantStore {
  if (!record||!Array.isArray(record.rows)) return EMPTY;
  const rows=legacy ? record.rows.flatMap(row=>row?.p!=null?[{...row,f:null,fSource:undefined,v:null}]:[]) : record.rows;
  const coverage=legacy ? Object.fromEntries(Object.entries(record.coverage??{}).map(([code,row])=>[code,{p:row.p}])) : record.coverage??{};
  return {
    rows:mergeParticipantRows([],rows),coverage,benchmark:record.benchmark,source:SOURCES,
  };
}

function newer(before: number|null, old:ParticipantSource|undefined, value: number|null, next:ParticipantSource|undefined) {
  if (value==null || before!=null && (old?.fetchedAt??0)>(next?.fetchedAt??0)) return {value:before,source:old};
  return {value,source:next};
}

/** Sparse refreshes fill one actor independently. An explicit zero is a value. */
export function mergeParticipantRows(before:readonly ParticipantRow[], updates:readonly ParticipantRow[]):ParticipantRow[] {
  const byKey = new Map<string,ParticipantRow>();
  for(const batch of [before,updates]){
    for (const r of batch) {
      if (!r || !CODE.test(r.symbol)||!isDay(r.date)) continue;
      const key = r.symbol+'/'+r.date, old = byKey.get(key);
      const f = newer(old?.f??null,old?.fSource,numberOrNull(r.f),r.fSource);
      const p = newer(old?.p??null,old?.pSource,numberOrNull(r.p),r.pSource);
      if (f.value===null && p.value===null) continue;
      byKey.set(key,{symbol:r.symbol,date:r.date,f:f.value,p:p.value,v:old?.v??r.v??null,
        ...(f.source?{fSource:f.source}:{}),...(p.source?{pSource:p.source}:{})});
    }
  }
  return [...byKey.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.symbol.localeCompare(b.symbol));
}

export function applyParticipantPackets(before:readonly ParticipantRow[], packets:readonly ParticipantPacket[]) {
  const invalid=new Map<string,number>();
  for(const packet of packets){
    for(const side of ['f','p'] as const){
      const at=packet.coverage?.[side]?.fetchedAt??packet.fetchedAt;
      for(const day of packet.invalidDays?.[side]??[]){
        if(!isDay(day))continue;
        const key=[packet.symbol,day,side].join('/');
        invalid.set(key,Math.max(at,invalid.get(key)??0));
      }
    }
  }
  const rows=mergeParticipantRows(before,packets.flatMap(packet=>packet.rows));
  if(!invalid.size)return rows;
  return rows.flatMap(row=>{
    const lookup=row.symbol+'/'+row.date+'/';
    const fInvalid=(invalid.get(lookup+'f')??-1)>=(row.fSource?.fetchedAt??0);
    const pInvalid=(invalid.get(lookup+'p')??-1)>=(row.pSource?.fetchedAt??0);
    if(!fInvalid&&!pInvalid)return [row];
    const next={...row,...(fInvalid?{f:null,fSource:undefined}:{}),...(pInvalid?{p:null,pSource:undefined}:{})};
    return next.f==null&&next.p==null ? [] : [next];
  });
}

function fresherBenchmark(a:Feed|undefined,b:Feed|undefined) {
  return !a ? b : !b ? a : a.sessionDate>b.sessionDate||a.sessionDate===b.sessionDate&&a.fetchedAt>=b.fetchedAt ? a : b;
}

let writes = Promise.resolve();
function persist(previous:ParticipantStore,packets:ParticipantPacket[],benchmark:Feed|undefined,through:string|undefined):Promise<ParticipantStore> {
  const save=async ()=>{
    const record=await readRecord(PARTICIPANT_KEY);
    const stored=record ? readParticipantStore(record) : previous;
    const coverage={...stored.coverage};
    for(const packet of packets){
      if((coverage[packet.symbol]?.fetchedAt??0)>packet.fetchedAt)continue;
      coverage[packet.symbol]={...packet.coverage,checkedThrough:through,fetchedAt:packet.fetchedAt};
    }
    const rows=applyParticipantPackets(stored.rows,packets);
    const calendar=fresherBenchmark(fresherBenchmark(previous.benchmark,stored.benchmark),benchmark);
    const next:ParticipantStore = {rows,coverage,source:SOURCES,
      ...(calendar ? {benchmark:{...calendar,candles:calendar.candles.slice(-400),activity:undefined}} : {})};
    await writeRecord(PARTICIPANT_KEY,next);
    return next;
  };
  const job=writes.then(async()=>typeof navigator!=='undefined' && navigator.locks
    ? await navigator.locks.request(WRITE_LOCK,()=>save()) : await save());
  writes=job.then(()=>undefined,()=>undefined);
  return job;
}

async function fetchParticipant(symbol:string,through:string|undefined,key:string,signal:AbortSignal):Promise<ParticipantPacket> {
  const query=new URLSearchParams({symbol,sessions:String(HISTORY_SESSIONS)});
  if(through)query.set('through',through);
  const res=await fetch('/api/institutional?'+query,{headers:key?{'x-market-key':key}:{},
    signal:AbortSignal.any([signal,AbortSignal.timeout(32_000)])});
  const packet=await res.json();
  if(!res.ok)throw Object.assign(Error(packet?.error||'HTTP '+res.status),{fatal:res.status===401||res.status===403});
  if(packet?.symbol!==symbol||packet?.unit!=='VND'||!Number.isFinite(packet.fetchedAt)||!Array.isArray(packet.rows)) {
    throw Error('API trả dữ liệu sai mã hoặc đơn vị.');
  }
  return {...packet,rows:packet.rows.filter((row:ParticipantRow)=>row?.symbol===symbol&&isDay(row.date)&&(!through||row.date<=through))};
}

export function useParticipantHistory(mode:'live'|'demo',apiKey:string,marketFeed?:Feed){
  const [data,setData]=useState<ParticipantStore>(EMPTY),[ready,setReady]=useState(false);
  const [issues,setIssues]=useState<string[]>([]),[progress,setProgress]=useState<{done:number;total:number}|null>(null);
  const [loading,setLoading]=useState(false);
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>{
    if(mode!=='live') return;
    let alive=true;
    void readRecord(PARTICIPANT_KEY).then(async record=>record ? readParticipantStore(record)
      : readParticipantStore(await readRecord(LEGACY_KEY),true)).then(store=>{if(alive){setData(store);setReady(true);}});
    return ()=>{alive=false;controller.current?.abort();};
  },[mode]);

  const benchmark=mode==='live'?marketFeed??data.benchmark:undefined;
  const stop=useCallback(()=>controller.current?.abort(),[]);
  const load=useCallback(async(symbols:readonly string[],through?:string)=>{
    if(mode!=='live'||!ready||controller.current)return;
    const codes=[...new Set(symbols.map(code=>code.trim().toUpperCase()).filter(Boolean))];
    if(!codes.length||codes.some(code=>!CODE.test(code)||code==='VNINDEX'||code==='VN30')){
      setIssues(['Nhập mã cổ phiếu hợp lệ.']);return;
    }
    if(through&&!isDay(through)){setIssues(['Ngày kết thúc không hợp lệ.']);return;}
    const c=new AbortController();
    controller.current=c;setProgress({done:0,total:codes.length});setIssues([]);setLoading(true);
    let calendar=benchmark,anchor=through,done=0,cursor=0,failedAuth=false;
    const packets:ParticipantPacket[]=[],notes:string[]=[];
    try{
      if(!participantCalendar(calendar).length||!marketFeed&&calendar&&Date.now()-calendar.fetchedAt>15*60_000){
        try{calendar=(await fetchFeeds([],400,apiKey,c.signal,()=>{})).series.VNINDEX??calendar;}
        catch(e){if(c.signal.aborted)throw e;notes.push('Lịch VNINDEX · '+nameOf(e));}
        if(!participantCalendar(calendar).length)notes.push('Chưa tải được lịch VNINDEX. Có thể tra giao dịch, cần lịch để đủ căn cứ lập ma trận.');
      }
      anchor??=participantCalendar(calendar).at(-1);
      const worker=async()=>{
        while(!c.signal.aborted&&!failedAuth&&cursor<codes.length){
          const symbol=codes[cursor++];
          try{
            const packet=await fetchParticipant(symbol,anchor,apiKey,c.signal);
            packets.push(packet);
            for(const side of ['f','p'] as const){
              const msg=packet.errors?.[side];
              if(msg)notes.push(symbol+' · '+SIDE_LABELS[side]+' · '+msg);
            }
          }catch(e){
            if(!c.signal.aborted){
              if((e as {fatal?:boolean}).fatal)failedAuth=true;
              notes.push(symbol+' · '+nameOf(e));
            }
          }finally{setProgress({done:++done,total:codes.length});}
        }
      };
      await Promise.all(Array.from({length:Math.min(WORKERS,codes.length)},worker));
    }catch(e){if(!c.signal.aborted)notes.push(nameOf(e));}
    finally{
      try{
        if(packets.length||calendar!==benchmark)setData(await persist(data,packets,calendar,anchor));
      }catch(e){notes.push('Lưu dữ liệu · '+nameOf(e));}
      if(c.signal.aborted)notes.unshift('Đã dừng. Giữ kết quả đã tải.');
      setIssues(notes);setLoading(false);controller.current=null;
    }
  },[apiKey,benchmark,data,marketFeed,mode,ready]);

  return useMemo(()=>({
    rows:mode==='live'?data.rows:[],coverage:mode==='live'?data.coverage:{},benchmark,
    ready:ready&&mode==='live',loading,progress,issues,load,stop,
  }),[mode,data,benchmark,ready,loading,progress,issues,load,stop]);
}
export type ParticipantHistoryClient=ReturnType<typeof useParticipantHistory>;
