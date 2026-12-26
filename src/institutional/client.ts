import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {fetchFeeds} from '../data';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import type {Feed} from '../model';
import {type ParticipantPeriod,participantCalendar} from './participant-history';

export const PARTICIPANT_KEY = 'institutional-participants-v2';
const LEGACY_KEY = 'institutional-cafef-v1';
const WRITE_LOCK = 'tplus-participant-history';
const HISTORY_SESSIONS = 60;
const SYNC_INTERVAL_MS = 2_200;
const DEFAULT_RETRY_MS = 60_000;
const CHECKPOINT_SIZE = 4;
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
  crtCheckedAt?:number|null;
  crtAdded?:number;
  disputedDays?:string[];
  agreedDays?:string[];
}
export interface SymbolCoverage {
  f?:ParticipantSideCoverage;
  p?:ParticipantSideCoverage;
  checkedThrough?:string;
  checkedAt?:number;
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
  checkedAt?:number;
  retryAt?:number;
  rows:ParticipantRow[];
  errors?:Partial<Record<Actor,string>>;
  coverage?:SymbolCoverage;
  invalidDays?:Partial<Record<Actor,string[]>>;
}

const SOURCES = 'VNDirect · ngoại | CafeF + CRQuant · tự doanh';
const EMPTY:ParticipantStore = {rows:[],coverage:{},source:SOURCES};
const SIDE_LABELS:Record<Actor,string> = {f:'khối ngoại',p:'tự doanh'};
const isDay = (d:string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d))
  && new Date(d).toISOString().slice(0,10)===d;
const numberOrNull = (value:number|null) => Number.isSafeInteger(value) ? value : null;
const nameOf = (e:unknown) => e instanceof Error ? e.message : 'Không tải được dữ liệu';

export function participantRetryAt(header:string|null,status:number,reported:unknown,now=Date.now()):number|undefined {
  const fromHeader=header && /^\d+$/.test(header.trim()) ? now+Number(header)*1_000 : header ? Date.parse(header) : NaN;
  const fromBody=typeof reported==='number'?reported:NaN;
  const valid=(time:number)=>Number.isFinite(time)&&time>=now&&time<8.64e15;
  if(valid(fromHeader)||valid(fromBody))return Math.max(now+1_000,valid(fromHeader)?fromHeader:0,valid(fromBody)?fromBody:0);
  return status===429 ? now+DEFAULT_RETRY_MS : undefined;
}

/** Bulk retries reuse this session's recent checks. A direct quote always checks with the server. */
export function participantRecentlyChecked(coverage:SymbolCoverage|undefined,through:string|undefined,now=Date.now()):boolean {
  if(!through||!coverage?.checkedAt||coverage.checkedThrough!==through||coverage.checkedAt>now
    ||coverage.f?.fetchedAt==null||coverage.p?.fetchedAt==null||coverage.p.crtCheckedAt==null)return false;
  const complete=[coverage.f,coverage.p].every(side=>side.status==='complete'&&side.to===through);
  return now-coverage.checkedAt<(complete?60:30)*60_000;
}

type SyncProgress = {done:number;total:number;cached:number};
type SyncFailure = Error & {fatal?:boolean;retryAt?:number};
type SyncOptions = {
  signal:AbortSignal;
  request:(symbol:string)=>Promise<ParticipantPacket>;
  cached:(symbol:string)=>boolean;
  onPacket:(packet:ParticipantPacket)=>Promise<void>|void;
  onError:(symbol:string,error:unknown)=>void;
  onProgress:(progress:SyncProgress)=>void;
  clock?:()=>number;
  delay?:(ms:number,signal:AbortSignal)=>Promise<void>;
};

function syncDelay(ms:number,signal:AbortSignal):Promise<void> {
  if(signal.aborted)return Promise.resolve();
  return new Promise(resolve=>{
    const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};
    const timer=setTimeout(finish,ms);
    signal.addEventListener('abort',finish,{once:true});
  });
}

export async function syncParticipantCodes(codes:readonly string[], {
  signal,request,cached,onPacket,onError,onProgress,clock=Date.now,delay=syncDelay,
}:SyncOptions):Promise<{done:number;retryAt?:number}> {
  let done=0,fromCache=0,nextDispatch=0;
  for(const symbol of codes){
    if(signal.aborted)break;
    if(cached(symbol))fromCache++;
    else {
      const wait=nextDispatch-clock();
      if(wait>0)await delay(wait,signal);
      if(signal.aborted)break;
      nextDispatch=clock()+SYNC_INTERVAL_MS;
      try{
        const packet=await request(symbol);
        await onPacket(packet);
        if(packet.retryAt!==undefined)return {done,retryAt:packet.retryAt};
      }catch(error){
        if(signal.aborted)break;
        onError(symbol,error);
        const {fatal,retryAt}=error as Partial<SyncFailure> ?? {};
        if(retryAt!==undefined||fatal)return {done,retryAt};
      }
    }
    onProgress({done:++done,total:codes.length,cached:fromCache});
  }
  return {done};
}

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

export function applyParticipantPackets(before:readonly ParticipantRow[], packets:readonly ParticipantPacket[], prior:Record<string,SymbolCoverage>={}) {
  const invalid=new Map<string,number>();
  const confirmedCrt=new Set(before.filter(row=>row.pSource?.source==='CRQuant').map(row=>`${row.symbol}/${row.date}`));
  const updates:ParticipantRow[]=[];
  for(const packet of packets){
    const p=packet.coverage?.p;
    const conflicts=new Set(prior[packet.symbol]?.p?.disputedDays);
    const agreed=new Set(p?.agreedDays);
    const preserveCrt=(day:string)=>p?.crtCheckedAt===null&&confirmedCrt.has(`${packet.symbol}/${day}`);
    for(const row of packet.rows){
      updates.push(preserveCrt(row.date)||conflicts.has(row.date)&&!agreed.has(row.date)
        ? {...row,p:null,pSource:undefined}:row);
    }
    for(const side of ['f','p'] as const){
      const at=packet.coverage?.[side]?.fetchedAt??packet.fetchedAt;
      for(const day of packet.invalidDays?.[side]??[]){
        if(!isDay(day)||side==='p'&&preserveCrt(day))continue;
        const key=[packet.symbol,day,side].join('/');
        invalid.set(key,Math.max(at,invalid.get(key)??0));
      }
    }
  }
  const rows=mergeParticipantRows(before,updates);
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
    const rows=applyParticipantPackets(stored.rows,packets,stored.coverage);
    const coverage={...stored.coverage};
    for(const packet of packets){
      if((coverage[packet.symbol]?.fetchedAt??0)>packet.fetchedAt)continue;
      const p=packet.coverage?.p;
      const disputed=new Set(coverage[packet.symbol]?.p?.disputedDays);
      for(const day of p?.agreedDays??[])disputed.delete(day);
      for(const day of p?.disputedDays??[])disputed.add(day);
      const pCoverage=p?{...p,agreedDays:undefined,disputedDays:[...disputed].sort().slice(-250)}:undefined;
      coverage[packet.symbol]={...packet.coverage,p:pCoverage,checkedThrough:through,fetchedAt:packet.fetchedAt,
        checkedAt:packet.retryAt===undefined?packet.checkedAt??Date.now():undefined};
    }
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
  const packet=await res.json().catch(()=>null);
  const retryAt=participantRetryAt(res.headers.get('Retry-After'),res.status,packet?.retryAt);
  if(!res.ok)throw Object.assign(Error(packet?.error||'HTTP '+res.status),{fatal:res.status===401||res.status===403,retryAt});
  const fetchedAt=packet?.fetchedAt===null&&packet?.rows?.length===0?packet.checkedAt:packet?.fetchedAt;
  if(packet?.symbol!==symbol||packet?.unit!=='VND'||!Number.isFinite(fetchedAt)||!Array.isArray(packet.rows)) {
    throw Object.assign(Error(packet?.error||'API trả dữ liệu sai mã hoặc đơn vị.'),{retryAt});
  }
  return {...packet,fetchedAt,retryAt,rows:packet.rows.filter((row:ParticipantRow)=>row?.symbol===symbol&&isDay(row.date)&&(!through||row.date<=through))};
}

export function useParticipantHistory(mode:'live'|'demo',apiKey:string,marketFeed?:Feed){
  const [data,setData]=useState<ParticipantStore>(EMPTY),[ready,setReady]=useState(false);
  const [issues,setIssues]=useState<string[]>([]),[progress,setProgress]=useState<SyncProgress|null>(null);
  const [loading,setLoading]=useState(false),[retryAt,setRetryAt]=useState<number|undefined>();
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>{
    if(mode!=='live') return;
    let alive=true;
    void readRecord(PARTICIPANT_KEY).then(async record=>record ? readParticipantStore(record)
      : readParticipantStore(await readRecord(LEGACY_KEY),true)).then(store=>{if(alive){setData(store);setReady(true);}});
    return ()=>{alive=false;controller.current?.abort();};
  },[mode]);

  useEffect(()=>{
    if(retryAt===undefined)return;
    let timer:ReturnType<typeof setTimeout>;
    const check=()=>{
      const remaining=retryAt-Date.now();
      if(remaining<=0)setRetryAt(undefined);
      else timer=setTimeout(check,Math.min(remaining,2_147_483_647));
    };
    check();return ()=>clearTimeout(timer);
  },[retryAt]);

  const benchmark=mode==='live'?marketFeed??data.benchmark:undefined;
  // Engine quyết định rất nặng: giữ nguyên đầu vào trong lúc đang đồng bộ, chỉ cập nhật khi xong hoặc dừng.
  // Bảng ngoại/tự doanh vẫn dùng data.rows nên vẫn hiện dần.
  const [period,setPeriod]=useState<ParticipantPeriod>(5),[day,setDay]=useState('');
  const [engineRows,setEngineRows]=useState(data.rows);
  if(!loading&&engineRows!==data.rows)setEngineRows(data.rows);
  const stop=useCallback(()=>controller.current?.abort(),[]);
  const load=useCallback(async(symbols:readonly string[],through?:string,options?:{refreshMissing?:boolean})=>{
    if(mode!=='live'||!ready||controller.current||retryAt!==undefined&&retryAt>Date.now())return;
    const codes=[...new Set(symbols.map(code=>code.trim().toUpperCase()).filter(Boolean))];
    if(!codes.length||codes.some(code=>!CODE.test(code)||code==='VNINDEX'||code==='VN30')){
      setIssues(['Nhập mã cổ phiếu hợp lệ.']);return;
    }
    if(through&&!isDay(through)){setIssues(['Ngày kết thúc không hợp lệ.']);return;}
    const c=new AbortController();
    controller.current=c;setProgress({done:0,total:codes.length,cached:0});setIssues([]);setLoading(true);
    let calendar=benchmark,anchor=through,current=data,savedAny=false;
    const packets:ParticipantPacket[]=[],notes:string[]=[];
    const checkpoint=async()=>{
      if(!packets.length&&calendar===benchmark)return;
      try{
        current=await persist(current,packets,calendar,anchor);
        packets.length=0;savedAny=true;setData(current);
      }catch(e){
        const message='Lưu dữ liệu · '+nameOf(e);
        if(!notes.includes(message))notes.push(message);
      }
    };
    try{
      if(!participantCalendar(calendar).length||!marketFeed&&calendar&&Date.now()-calendar.fetchedAt>15*60_000){
        try{calendar=(await fetchFeeds([],400,apiKey,c.signal,()=>{})).series.VNINDEX??calendar;}
        catch(e){if(c.signal.aborted)throw e;notes.push('Lịch VNINDEX · '+nameOf(e));}
        if(!participantCalendar(calendar).length)notes.push('Chưa tải được lịch VNINDEX. Có thể tra giao dịch, cần lịch để đủ căn cứ lập ma trận.');
      }
      anchor??=participantCalendar(calendar).at(-1);
      const outcome=await syncParticipantCodes(codes,{
        signal:c.signal,request:symbol=>fetchParticipant(symbol,anchor,apiKey,c.signal),
        cached:symbol=>!options?.refreshMissing&&codes.length>1&&participantRecentlyChecked(current.coverage[symbol],anchor),
        onPacket:async packet=>{
          packets.push(packet);
          for(const side of ['f','p'] as const){
            const msg=packet.errors?.[side];
            if(msg)notes.push(packet.symbol+' · '+SIDE_LABELS[side]+' · '+msg);
          }
          if(!savedAny||packets.length>=CHECKPOINT_SIZE)await checkpoint();
        },
        onError:(symbol,error)=>notes.push(symbol+' · '+nameOf(error)),onProgress:setProgress,
      });
      if(outcome.retryAt!==undefined){
        setRetryAt(outcome.retryAt);
        notes.unshift(`Nguồn giới hạn lượt gọi. Còn ${codes.length-outcome.done} mã chưa tra xong. Thử lại sau ${new Date(outcome.retryAt).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}.`);
      }
    }catch(e){if(!c.signal.aborted)notes.push(nameOf(e));}
    finally{
      if(packets.length||!savedAny)await checkpoint();
      if(c.signal.aborted)notes.unshift('Đã dừng. Giữ kết quả đã tải.');
      setIssues(notes);setLoading(false);controller.current=null;
    }
  },[apiKey,benchmark,data,marketFeed,mode,ready,retryAt]);

  return useMemo(()=>({
    display:{period,setPeriod,day,setDay},rows:mode==='live'?data.rows:[],engineRows:mode==='live'?engineRows:[],coverage:mode==='live'?data.coverage:{},benchmark,
    ready:ready&&mode==='live',loading,progress,retryAt,issues,load,stop,
  }),[period,day,mode,data,engineRows,benchmark,ready,loading,progress,retryAt,issues,load,stop]);
}
export type ParticipantHistoryClient=ReturnType<typeof useParticipantHistory>;
