import {runStudy,type StudyInput} from './study';
self.onmessage=({data}:MessageEvent<StudyInput>)=>{
 try{
  const report=runStudy(data,(done,total,date)=>self.postMessage({type:'progress',done,total,date}));
  self.postMessage({type:'result',report});
 }catch(error){
  self.postMessage({type:'error',message:error instanceof Error?error.message:String(error)});
 }
};
