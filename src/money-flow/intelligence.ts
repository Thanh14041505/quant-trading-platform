import {sessionClose} from '../session-clock.mjs';
import type {Feed} from '../model';
import type {FlowPersistence} from './flow-persistence';
import type {MatchedShare} from './matched-share';
import type {ParticipantSubjectWindow} from '../institutional/participant-history';
import {matchedMetric,matchedRows} from '../workspace/matched-activity';

export const flowStates={
 CONFIRMED:'Cầu mới hoặc bền, thị phần tăng',EARLY:'Cầu đi trước giá',DIVERGING:'Giá tăng, cầu yếu',
 FRAGILE:'Phụ thuộc phiên đỉnh',SUPPLY:'Áp lực bán',WATCH:'Cần thêm bằng chứng',UNKNOWN:'Thiếu lịch sử',
};
export interface Evidence {
 symbol:string;flow:FlowPersistence;matched?:MatchedShare;price5:number|null;
 rs5:number|null;sector5:number|null;actors?:ParticipantSubjectWindow;
}
export function classifyFlow({flow,matched,price5,rs5,sector5,actors}:Evidence){
 const five=flow.windows[5],prior=flow.prior5;
 const change=five.score!=null&&prior.score!=null?100*(five.score-prior.score):null;
 const demand=flow.stage==='PERSISTENT'||flow.stage==='NEW';
 const fragile=flow.reason==='DOMINANT_SESSION'||!!matched&&matched.deltaPp>0&&matched.exPeakDeltaPp<=0;
 const share=!!matched&&matched.deltaPp>0&&matched.exPeakDeltaPp>0&&matched.aboveBaseline>=3;
 const state:keyof typeof flowStates=flow.stage==='MISSING'?'UNKNOWN':
  fragile?'FRAGILE':price5!=null&&price5>0&&(five.score??0)<=-.10?'DIVERGING':
  flow.stage==='DISTRIBUTION'?'SUPPLY':
  demand&&price5!=null&&price5<=0?'EARLY':
  demand&&share&&price5!=null&&price5>0&&rs5!=null&&rs5>0&&sector5!=null&&sector5>0?'CONFIRMED':'WATCH';
 const actorConflict=!!actors&&((demand&&actors.group==='BOTH_SELL')||
    (flow.stage==='DISTRIBUTION'&&actors.group==='BOTH_BUY'));
 return {state,change,actorConflict,share};
}

export interface RotationInput {symbol:string;industry?:{id:string;name:string}|null;flow:FlowPersistence}
const sum=(a:number[])=>a.reduce((s,x)=>s+x,0);
/** Same sector members AND same market denominator in the two disjoint windows. */
export function sectorRotation(feeds:Record<string,Feed>,items:RotationInput[],calendar:readonly string[],period:5|10){
 const days=calendar.slice(-2*period);
 const roster=[...new Map(items.map(x=>[x.symbol,x])).values()];
 const empty={covered:0,total:roster.length,groups:[] as RotationRow[]};
 if(days.length!==period*2||days.some((d,i)=>i>0&&d<=days[i-1]))return empty;
 const end=sessionClose(days.at(-1));
 const fixed=roster.flatMap(x=>{
  const f=feeds[x.symbol],a=f?.activity;
  if(!a||/DEMO/i.test(f.source)||!(a.fetchedAt>=end&&f.fetchedAt>=end))return [];
  const map=matchedRows(a,days),values=days.map(d=>matchedMetric(map.get(d),'matchedValue'));
  if(!values.every(v=>v!=null))return [];
  return [{...x,values,prior:sum(values.slice(0,period)),current:sum(values.slice(period))}];
 });
 const result={...empty,covered:fixed.length};
 const daily=days.map((_,i)=>sum(fixed.map(x=>x.values[i])));
 if(fixed.length<3||daily.some(t=>!(t>0)))return result;
 const old=sum(daily.slice(0,period)),now=sum(daily.slice(period));
 const groups=new Map(roster.flatMap(x=>x.industry?[[x.industry.id,x.industry.name] as const]:[]));
 for(const [id,name] of groups){
  const members=fixed.filter(x=>x.industry?.id===id);
  const n=members.length,expected=roster.filter(x=>x.industry?.id===id).length;
  if(!n)continue;
  const prior=sum(members.map(x=>x.prior)),current=sum(members.map(x=>x.current));
  const priorShare=prior/old,share=current/now;
  const line=days.slice(period).map((_,i)=>sum(members.map(x=>x.values[i+period])));
  const peak=line.reduce((k,v,i)=>v/daily[i+period]>line[k]/daily[k+period]?i:k,0);
  const exPeak=100*((current-line[peak])/(now-daily[period+peak])-priorShare);
  const growing=members.filter(x=>x.current/now>x.prior/old+1e-12).length;
  const known=members.filter(x=>x.flow.asOf===days.at(-1)&&x.flow.stage!=='MISSING');
  const demand=known.filter(x=>['PERSISTENT','NEW'].includes(x.flow.stage)).length;
  const hhi=current>0?sum(members.map(x=>(x.current/current)**2)):null;
  const delta=100*(share-priorShare);
  const leaders=members.slice().sort((a,b)=>b.current-a.current||a.symbol.localeCompare(b.symbol));
  const label=n<3||n/expected<.7?'Mẫu mỏng':delta>1e-8?
   exPeak<=0?'Phụ thuộc đỉnh':growing*2>n?'Tăng diện rộng':'Tăng tập trung':delta< -1e-8?'Giảm tỷ trọng':'Đi ngang';
  result.groups.push({id,name,n,expected,current,share:share*100,delta,exPeak,peakDay:days[peak+period],
   growing,demand,known:known.length,hhi,leader:current>0?leaders[0].symbol:null,
   leaderPct:current>0?100*leaders[0].current/current:null,label});
 }
 result.groups.sort((a,b)=>b.delta-a.delta||a.name.localeCompare(b.name));
 return result;
}
interface RotationRow {
 id:string;name:string;n:number;expected:number;current:number;share:number;delta:number;exPeak:number;peakDay:string;
 growing:number;demand:number;known:number;hhi:number|null;leader:string|null;leaderPct:number|null;label:string;
}
