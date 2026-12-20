import {studyPolicySeries,type PolicySeriesInput} from './policy-series';

self.onmessage=(event:MessageEvent<PolicySeriesInput>)=>{
 try{
  const result=studyPolicySeries(event.data,(done,total)=>self.postMessage({done,total}));
  self.postMessage({result});
 }catch(error){
  self.postMessage({error:error instanceof Error?error.message:String(error)});
 }
};
