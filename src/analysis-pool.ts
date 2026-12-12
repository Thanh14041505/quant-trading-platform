import type {AnalysisRequest, AnalysisReply} from './analysis-pipeline';

type Device={hardwareConcurrency:number;deviceMemory?:number};
export function analysisWorkerCount(symbols:number,device:Device){
  return symbols>=24&&device.hardwareConcurrency>=4&&(device.deviceMemory??4)>=4?2:1;
}

// The pipeline still owns a single in-flight job. Divide only its current
// patch, then return symbols in request order regardless of worker speed.
export function splitAnalysis(workers:Pick<Worker,'postMessage'>[],receive:(reply:AnalysisReply)=>void){
  let pending:{request:AnalysisRequest; replies:Map<number,AnalysisReply>; count:number}|undefined;
  function postMessage(request:AnalysisRequest){
    const entries=Object.entries(request.patch);
    const count=request.detail?1:Math.min(workers.length,entries.length);
    pending={request,replies:new Map(),count};
    for(let i=0;i<count;i++){
      const patch=Object.fromEntries(entries.filter((_,index)=>index%count===i));
      workers[i].postMessage({...request,patch});
    }
  }
  function accept(worker:number,reply:AnalysisReply){
    if(!pending||worker>=pending.count||pending.request.job!==reply.job||pending.request.epoch!==reply.epoch)return;
    const {request,replies,count}=pending;
    replies.set(worker,reply);
    if(replies.size!==count)return;
    const merged:AnalysisReply={job:request.job,epoch:request.epoch,results:{},errors:{}};
    Object.keys(request.patch).forEach((s,i)=>{
      const part=replies.get(i%count)!;
      if(part.results[s])merged.results[s]=part.results[s];
      if(part.errors[s])merged.errors[s]=part.errors[s];
    });
    pending=undefined;
    receive(merged);
  }
  return {postMessage,accept};
}
