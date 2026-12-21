import {sessionKey} from './session-clock.mjs';
import {analysisKey} from './desk/settings-key';
import type {Analysis,Feed,Settings} from './model';
export type AnalysisWire=Omit<Analysis,'feed'>;
export interface AnalysisInput {feeds:Record<string,Feed>;settings:Settings;symbols:string[];mode:string}
export interface AnalysisRequest {clock?:number;job:number;epoch:number;detail:boolean;patch:Record<string,Feed>;benchmark?:Feed;settings:Settings;mode:string;research?:boolean}
export interface AnalysisReply {job:number;epoch:number;results:Record<string,AnalysisWire>;errors:Record<string,string>}
export interface AnalysisState {input?:AnalysisInput;clock?:number;analyses:Analysis[];detail:Analysis|null;errors:Record<string,string>;pending:number;available:number;working:boolean;failure:string}
type Port={postMessage:(request:AnalysisRequest)=>void};
/** One outstanding bounded batch. New input replaces a reference, never queues a message. */
export function createAnalysisPipeline(port:Port,publish:(state:AnalysisState)=>void,batchSize=4,now=()=>Date.now()){
 let clock=now();
 let input:AnalysisInput|undefined,signature='',epoch=0,job=0,selected:string|null=null,detail:Analysis|null=null,stopped=false,paused=false,failure='';
 let inFlight:{request:AnalysisRequest;feeds:Record<string,Feed>}|null=null;
 const records=new Map<string,{feed:Feed;analysis:Analysis}>(),errors=new Map<string,{feed:Feed;message:string}>();
 const valid=(s:string,f:Feed)=>input?.feeds[s]===f&&input.symbols.includes(s);
 // Nhớ chi tiết của các mã vừa xem để mở lại không phải tính lại. Chỉ dùng khi đúng cùng object feed;
 // bị xoá cùng lúc với records khi settings, mode, phiên hoặc VNINDEX đổi.
 const details=new Map<string,Analysis>(),DETAIL_LIMIT=20;
 function restoreDetail(){
  const hit=selected?details.get(selected):undefined;
  if(hit&&valid(selected!,hit.feed)&&records.has(selected!))detail=hit;
 }
 const available=()=>input?input.symbols.filter(s=>!!input!.feeds[s]):[];
 const pending=()=>available().filter(s=>records.get(s)?.feed!==input!.feeds[s]&&errors.get(s)?.feed!==input!.feeds[s]);
 let published:Analysis[]=[],publishedErrors:Record<string,string>={};
 const emit=()=>{const next=[...records.values()].map(r=>r.analysis);if(next.length!==published.length||next.some((a,i)=>a!==published[i]))published=next;const entries=[...errors].map(([s,e])=>[s,e.message] as const);if(entries.length!==Object.keys(publishedErrors).length||entries.some(([s,msg])=>publishedErrors[s]!==msg))publishedErrors=Object.fromEntries(entries);publish({input,clock,analyses:published,detail,errors:publishedErrors,pending:pending().length,available:available().length,working:!!inFlight,failure});};
 function pump(){
  if(stopped||!input)return;
  restoreDetail();
  if(paused||failure||inFlight)return;
  const needsDetail=selected&&input.feeds[selected]&&input.symbols.includes(selected)&&records.has(selected)&&errors.get(selected)?.feed!==input.feeds[selected]&&(!detail||detail.row.symbol!==selected||detail.feed!==input.feeds[selected]);
  const symbols=needsDetail?[selected!]:pending().slice(0,Math.max(1,Math.min(8,batchSize)));
  if(!symbols.length)return;
  const patch=Object.fromEntries(symbols.map(s=>[s,input!.feeds[s]]));
  const request:AnalysisRequest={clock,job:++job,epoch,detail:!!needsDetail,...(needsDetail?{research:true}:{}),patch,benchmark:input.feeds.VNINDEX,settings:input.settings,mode:input.mode};
  inFlight={request,feeds:patch};
  try{port.postMessage(request);}catch(e){failure='Không gửi được dữ liệu phân tích: '+String(e);inFlight=null;}
 }
 function update(next:AnalysisInput){
  if(stopped)return;
  const at=now();
  const key=analysisKey(next.settings)+':'+next.mode+':'+sessionKey(at);
  if(input?.feeds!==next.feeds||input?.settings!==next.settings||input?.symbols!==next.symbols||signature!==key)clock=at;
  const reset=key!==signature||next.feeds.VNINDEX!==input?.feeds.VNINDEX;
  input=next;
  if(reset){++epoch;signature=key;records.clear();errors.clear();details.clear();detail=null;}
  for(const [s,r] of records)if(!valid(s,r.feed))records.delete(s);
  for(const [s,r] of errors)if(!valid(s,r.feed))errors.delete(s);
  if(detail&&(!valid(detail.row.symbol,detail.feed)||detail.row.symbol!==selected))detail=null;
  pump();emit();
 }
 function receive(reply:AnalysisReply){
  if(stopped||!inFlight||reply.job!==inFlight.request.job)return;
  if(input&&sessionKey(now())!==sessionKey(clock))update(input);
  const task=inFlight;inFlight=null;
  if(reply.epoch===epoch&&reply.epoch===task.request.epoch){
   for(const [s,wire] of Object.entries(reply.results)){
    const feed=task.feeds[s];if(!feed||!valid(s,feed))continue;
    const analysis={...wire,feed,analysisSettingsKey:analysisKey(task.request.settings)};
    if(task.request.detail){
     details.delete(s);details.set(s,analysis);
     if(details.size>DETAIL_LIMIT)details.delete(details.keys().next().value!);
     if(s===selected)detail=analysis;
    }
    else records.set(s,{feed,analysis});
    errors.delete(s);
   }
   for(const [s,message] of Object.entries(reply.errors))if(task.feeds[s]&&valid(s,task.feeds[s])){errors.set(s,{feed:task.feeds[s],message});if(task.request.detail)failure='Không dựng được chi tiết '+s+': '+message;}
   for(const s of Object.keys(task.feeds))if(valid(s,task.feeds[s])&&!reply.results[s]&&!reply.errors[s])failure='Worker không trả kết quả cho '+s+'.';
  }
  pump();emit();
 }
 return {update,receive,pause(){paused=true;emit();},resume(){paused=false;pump();emit();},requestDetail(s:string|null){selected=s;if(detail?.row.symbol!==s)detail=null;pump();emit();},fail(message:string){failure=message;inFlight=null;emit();},dispose(){stopped=true;input=undefined;inFlight=null;records.clear();errors.clear();details.clear();detail=null;}};
}
