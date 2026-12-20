import {studyPolicy,type PolicyInput} from './policy-study';
self.onmessage=(e:MessageEvent<PolicyInput>)=>{
 try{const result=studyPolicy(e.data,(done,total)=>self.postMessage({done,total}));self.postMessage({result});}
 catch(error){self.postMessage({error:String(error)});}
};
