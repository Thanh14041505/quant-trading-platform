import {hierarchicalWalk,type EvidenceOutcome} from './strategy-evidence';
import type {Feed} from '../model';
import {scoreForward,type ForwardSignal} from '../signal-events/forward';
import {quantile,unitRisk} from '../signal-events/path';
import {estimate} from '../entry-pricing';

export const walkConfig={version:'WF-1',horizon:10,min:30,reserve:.2,year:252,penalty:.5,floors:[0,1.8,2,2.5]};
type Strategy={rr:number;managed:boolean};
type Sample={i:number;symbol:string;kind:string;rr:number;net:number;r:number;managed?:{net:number;r:number};mae:number|null};
const base={rr:0,managed:false};
const grid=walkConfig.floors.flatMap(rr=>[false,true].map(managed=>({rr,managed})));
const average=(x:number[])=>x.reduce((s,v)=>s+v,0)/x.length;

export function portfolioStats(samples:Sample[],strategy:Strategy,first:number,end:number){
 const {horizon,year}=walkConfig;
 const daily=Array<number>(end-first).fill(0),count=daily.slice();
 const returns:number[]=[],rs:number[]=[];
 for(const x of samples){
  const k=x.i+horizon-first;
  count[k]++;
  if(x.rr<strategy.rr)continue;
  const read=strategy.managed?x.managed:x;
  if(!read)continue;
  daily[k]+=read.net;
  returns.push(read.net);rs.push(read.r);
 }
 // Mỗi ngày dành 1/10 vốn cho một lứa, chia đều trên tập đối chứng trước lọc.
 // Ghi nhận lời lỗ khi hết kỳ. Đây là NAV nghiên cứu, không đánh dấu lại theo giá mỗi ngày.
 let equity=1,peak=1,dd=0;
 const changes=daily.map((sum,i)=>{
  const delta=count[i]?sum/(count[i]*horizon*100):0;
  equity*=1+delta;peak=Math.max(peak,equity);dd=Math.min(dd,equity/peak-1);
  return delta;
 });
 const mean=average(changes),sd=Math.sqrt(average(changes.map(x=>(x-mean)**2)));
 const pnl=(xs:number[])=>xs.reduce((a,b)=>a+b,0);
 const loss=-pnl(returns.filter(x=>x<0));
 return {n:returns.length,net:100*(equity-1),drawdown:100*dd,sharpe:sd?Math.sqrt(year)*mean/sd:null,
  profitFactor:loss?pnl(returns.filter(x=>x>0))/loss:null,expectancy:rs.length?average(rs):null};
}

export function rollingStudy(samples:Sample[],days:string[],train=120,test=40){
 const {horizon,min,penalty}=walkConfig;
 const end=Math.floor(days.length*(1-walkConfig.reserve));
 if(![train,test].every(n=>Number.isInteger(n)&&n>=20)||train+test>end)
  throw Error('Cần đủ một kỳ huấn luyện và kiểm tra trước 20% cuối. Mỗi kỳ ít nhất 20 phiên.');
 const folds=[],oos:Sample[]=[];
 const window=(a:number,b:number)=>samples.filter(x=>x.i>=a&&x.i+horizon<b);
 const merit=(x:ReturnType<typeof portfolioStats>)=>x.net+penalty*x.drawdown;
 for(let i=train;i+test<=end;i+=test){
  const training=window(i-train,i);
  let locked=base,fit=portfolioStats(training,base,i-train,i);
  for(const rule of grid){
   const score=portfolioStats(training,rule,i-train,i);
   if(score.n>=min&&merit(score)>merit(fit)){locked=rule;fit=score;}
  }
  const future=window(i,i+test);
  oos.push(...future);
  folds.push({start:days[i-train],trainEnd:days[i-1],from:days[i],to:days[i+test-1],locked,fit,
   baseline:portfolioStats(future,base,i,i+test),candidate:portfolioStats(future,locked,i,i+test)});
 }
 const last=train+folds.length*test;
 // Chỉ đề xuất từ các đoạn đã đi qua. Không mở tập dự phòng để tự xác nhận.
 const suggestions=[...new Set(oos.map(x=>x.kind))].map(kind=>{
  const group=oos.filter(x=>x.kind===kind),mae=group.flatMap(x=>x.mae==null?[]:[x.mae]);
  const baseline=portfolioStats(group,base,train,last);
  const best=grid.map(rule=>({rule,stats:portfolioStats(group,rule,train,last)}))
   .filter(x=>x.stats.n>=min&&merit(x.stats)>merit(baseline)&&(x.stats.expectancy??0)>0)
   .sort((a,b)=>merit(b.stats)-merit(a.stats))[0];
  return {kind,baseline,proposal:best??null,mae75:mae.length>=min?quantile(mae,.75):null};
 });
 return {config:walkConfig,folds,suggestions,reservedFrom:days[end],total:oos.length};
}

export function walkForward(records:ForwardSignal[],feeds:Record<string,Feed>,days:string[],train?:number,test?:number,sectors:Record<string,string>={}){
 const at=new Map(days.map((day,i)=>[day,i])),h=walkConfig.horizon;
 const rows:Sample[]=[];
 const evidence:EvidenceOutcome[]=[];
 const end=Math.floor(days.length*(1-walkConfig.reserve));
 let excluded=0;
 for(const t of records){
  const i=at.get(t.session);
  if(i==null||i+h>=Math.floor(days.length*(1-walkConfig.reserve)))continue;
  const outcome=(managed:boolean)=>{
   const x=scoreForward(t,feeds,h,h,managed?'MANAGED':'OPEN');
   if(x.state!=='CLOSED'||!x.knownOn||x.knownOn>days[i+h])return;
   return {r:x.netPct/unitRisk(t,x.entry).pct,net:x.netPct,mae:t.atr&&x.mae!=null?-x.mae*x.entry/(100*t.atr):null};
  };
  // Allow an outstanding sell to extend until before the untouched reserve.
  // The fold builder then purges labels whose actual knownOn crosses a boundary.
  const extended=scoreForward(t,feeds,h,end-i-1,'OPEN');
  if(extended.state==='CLOSED'&&extended.knownOn&&at.has(extended.knownOn)){
   const risk=unitRisk(t,extended.entry).pct;
   if(risk>0&&Number.isFinite(extended.netPct/risk))evidence.push({id:t.id,symbol:t.symbol,
    setup:t.playbook,sector:sectors[t.symbol]??null,signalOn:t.session,knownOn:extended.knownOn,netR:extended.netPct/risk});
  }
  const normal=outcome(false),managed=outcome(true);
  const rr=estimate(t.close,t.stop,t.target,t.costs,t.exchange??'HOSE')?.netRR;
  if(!normal||!managed||rr==null||!t.limits){excluded++;continue;}
  rows.push({i,kind:t.limits.kind,symbol:t.symbol,rr,...normal,managed});
 }
 return {...rollingStudy(rows,days,train,test),excluded,hierarchical:hierarchicalWalk(evidence,days,train??120,test??40),evidenceN:evidence.length};
}
