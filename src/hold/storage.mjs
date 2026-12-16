const memory=new Map();let dbPromise;
function db(){if(typeof indexedDB==='undefined')return Promise.resolve(null);return dbPromise??=(new Promise((resolve,reject)=>{const req=indexedDB.open('tplus-fundamental-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('records');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);}));}
export async function readRecord(key){try{const d=await db();if(!d)return memory.get(key);return await new Promise((resolve,reject)=>{const r=d.transaction('records').objectStore('records').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}catch{return memory.get(key);}}
export async function writeRecord(key,value,{memoryFallback=true}={}){try{const d=await db();if(!d){if(memoryFallback)memory.set(key,value);return;}await new Promise((resolve,reject)=>{const tx=d.transaction('records','readwrite');tx.objectStore('records').put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}catch{if(!memoryFallback)return;memory.set(key,value);if(memory.size>300)memory.delete(memory.keys().next().value);}}

// Apply a revision to the latest committed record, including edits made in another tab.
export async function updateRecord(key,update){
 const database=await db();
 if(!database)throw Error('Trình duyệt chưa cho phép lưu dữ liệu.');
 return new Promise((resolve,reject)=>{
   const tx=database.transaction('records','readwrite'),store=tx.objectStore('records');
   const request=store.get(key);
   let result;
   request.onsuccess=()=>{
     try{
       result=update(request.result);
       store.put(result,key);
     }catch(error){tx.abort();reject(error);}
   };
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(tx.error??Error('Không ghi được dữ liệu.'));
 });
}
