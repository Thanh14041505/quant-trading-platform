import {trialDiagnostics,type ReturnPoint} from './trial-diagnostics';
import {studySymbol,type SymbolProfile} from './profiles';
import type {Settings,Feed} from '../model';
let config:{settings:Settings;benchmark:Feed;mode:string;cut:string};
self.onmessage=e=>{
  if(e.data.type==='configure'){config=e.data;return;}
  try{
    const old=e.data.old as SymbolProfile|undefined;
    const trials:ReturnPoint[][]=[];
    const result=studySymbol(e.data.symbol,e.data.feed,config.benchmark,config.settings,config.mode,config.cut,old?.diagnostics?old:undefined,
      (done,total)=>self.postMessage({type:'progress',done,total}),
      curve=>trials.push(curve.slice(1).map((p,i)=>({time:p.time,value:p.equity/curve[i].equity-1}))));
    if(result!==old)result.diagnostics=trialDiagnostics(trials);
    self.postMessage(result===old?{type:'result',cached:true}:{type:'result',cached:false,result});
  }catch(error){self.postMessage({type:'error',message:String(error)});}
};
