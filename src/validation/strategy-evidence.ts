// Ticket outcomes only, not all triggered signals. Net R in units of original
// stop risk. Current membership is research metadata, not historical universe.
export interface EvidenceOutcome {id:string;symbol:string;setup:string;sector:string|null;signalOn:string;knownOn:string;netR:number}
export interface EvidenceTarget {symbol:string;setup:string;sector:string|null}
const mean=(xs:number[])=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export function effectiveSample(rows:readonly EvidenceOutcome[]){
 // Equal-weight signal dates; count a deterministic subset of non-overlapping
 // date cohorts for shrinkage weight. A full cohort ends at the latest knownOn
 // of that date (including delayed exits). This is a conservative proxy for
 // effective n, not proof of independence or a confidence interval.
 const byDay=new Map<string,{end:string;values:number[]}>();
 for(const r of rows){
  const cohort=byDay.get(r.signalOn)??{end:r.knownOn,values:[]};
  cohort.end=cohort.end>r.knownOn?cohort.end:r.knownOn;cohort.values.push(r.netR);byDay.set(r.signalOn,cohort);
 }
 const dates=[...byDay].sort(([a],[b])=>a.localeCompare(b));
 let nEff=0,end='';
 for(const [date,cohort] of dates)if(date>end){nEff++;end=cohort.end;}
 return {n:rows.length,nEff,mean:mean(dates.map(([,c])=>mean(c.values)!))};
}
const blend=(s:ReturnType<typeof effectiveSample>,prior:number|null,k:number)=>s.mean===null?prior:prior===null?s.mean:
 (s.nEff*s.mean+k*prior)/(s.nEff+k);
export function strategyEvidence(rows:readonly EvidenceOutcome[],target:EvidenceTarget,k:number,before:string){
 if(!Number.isFinite(k)||k<=0)throw Error('k phải dương.');
 const own=rows.filter(r=>r.setup===target.setup&&r.symbol===target.symbol&&r.signalOn<before&&r.knownOn<before);
 const peers=rows.filter(r=>r.setup===target.setup&&r.symbol!==target.symbol&&r.signalOn<before&&r.knownOn<before);
 const same=target.sector?peers.filter(r=>r.sector===target.sector):[];
 // Exclude the target from both priors and sector peers from the market prior.
 const market=effectiveSample(target.sector?peers.filter(r=>r.sector!==target.sector):peers);
 const sector=effectiveSample(same),symbol=effectiveSample(own);
 const prior=blend(sector,market.mean,k);
 // If only the stock exists, there is no hierarchical estimate.
 const estimate=prior===null?null:blend(symbol,prior,k);
 const support=effectiveSample([...own,...peers]);
 return {symbolSample:symbol,sectorSample:sector,marketSample:market,estimate,k,independentClusters:support.nEff,
  descriptive:support.nEff<30||symbol.nEff<5||prior===null};
}
export const evidenceProtocol={version:'SHRINK-PURGED-1',kGrid:[5,10,20,40],fallbackK:20,minInner:30,reserve:.2,gap:10} as const;
export function purgedFolds(rows:readonly EvidenceOutcome[],days:readonly string[],train:number,test:number,gap:number=evidenceProtocol.gap){
 if(new Set(days).size!==days.length||days.some((d,i)=>i>0&&d<=days[i-1]))throw Error('Lịch phiên phải tăng và không trùng.');
 if(![train,test,gap].every(Number.isInteger)||train<20||test<20||gap<0)throw Error('Sai kỳ train/test/gap.');
 const end=Math.floor(days.length*(1-evidenceProtocol.reserve));
 const at=new Map(days.map((d,i)=>[d,i]));
 const seen=new Set<string>();
 for(const r of rows){
  const key=r.symbol+'/'+r.setup+'/'+r.signalOn;
  if(!r.id||seen.has(key)||!at.has(r.signalOn)||!at.has(r.knownOn)||r.knownOn<r.signalOn||!Number.isFinite(r.netR))
   throw Error('Outcome không hợp lệ / trùng setup: '+key);
  seen.add(key);
 }
 const folds=[];
 for(let i=train+gap;i+test<=end;i+=test){
  const trainBefore=days[i-gap],testBefore=days[i+test];
  const training=rows.filter(r=>r.signalOn<trainBefore&&r.knownOn<trainBefore);
  const validation=rows.filter(r=>r.signalOn>=days[i]&&r.signalOn<testBefore&&r.knownOn<testBefore);
  folds.push({trainBefore,from:days[i],to:days[i+test-1],testBefore,training,validation,
   purged:rows.filter(r=>r.signalOn<trainBefore&&r.knownOn>=trainBefore||r.signalOn>=days[i]&&r.signalOn<testBefore&&r.knownOn>=testBefore).length});
 }
 return {folds,reservedFrom:days[end],protocol:evidenceProtocol};
}
// Choose k using only inner training dates with label purge. If too few
// independent clusters, keep the predeclared fallback and expose the reason.
function fitK(training:readonly EvidenceOutcome[]){
 const dates=[...new Set(training.map(r=>r.signalOn))].sort();
 const split=dates[Math.floor(dates.length*.7)];
 const past=training.filter(r=>r.signalOn<split&&r.knownOn<split),validation=training.filter(r=>r.signalOn>=split);
 if(!split||effectiveSample(validation).nEff<evidenceProtocol.minInner||!past.length)
  return {k:evidenceProtocol.fallbackK,tuned:false,innerN:validation.length};
 const fits=evidenceProtocol.kGrid.map(k=>{
  const errors=validation.flatMap(r=>{const x=strategyEvidence(past,r,k,split);return x.estimate===null?[]:[{...r,netR:(x.estimate-r.netR)**2}];});
  return {k,loss:effectiveSample(errors).mean,n:errors.length};
 }).filter(x=>x.loss!==null&&x.n===validation.length).sort((a,b)=>a.loss!-b.loss!||a.k-b.k);
 return fits.length?{k:fits[0].k,tuned:true,innerN:validation.length}:{k:evidenceProtocol.fallbackK,tuned:false,innerN:validation.length};
}
export function hierarchicalWalk(rows:readonly EvidenceOutcome[],days:readonly string[],train:number,test:number,gap:number=evidenceProtocol.gap){
 const split=purgedFolds(rows,days,train,test,gap);
 return {...split,folds:split.folds.map(({training,validation,...fold})=>{
  const fit=fitK(training);
  const targets=new Map(training.map(r=>[r.symbol+'/'+r.setup,{symbol:r.symbol,setup:r.setup,sector:r.sector}]));
  const estimates=[...targets.values()].map(t=>({...t,...strategyEvidence(training,t,fit.k,fold.trainBefore)}));
  const byKey=new Map(estimates.map(e=>[e.symbol+'/'+e.setup,e]));
  const predictions=validation.flatMap(r=>{
   const e=byKey.get(r.symbol+'/'+r.setup)??strategyEvidence(training,r,fit.k,fold.trainBefore);
   return e.estimate==null?[]:[{...r,predicted:e.estimate,descriptive:e.descriptive}];
  });
  return {...fold,fit,trainN:training.length,testN:validation.length,predicted:predictions.length,
   meanSquaredError:effectiveSample(predictions.map(r=>({...r,netR:(r.predicted-r.netR)**2}))).mean,
   estimates,predictions};
 })};
}
