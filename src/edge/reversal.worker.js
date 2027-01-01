import {fingerprint} from '../decision/snapshot';
import {readRecord,writeRecord} from '../hold/storage.mjs';
import {reversalVersion} from './reversal-model.mjs';
import {studyReversals} from './reversal-study.mjs';

self.onmessage=async({data})=>{
 try{
  const key='reversal:'+reversalVersion+':'+(data.demo?'demo':'live');
  const hash=fingerprint({...data,latestOnly:undefined});
  const old=await readRecord(key);
  if(old?.hash===hash){self.postMessage({result:old.result,cached:true});return;}
  const result=studyReversals(data,(done,total)=>{
   if(done===total||done%10===0)self.postMessage({done,total});
  });
  self.postMessage({result});
  if(!result.latestOnly&&!result.issues.some(s=>!s.endsWith('thiếu 61 nến'))){
   await writeRecord(key,{hash,result},{memoryFallback:false});
   self.postMessage({saved:(await readRecord(key))?.hash===hash});
  }
 }catch(e){self.postMessage({error:String(e)});}
};
