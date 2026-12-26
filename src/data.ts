import {createMarketReader,localRecoveryAllowed} from './market-feed';
import {needsVndirectBasis} from './provider-prices.mjs';
import {needsCloseRefresh} from './session-clock.mjs';
import type { Feed } from './model';
import {readRecord} from './hold/storage.mjs';
import {browserSnapshotAdapter,createSnapshotRepository,snapshotOf} from './snapshots';
import type {SavedSnapshot} from './snapshots';
// Pre-1.88 quotes may contain a mixture of raw and adjusted rows. Keep the backup intact.
export function assertSnapshotBasis(feeds:Record<string,Feed>){
 for (const [symbol,f] of Object.entries(feeds)) {
  if (needsVndirectBasis(symbol,f))
    throw Error(symbol+' · Snapshot VNDirect cũ chưa xác minh cơ sở giá. Hãy quét lại để dùng dữ liệu nhất quán.');
 }
}
const TTL=90_000;
const memory=new Map<string,Feed>();
export function restoreFeeds():Record<string,Feed> {try {const d=JSON.parse(localStorage.getItem('tplus.snapshot')||'null');if(d?.version!==1||typeof d.feeds!=='object'||Array.isArray(d.feeds))return {};assertSnapshotBasis(d.feeds);return d.feeds;}catch{return {};}}
const repository=createSnapshotRepository(browserSnapshotAdapter());
export async function restoreSavedSnapshot():Promise<SavedSnapshot|null> {
 let failure:unknown;
 try{const saved=await repository.restore();if(saved){assertSnapshotBasis(saved.feeds);return saved;}}catch(e){failure=e;}
 // Migration does not require the old localStorage pointer. Preserve source
 // timestamps; loading a snapshot is never a market-data refresh.
 const old=await readRecord('tplus-scan-snapshot-v2');
 if(old?.feeds){assertSnapshotBasis(old.feeds);const snapshot=snapshotOf(old.feeds);snapshot.meta.savedAt=old.savedAt;return snapshot;}
 const legacy=restoreFeeds();if(Object.keys(legacy).length){const snapshot=snapshotOf(legacy);snapshot.meta.savedAt=Math.max(...Object.values(legacy).map(f=>f.fetchedAt));return snapshot;}
 if(failure)throw failure;return null;
}
export async function restoreLargeFeeds():Promise<Record<string,Feed>> {return (await restoreSavedSnapshot())?.feeds||{};}
export async function saveFeeds(feeds:Record<string,Feed>,options:Parameters<typeof snapshotOf>[1]={}) {
 const meta=await repository.save(snapshotOf(feeds,options));
 try{localStorage.setItem('tplus.snapshot',JSON.stringify({version:3,savedAt:meta.savedAt,count:meta.symbols.length}));}catch{/* IndexedDB commit is authoritative, pointer is optional. */}
 return meta;
}
export async function fetchFeeds(symbols:string[],bars:number,key:string,signal:AbortSignal,onProgress:(done:number,total:number,series:Record<string,Feed>,errors:Record<string,string>)=>void, previous?:{feeds:Record<string,Feed>;errors:Record<string,string>;refresh?:ReadonlySet<string>},onLegacy?:()=>void) {
 const readFeed=createMarketReader(bars,signal,onLegacy);
 let legacyLocal=false;
 // Discard expired / different-history caches before a new scan. They must not retain old full universes indefinitely.
 for(const [id,feed] of memory)if(Date.now()-feed.fetchedAt>=TTL||!id.endsWith(':'+bars))memory.delete(id);
 const scope=[...new Set(['VNINDEX',...symbols])];
 const series:Record<string,Feed>={},errors:Record<string,string>={};
 for(const s of scope){
   if(previous?.feeds[s]&&!needsVndirectBasis(s,previous.feeds[s])&&!needsCloseRefresh(previous.feeds[s],Date.now()))series[s]=previous.feeds[s];
   else if(previous?.errors[s])errors[s]=previous.errors[s];
 }
 const uniq=scope.filter(s=>!series[s]);let done=scope.length-uniq.length;
 // Three symbols + VNINDEX fit a single bounded request. Sequential batches keep pressure predictable.
 for(let i=0;i<uniq.length;i+=4) {
  signal.throwIfAborted();
  const batch=uniq.slice(i,i+4),missing=batch.filter(s=>{const hit=memory.get(`${s}:${bars}`);if(hit&&!previous?.refresh?.has(s)&&!needsVndirectBasis(s,hit)&&!needsCloseRefresh(hit,Date.now())&&Date.now()-hit.fetchedAt<TTL){series[s]={...hit,cached:true};return false;}return true;});
  let blocked:unknown;
  if(missing.length){
    try{
      const direct=legacyLocal && !missing.some(s=>s==='VNINDEX'||s==='VN30');
      let payload:{series?:Record<string,Feed>;errors?:Record<string,string>;error?:string}={};
      if(!direct){
        const response=await fetch(`/api/market?symbols=${missing.join(',')}&bars=${bars}`,{
          headers:key?{'x-market-key':key}:{},signal:AbortSignal.any([signal,AbortSignal.timeout(27_000)]),
        });
        payload=await response.json().catch(()=>({}));
        if([401,403,429].includes(response.status))throw Object.assign(Error(payload.error||'HTTP '+response.status),{fatal:true,status:response.status,retryAfter:response.headers.get('Retry-After')});
        if(!response.ok&&!payload.errors)throw Error(payload.error||'HTTP '+response.status);
      }
      const accept=async(s:string)=>{
        try{
          if(payload.errors?.[s])throw Error(String(payload.errors[s]));
          if(!direct&&!payload.series?.[s])throw Error('API thiếu kết quả cho '+s);
          const f=await readFeed(s,payload.series?.[s]);
          series[s]=f;memory.set(s+':'+bars,f);
          if(memory.size>400)memory.delete(memory.keys().next().value!);
        }catch(e){
          signal.throwIfAborted();
          if((e as {fatal?:boolean}).fatal)blocked=e;
          errors[s]=e instanceof Error?e.message:String(e);
        }
      };
      if(direct)await Promise.all(missing.map(accept));
      else {
        for(const s of missing)await accept(s);
        // Only an entirely pre-1.88 response on an unkeyed local installation
        // can switch subsequent batches. Never double download the universe.
        const stocks=missing.filter(s=>s!=='VNINDEX'&&s!=='VN30');
        if(!key&&localRecoveryAllowed()&&payload.series?.VNINDEX&&!payload.series.VNINDEX.priceBasis&&
           stocks.length>0&&stocks.every(s=>needsVndirectBasis(s,payload.series?.[s])&&series[s]))legacyLocal=true;
      }
    }catch(e){
      if(signal.aborted||(e as {fatal?:boolean}).fatal)throw e;
      for(const s of missing)errors[s]=e instanceof Error?e.message:String(e);
    }
  }
  for(const s of batch)if(series[s])delete errors[s];
  done+=batch.length;onProgress(done,scope.length,{...series},{...errors});
  if(blocked)throw blocked;
 }
 return {series,errors};
}
