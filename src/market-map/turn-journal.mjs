import {turnBoard,sectorsFor} from './flow-turns.mjs';
import {readRecord} from '../hold/storage.mjs';
import {tradingIndustryMembership as industryMembership} from '../workspace/industries';
const eventName='tplus:turns-saved';
let connection,channel,listeners=0;
function updatesChannel(){
 try{return typeof BroadcastChannel==='function'?new BroadcastChannel(eventName):null;}catch{return null;}
}
function open(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const req=indexedDB.open('tplus-flow-turns-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('signals',{keyPath:'id'});
  let blocked=false;
  req.onblocked=()=>{blocked=true;reject(Error('Kho nhật ký đang bị khóa bởi tab khác.'));};
  req.onsuccess=()=>{
   const db=req.result;
   if(blocked){db.close();return;}
   db.onversionchange=()=>{db.close();connection=null;};
   resolve(db);
  };
  req.onerror=()=>reject(req.error);
 }).catch(e=>{connection=null;throw e;});
 return connection;
}
export async function listTurns(){
 const db=await open();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('signals'),r=tx.objectStore('signals').getAll();
  tx.oncomplete=()=>resolve(r.result.reverse());
  tx.onerror=tx.onabort=()=>reject(tx.error||Error('Không đọc được nhật ký.'));
 });
}
export function onTurns(fn){
 const updates=channel??=updatesChannel();
 if(updates){listeners++;updates.addEventListener('message',fn);}
 else window.addEventListener('focus',fn);
 window.addEventListener(eventName,fn);
 return ()=>{
  window.removeEventListener(eventName,fn);
  if(!updates){window.removeEventListener('focus',fn);return;}
  updates.removeEventListener('message',fn);
  if(!--listeners){updates.close();channel=null;}
 };
}
/** @param {AbortSignal} [signal] */
export async function saveScanTurns(feeds,symbols,signal){
 signal?.throwIfAborted();
 const observedAt=Date.now();
 if(feeds.VNINDEX?.fetchedAt>observedAt)return 'Thời điểm lấy VNINDEX sau giờ của trình duyệt. Kiểm tra giờ và quét lại.';
 const available=Object.fromEntries(Object.entries(feeds).filter(([,feed])=>feed?.fetchedAt<=observedAt));
 const board=turnBoard(available,symbols,{now:observedAt});
 if(board.reason)return board.reason;
 const events=board.rows.filter(r=>r.event);if(!events.length)return '0 tín hiệu đổi chiều mới trong '+board.rows.length+' mã đủ dữ liệu.';
 const [current,catalog,db]=await Promise.all([readRecord('institutional-participants-v2'),readRecord('industry-catalog'),open()]);
 const legacy=current?null:await readRecord('institutional-cafef-v1');
 const data=current??(legacy&&{source:'CafeF · tự doanh',rows:(legacy.rows||[]).filter(r=>r.p!=null).map(r=>({...r,f:null,fSource:undefined}))});
 signal?.throwIfAborted();
 const money=new Map((data?.rows||[]).filter(r=>r.date===board.day).map(r=>[r.symbol,r]));
 const membership=industryMembership(catalog?.rows||[],'3').map;
 const sectors=new Map(sectorsFor(board,membership).map(g=>[g.id,g]));
 let added=0;
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('signals','readwrite'),store=tx.objectStore('signals');
  for(const row of events){
   const id=row.day+'/'+row.symbol,check=store.getKey(id);
   check.onsuccess=()=>{if(check.result!==undefined)return;
    store.add({...row,id,observedAt,benchmark:board.benchmark,industry:membership[row.symbol]?.name||null,breadth:sectors.get(membership[row.symbol]?.id||'__unknown'),net:money.get(row.symbol)||null,netSource:data?.source||null});added++;};
  }
  tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error||Error('Không lưu được nhật ký.'));
 });window.dispatchEvent(new Event(eventName));
 if(added){
  const updates=channel??updatesChannel();
  try{updates?.postMessage(null);}catch{/* The journal transaction has already committed. */}
  finally{if(!channel)updates?.close();}
 }
 return 'Nhật ký dòng tiền: thêm '+added+' tín hiệu · '+board.rows.length+'/'+board.universe.length+' mã đủ dữ liệu.';
}
