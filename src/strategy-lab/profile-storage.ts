import {recordVariants} from '../desk/settings-key';
import {useEffect,useState} from 'react';
import type {SymbolProfile} from './profiles';
const eventName='tplus-exact-profile';
function open():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('tplus-exact-profiles',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('profiles',{keyPath:['key','symbol']}).createIndex('scope','key');
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
export async function loadProfiles(key:string):Promise<SymbolProfile[]>{
  const db=await open();
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction('profiles'),index=tx.objectStore('profiles').index('scope');
    const found=new Map<string,SymbolProfile>();
    for(const variant of recordVariants(key,3)){
      const r=index.getAll(variant);
      r.onsuccess=()=>{
        for(const row of r.result as SymbolProfile[]){
          const previous=found.get(row.symbol);
          if(!previous||row.cut>previous.cut||row.cut===previous.cut&&row.sourceAt>previous.sourceAt)
            found.set(row.symbol,{...row,key});
        }
      };
    }
    tx.oncomplete=()=>resolve([...found.values()]);
    tx.onabort=()=>reject(tx.error);
  });}finally{db.close();}
}
export async function saveProfile(p:SymbolProfile){
  const db=await open();
  try{const stored=await new Promise<boolean>((resolve,reject)=>{
    const tx=db.transaction('profiles','readwrite'),store=tx.objectStore('profiles'),get=store.get([p.key,p.symbol]);
    let wrote=false;
    get.onsuccess=()=>{
      const old=get.result as SymbolProfile|undefined;
      if(!old||old.cut<p.cut||(old.cut===p.cut && old.sourceAt<=p.sourceAt)){store.put(p);wrote=true;}
    };
    tx.oncomplete=()=>resolve(wrote);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
  });if(stored)window.dispatchEvent(new CustomEvent(eventName,{detail:p}));
  }finally{db.close();}
}
export function useProfiles(key:string){
  const [state,setState]=useState<{key:string;items:Record<string,SymbolProfile>;error:string}>({key:'',items:{},error:''});
  useEffect(()=>{
    let active=true;
    const pending:Record<string,SymbolProfile>={};
    const update=(e:Event)=>{const p=(e as CustomEvent<SymbolProfile>).detail;if(p.key!==key)return;
      pending[p.symbol]=p;setState(s=>({key,items:{...(s.key===key?s.items:{}),[p.symbol]:p},error:''}));};
    window.addEventListener(eventName,update);
    loadProfiles(key).then(rows=>{if(active)setState({key,items:{...Object.fromEntries(rows.map(r=>[r.symbol,r])),...pending},error:''});})
      .catch(e=>{if(active)setState({key,items:{...pending},error:'Không nạp được hồ sơ: '+String(e)});});
    return()=>{active=false;window.removeEventListener(eventName,update);};
  },[key]);
  return state.key===key?state:{key,items:{},error:''};
}
