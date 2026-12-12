import type {Feed} from './model';
export interface SnapshotMeta {version:3;savedAt:number;revision:string;scope:string[];symbols:string[];errors:Record<string,string>;bars:number;partial:boolean;mode:'live'}
export interface SavedSnapshot {meta:SnapshotMeta;feeds:Record<string,Feed>}
export interface SnapshotAdapter {read:(key:string)=>Promise<any>;readSnapshot?:()=>Promise<SavedSnapshot|null>;batch:(entries:[string,unknown][],remove:string[],all?:[string,unknown][],expectedRevision?:string)=>Promise<void>}
const META='latest-live',validSymbol=(s:string)=>/^[A-Z][A-Z0-9]{1,7}$/.test(s);
export function validateLiveFeed(s:string,f:Feed,origin:'API'|'snapshot'='API'){
  if(!validSymbol(s)||!f||typeof f.source!=='string'||/DEMO/i.test(f.source)||!Number.isFinite(f.fetchedAt)||!/^\d{4}-\d{2}-\d{2}$/.test(f.sessionDate)||!Array.isArray(f.candles)||!f.candles.length||f.candles.length>3000)throw Error('Dữ liệu '+origin+' không hợp lệ: '+s);
  for(let i=0;i<f.candles.length;i++){const b=f.candles[i];if(![b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)||b.time<=0||b.time>8640000000000||b.low<=0||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||b.volume<0||(i>0&&(b.time<=f.candles[i-1].time||Math.floor((b.time+25200)/86400)===Math.floor((f.candles[i-1].time+25200)/86400))))throw Error('OHLCV '+origin+' lỗi: '+s);}
  if(new Date((f.candles.at(-1)!.time+7*3600)*1000).toISOString().slice(0,10)!==f.sessionDate)throw Error('Ngày phiên '+origin+' không khớp: '+s);
  const fetchedLocal=new Date(f.fetchedAt+7*3600*1000);
  if(!Number.isFinite(fetchedLocal.getTime())||f.sessionDate>fetchedLocal.toISOString().slice(0,10))throw Error('Phiên giá sau ngày lấy '+origin+': '+s);
}
export function validateSnapshot(snapshot:SavedSnapshot):SavedSnapshot {
 const {meta,feeds}=snapshot||{};if(meta?.version!==3||meta.mode!=='live'||!Number.isFinite(meta.savedAt)||typeof meta.revision!=='string'||!meta.revision||!meta.errors||typeof meta.errors!=='object'||Array.isArray(meta.errors)||Object.values(meta.errors).some(v=>typeof v!=='string')||!Array.isArray(meta.scope)||meta.scope.length>1000||!meta.scope.length||new Set(meta.scope).size!==meta.scope.length||meta.scope.some(s=>typeof s!=='string'||!validSymbol(s)||['VNINDEX','VN30'].includes(s))||!Array.isArray(meta.symbols)||!feeds||Array.isArray(feeds)||typeof feeds!=='object')throw Error('Snapshot không hợp lệ hoặc không phải dữ liệu live.');
 const symbols=Object.keys(feeds);if(symbols.length>1002||!symbols.includes('VNINDEX')||!symbols.some(s=>!['VNINDEX','VN30'].includes(s))||new Set(meta.symbols).size!==meta.symbols.length||meta.symbols.length!==symbols.length||meta.symbols.some(s=>!symbols.includes(s)))throw Error('Snapshot thiếu VNINDEX / cổ phiếu hoặc thiếu bản ghi giá.');
 for(const [s,f] of Object.entries(feeds)){
  validateLiveFeed(s,f,'snapshot');
 }
 return snapshot;
}
export function snapshotOf(feeds:Record<string,Feed>,options:Partial<Pick<SnapshotMeta,'scope'|'errors'|'bars'|'partial'>>={}):SavedSnapshot {
 const symbols=Object.keys(feeds),scope=options.scope||symbols.filter(s=>!['VNINDEX','VN30'].includes(s));
 return validateSnapshot({meta:{version:3,mode:'live',savedAt:Date.now(),revision:Date.now()+'-'+Math.random().toString(36).slice(2),symbols,scope,errors:options.errors||{},bars:options.bars||Math.max(0,...Object.values(feeds).map(f=>f.candles.length)),partial:options.partial??scope.some(s=>!feeds[s])},feeds:{...feeds}});
}
export function createSnapshotRepository(adapter:SnapshotAdapter){
 let refs=new Map<string,Feed>(),previous:string[]=[],previousRevision:string|undefined,pending:SavedSnapshot|null=null,running:Promise<SnapshotMeta>|null=null;
 async function restore():Promise<SavedSnapshot|null>{
  if(adapter.readSnapshot){const saved=await adapter.readSnapshot();if(!saved)return null;const snapshot=validateSnapshot(saved);previous=snapshot.meta.symbols;previousRevision=snapshot.meta.revision;refs=new Map(Object.entries(snapshot.feeds));return snapshot;}
  const meta=await adapter.read(META);if(!meta)return null;if(!Array.isArray(meta.symbols))throw Error('Metadata snapshot bị lỗi.');
  const entries=await Promise.all(meta.symbols.map(async(s:string)=>[s,await adapter.read('feed:'+s)])),snapshot=validateSnapshot({meta,feeds:Object.fromEntries(entries)});
  previous=meta.symbols;previousRevision=meta.revision;refs=new Map(Object.entries(snapshot.feeds));return snapshot;
 }
 function save(snapshot:SavedSnapshot):Promise<SnapshotMeta>{
  // Validation is done by snapshotOf/import. Queue only the latest pending
  // checkpoint while a transaction is in flight; no unbounded write backlog.
  pending=snapshot;
  if(!running)running=(async()=>{let result!:SnapshotMeta;while(pending){const current=pending;pending=null;const entries:[string,unknown][]=[[META,current.meta]];
   for(const [s,f] of Object.entries(current.feeds))if(refs.get(s)!==f)entries.push(['feed:'+s,f]);
   await adapter.batch(entries,previous.filter(s=>!current.feeds[s]).map(s=>'feed:'+s),[[META,current.meta],...Object.entries(current.feeds).map(([s,f])=>['feed:'+s,f] as [string,unknown])],previousRevision);
   refs=new Map(Object.entries(current.feeds));previous=current.meta.symbols;previousRevision=current.meta.revision;result=current.meta;
  }return result;})().finally(()=>{running=null;});return running;
 }
 return {restore,save};
}
export function browserSnapshotAdapter():SnapshotAdapter {
 let opening:Promise<IDBDatabase>|undefined;
 const db=()=>{
  if(typeof indexedDB==='undefined')return Promise.reject(Error('Trình duyệt không cung cấp IndexedDB; hãy tải bản sao JSON.'));
  return opening??=(new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('tplus-snapshots',1);r.onupgradeneeded=()=>r.result.createObjectStore('records');r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();opening=undefined;};resolve(r.result);};r.onerror=()=>{opening=undefined;reject(Error(r.error?.message||'Không mở được kho snapshot.'));};r.onblocked=()=>{opening=undefined;reject(Error('Kho snapshot bị khóa bởi tab khác; đóng tab cũ rồi lưu lại.'));};}));
 };
 return {async read(key){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('records','readonly'),r=tx.objectStore('records').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);tx.onabort=()=>reject(tx.error||Error('Đọc snapshot bị hủy.'));});},async readSnapshot(){
  const d=await db();return new Promise<SavedSnapshot|null>((resolve,reject)=>{const tx=d.transaction('records','readonly'),store=tx.objectStore('records'),r=store.get(META),feeds:Record<string,Feed>={};let meta:SnapshotMeta|undefined;
   r.onsuccess=()=>{meta=r.result;if(!meta)return;if(!Array.isArray(meta.symbols)||meta.symbols.length>1002){tx.abort();return;}for(const symbol of meta.symbols){const f=store.get('feed:'+symbol);f.onsuccess=()=>{feeds[symbol]=f.result;};}};
   tx.oncomplete=()=>resolve(meta?{meta,feeds}:null);tx.onerror=()=>reject(tx.error||Error('Đọc snapshot lỗi.'));tx.onabort=()=>reject(tx.error||Error('Snapshot bị hủy / metadata lỗi.'));
  });
 },async batch(entries,remove,all,expectedRevision){const d=await db();return new Promise<void>((resolve,reject)=>{const tx=d.transaction('records','readwrite'),store=tx.objectStore('records');const prior=store.get(META);prior.onsuccess=()=>{for(const key of remove)store.delete(key);for(const [key,value] of (prior.result?.revision!==expectedRevision?all||entries:entries))store.put(value,key);};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||Error('Không ghi được snapshot.'));tx.onabort=()=>reject(tx.error||Error('Snapshot chưa được lưu: giao dịch bị hủy / hết quota.'));});}};
}
