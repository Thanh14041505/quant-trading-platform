import {readRecord,writeRecord} from '../hold/storage.mjs';
import {phaseLeaders} from './phase-leaders.mjs';

// Tổng quan và Khuyến nghị có thể mở đồng thời với Radar. Tái dùng đúng bộ nến và cấu hình.
export async function cachedPhase(data,hash){
 const key='phase:5:'+(data.demo?'demo':'live');
 async function load(){
  const saved=await readRecord(key);
  if(saved?.hash===hash)return saved.phase;
  const phase=phaseLeaders(data);
  await writeRecord(key,{phase,hash},{memoryFallback:false});
  return phase;
 }
 if(!globalThis.navigator?.locks)return load();
 try{return await navigator.locks.request(key,load);}
 catch(error){if(error.name==='SecurityError')return load();throw error;}
}
