import type {ParticipantHistoryRow} from '../institutional/participant-history';
import type {Feed} from '../model';
import {matchedRows,matchedMetric} from '../workspace/matched-activity';
import {classifyFlow,type flowStates} from './intelligence';

export const flowConfig={version:'REAL-1',ratio:.08,positive:[.5,.8],ratioWeight:.6,warning:.30,
 states:{CONFIRMED:1,EARLY:.8,WATCH:.4,FRAGILE:.2,DIVERGING:.1,SUPPLY:0,UNKNOWN:null}};
type Period=5|10|20;
type Values=Map<string,number|null>;
type Rows=readonly ParticipantHistoryRow[];

function actor(rows:Rows,values:Values,n:Period,side:'f'|'p'){
 const sessions=[...values].sort(([a],[b])=>a.localeCompare(b)).slice(-n);
 if(sessions.length!==n)return null;
 let total=0,net=0,positiveDays=0,streak=0;
 for(const [date,value] of sessions){
  const day=rows.filter(r=>r.date===date);
  const amount=day[0]?.[side];
  // Ngày thiếu và ngày có báo cáo bằng 0 có ý nghĩa khác nhau.
  if(day.length!==1||amount==null||!Number.isFinite(amount)||value==null||!(value>0))return null;
  net+=amount;total+=value;
  streak=amount>0?streak+1:0;
  if(amount>0)positiveDays++;
 }
 return {net,netRatio:net/total,positiveDays,streak};
}
export const foreignFlow=(rows:Rows,v:Values,n:Period)=>actor(rows,v,n,'f');
export const proprietaryFlow=(rows:Rows,v:Values,n:Period)=>actor(rows,v,n,'p');
export function realFlowScore(x:ReturnType<typeof actor>){
 if(!x)return null;
 const clamp=(v:number)=>Math.max(0,Math.min(1,v));
 const {ratio,positive:[lo,hi],ratioWeight:w}=flowConfig;
 return w*clamp(x.netRatio/ratio)+(1-w)*clamp((x.positiveDays/10-lo)/(hi-lo));
}

// Read-only provenance: no proxy or missing actor is substituted for a report.
export function actorFacts(rows:Rows,calendar:readonly string[],clock:number,n:Period,side:'f'|'p'){
 const days=calendar.slice(-n);
 let net=0,covered=0,timestamped=0;
 const sources=new Set<string>();
 for(const date of days){
  const matches=rows.filter(r=>r.date===date);
  const r=matches[0],amount=r?.[side],source=side==='f'?r?.fSource:r?.pSource;
  if(matches.length!==1||amount==null||!Number.isFinite(amount)||
    [source?.publishedAt,source?.fetchedAt].some(t=>t!=null&&(!Number.isFinite(t)||t>clock)))continue;
  net+=amount;covered++;
  if(source?.source)sources.add(source.source);
  if(source?.publishedAt!=null||source?.fetchedAt!=null)timestamped++;
 }
 const complete=days.length===n&&covered===n&&new Set(days).size===n;
 return {net:complete?net:null,covered,expected:n,sources:[...sources].sort(),timestamped,
  availableForResearch:complete&&timestamped===n,reason:!complete?'Thiếu/trùng ngày hoặc dữ liệu đến sau cutoff':timestamped<n?'Thiếu thời điểm biết dữ liệu; không dùng cho nghiên cứu PIT nghiêm ngặt':null};
}
export function readFlow(feed:Feed,rows:Rows,calendar:string[],clock:number,state:keyof typeof flowStates){
 const days=calendar.slice(-20);
 const matches=matchedRows(feed.activity&&feed.activity.fetchedAt<=clock?feed.activity:undefined,days);
 const values=new Map(days.map(d=>[d,matchedMetric(matches.get(d),'matchedValue')]));
 const known=rows.map(r=>{
  const available=(s:typeof r.fSource)=>[s?.publishedAt,s?.fetchedAt].every(t=>t==null||t<=clock);
  return {...r,f:available(r.fSource)?r.f:null,p:available(r.pSource)?r.p:null};
 });
 const windows=([5,10,20] as const).map(n=>({n,foreign:foreignFlow(known,values,n),prop:proprietaryFlow(known,values,n)}));
 const prior=foreignFlow(known,new Map([...values].slice(0,-10)),10);
 const f=windows[1].foreign,p=windows[1].prop;
 const scores=[realFlowScore(f),realFlowScore(p)].filter(x=>x!=null);
 const mapped=flowConfig.states[state];
 const raw=scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:null;
 const score=raw==null?null:mapped==null?raw:(raw+mapped)/2;
 let matched=0,pt=0;
 for(const d of days){
  const v=values.get(d),put=matches.get(d)?.putThroughValue;
  if(v==null||put==null||!Number.isFinite(put)||put<0){pt=NaN;break;}
  matched+=v;pt+=put;
 }
 const share=days.length===20&&matched+pt>0?pt/(matched+pt):null;
 return {windows,score,state,share,warning:share!=null&&share>flowConfig.warning,
  actorFacts:([5,10,20] as const).map(n=>({n,foreign:actorFacts(rows,days,clock,n,'f'),proprietary:actorFacts(rows,days,clock,n,'p')})),
  proxy:{state},activity:{basis:'MATCHED' as const,coverage:days.filter(d=>values.get(d)!=null).length,expected:20,putThroughShare:share},
  legacyComposite:score,
  turning:!!(prior&&f&&prior.net<=0&&f.net>0)};
}
export type FlowRead=ReturnType<typeof readFlow>;
