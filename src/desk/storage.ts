import {recordVariants} from './settings-key';
import type {LedgerRun} from './engine';
const STORE='runs',NAME='tplus-signal-ledger-v1';
function open(name=NAME):Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export const loadLedger=()=>loadRecords<LedgerRun>(NAME);
export async function loadRecords<T extends {observedAt:number}>(name:string):Promise<T[]>{const db=await open(name);try{return await new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve(r.result.sort((a:T,b:T)=>a.observedAt-b.observedAt));r.onerror=()=>reject(r.error);});}finally{db.close();}}
/** Atomic check/add preserves the first record, also across tabs. No silent memory fallback. */
export async function appendLedger(run:LedgerRun):Promise<boolean>{const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
 const ids=recordVariants(run.id,5);
 let added=false,remaining=ids.length;
 for(const id of ids){
   const get=store.getKey(id);
   get.onsuccess=()=>{if(get.result===undefined&&--remaining===0){store.add(run);added=true;}};
 }
 tx.oncomplete=()=>resolve(added);tx.onabort=()=>reject(tx.error??Error('Không lưu được nhật ký'));tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
export const mergeLedger=(runs:LedgerRun[])=>appendRecords(NAME,runs);
export async function appendRecords<T extends {id:string}>(name:string,runs:T[]):Promise<number>{const db=await open(name);try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);let n=0;for(const run of new Map(runs.map(r=>[r.id,r])).values()){const get=store.getKey(run.id);get.onsuccess=()=>{if(get.result===undefined){store.add(run);n++;}};}tx.oncomplete=()=>resolve(n);tx.onabort=()=>reject(tx.error??Error('Không nhập được nhật ký'));tx.onerror=()=>reject(tx.error);});}finally{db.close();}}

export async function readObservation<T>(name:string,id:string):Promise<T|undefined>{
  const db=await open(name);
  try{
    return await new Promise((resolve,reject)=>{
      const request=db.transaction(STORE).objectStore(STORE).get(id);
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }finally{db.close();}
}

// Giữ nguyên cả tập so sánh của lần đầu, kể cả khi hai tab chạy đồng thời.
export async function appendFirstBatch<T extends {id:string}>(name:string,prefix:string,rows:T[]){
 const db=await open(name);
 try{return await new Promise<number>((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
   let added=0;
   const get=store.getKey(IDBKeyRange.bound(prefix,prefix+'\uffff'));
   get.onsuccess=()=>{
     if(get.result!==undefined)return;
     for(const row of rows){store.add(row);added++;}
   };
   tx.oncomplete=()=>resolve(added);
   tx.onabort=()=>reject(tx.error??Error('Không lưu được rổ đối chứng'));
 });}finally{db.close();}
}
