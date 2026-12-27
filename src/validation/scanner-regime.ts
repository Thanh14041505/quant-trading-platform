import type {StudyReport} from './study';

type TicketResult=StudyReport['tickets'][number];
const WINDOW=90;
const MIN_SAMPLES=30;
const MIN_DATES=5;
const ALERT_GAP=.5;

export function scannerRegime(rows:readonly TicketResult[],horizon:number,end:string){
 const last=Date.parse(end+'T00:00:00Z');
 if(!Number.isFinite(last))return [];
 const boundary=new Date(last-WINDOW*86_400_000).toISOString().slice(0,10);
 type Sample={dates:Set<string>;n:number;sum:number};
 const groups=new Map<string,{setup:string;market:string;source:string;total:number;filled:number;old:Sample;recent:Sample}>();
 const blank=():Sample=>({dates:new Set(),n:0,sum:0});
 for(const {ticket,result,horizon:h} of rows){
  if(h!==horizon||ticket.session>end)continue;
  const setup=ticket.decision?.setup??ticket.playbook;
  const key=JSON.stringify([setup,ticket.regime,ticket.source]);
  const group=groups.get(key)??{setup,market:ticket.regime,source:ticket.source,total:0,filled:0,old:blank(),recent:blank()};
  groups.set(key,group);
  group.total++;
  if(result.state!=='CLOSED'||!Number.isFinite(result.netPct)||!result.knownOn||result.knownOn>end)continue;
  group.filled++;
  const sample=ticket.session>=boundary?group.recent:result.knownOn<boundary?group.old:null;
  if(sample){sample.n++;sample.sum+=result.netPct;sample.dates.add(ticket.session);}
 }
 const mean=(sample:Sample)=>sample.n?sample.sum/sample.n:null;
 return [...groups.entries()].map(([id,g])=>{
  const recent=mean(g.recent),historical=mean(g.old);
  const gap=recent===null||historical===null?null:recent-historical;
  const enough=[g.old,g.recent].every(s=>s.n>=MIN_SAMPLES&&s.dates.size>=MIN_DATES);
  return {id,setup:g.setup,market:g.market,source:g.source,total:g.total,filled:g.filled,historical,recent,gap,
    recentN:g.recent.n,oldN:g.old.n,enough,warning:enough&&gap!==null&&gap<=-ALERT_GAP};
 }).sort((a,b)=>Number(b.warning)-Number(a.warning)||b.filled-a.filled||a.setup.localeCompare(b.setup));
}
