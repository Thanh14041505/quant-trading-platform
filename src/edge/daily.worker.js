import {fingerprint} from '../decision/snapshot';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import {dailyStudy,edition} from './daily-study.mjs';

self.onmessage=async({data})=>{
 try{
  const key='entry:'+edition+':'+(data.demo?'demo':'live'),hash=fingerprint(data);
  const old=await readRecord(key);
  if(old?.hash===hash){self.postMessage({result:old.result,cached:true});return;}
  const preview=dailyStudy({...data,quick:true});
  self.postMessage({preview});
  const result=dailyStudy(data,(done,total)=>self.postMessage({done,total}));
  self.postMessage({result});
  if(result.issues.some(s=>/Error/.test(s)))return;
  await writeRecord(key,{hash,result},{memoryFallback:false});
  self.postMessage({saved:(await readRecord(key))?.hash===hash});
 }catch(e){self.postMessage({error:String(e)});}
};
