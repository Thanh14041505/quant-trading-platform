/** One running job and one replaceable latest input; never enqueue a universe per render. */
export function createMapPipeline(post,publish){
 let serial=0,latest=null,running=null,disposed=false;
 const pump=()=>{if(disposed||running||!latest)return;running=latest;post(running);};
 return {
  update(payload){if(disposed)return;latest={...payload,job:++serial};publish({computing:true});pump();},
  receive(reply){
   if(disposed||!running||reply.job!==running.job)return;
   const input=running;
   running=null;
   if(reply.job===latest.job){
    latest=null;
    if(reply.error)publish({computing:false,error:reply.error});
    else publish({computing:false,result:reply,error:''},input);
   }
   pump();
  },
  fail(message){if(disposed)return;running=null;latest=null;publish({computing:false,error:message});},
  dispose(){disposed=true;running=null;latest=null;}
 };
}
