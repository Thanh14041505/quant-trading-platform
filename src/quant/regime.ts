import type { Candle, Regime } from "./types";
import { computeFeatures, lastSnapshot, snapshotAt } from "./indicators";
import { clamp } from "./math";

export function detectRegime(benchmark: Candle[]): {
  regime: Regime;
  score: number;
  reason: string;
  close: number | null;
} {
  if (!benchmark.length) {
    return { regime: "UNKNOWN", score: Number.NaN, reason: "No benchmark data", close: null };
  }
  const f=computeFeatures(benchmark);
  const current=classifyRegime(lastSnapshot(f));
  if (current.regime==='UNKNOWN') return current;
  // Scores are multiples of 10. Only readings exactly at 30/60 can depend on a prior state.
  if (current.score!==30&&current.score!==60) return current;
  for(let i=f.n-2;i>=200;i--){
    const prior=classifyRegime(snapshotAt(f,i));
    if(prior.score===current.score)continue;
    return buffered(current,prior.regime);
  }
  return current;
}

// Stay on the prior side within 5 points of a boundary. Gaps reset the buffer immediately.
function buffered(raw:ReturnType<typeof detectRegime>,prior:Regime) {
  const keep=(raw.score===30&&prior==='STRONG_BEAR')||(raw.score===60&&prior==='SIDEWAYS');
  return keep?{...raw,regime:prior,reason:'Trong vùng đệm 5 điểm. '+raw.reason}:raw;
}

// Điểm khi đảo điều kiện từ âm sang dương bằng hai lần trọng số.
export function regimeFactors(s:ReturnType<typeof lastSnapshot>){
 return [!!s.aboveMa20,!!s.aboveMa50,!!s.aboveMa200,s.ma20Slope!>0,s.ma50Slope!>0,s.cmf20!>0]
  .map((met,i)=>({met,points:[20,20,30,10,10,10][i]}));
}

/** Shared causal classification for current and historical snapshots. */
export function classifyRegime(snap:ReturnType<typeof lastSnapshot>):ReturnType<typeof detectRegime> {
  if (snap.bars<=200 || ![snap.close,snap.ma20,snap.ma50,snap.ma200].every(x=>x!=null&&x>0&&Number.isFinite(x))
      || ![snap.ma20Slope,snap.ma50Slope,snap.cmf20].every(Number.isFinite)) {
    return {regime:'UNKNOWN',score:NaN,reason:'Cần hơn 200 phiên và đủ MA, độ dốc, CMF20.',close:Number.isFinite(snap.close)?snap.close:null};
  }
  const factors=regimeFactors(snap);
  let score=50;
  const reasons:string[]=[];
  for(const [i,{met,points}] of factors.entries()){
    score+=met?points/2:-points/2;
    if(i<3)reasons.push('VNINDEX '+(met?'>':'<')+' MA'+[20,50,200][i]);
    if(i===5&&met)reasons.push('market CMF positive');
  }
  score = clamp(score, 0, 100);
  let regime: Regime = "SIDEWAYS";
  if (score >= 75) regime = "STRONG_BULL";
  else if (score >= 60) regime = "BULL";
  else if (score >= 45) regime = "SIDEWAYS";
  else if (score >= 30) regime = "BEAR";
  else regime = "STRONG_BEAR";
  return { regime, score, reason: reasons.join("; "), close: snap.close };
}


// O(n) equivalent to calling detectRegime on each prefix.
export function regimeHistory(bars:Candle[]):Regime[] {
  const f=computeFeatures(bars);
  let confirmed:Regime='UNKNOWN';
  return bars.map((_,i)=>{
    confirmed=i<200?'UNKNOWN':buffered(classifyRegime(snapshotAt(f,i)),confirmed).regime;
    return confirmed;
  });
}

// Percentile of 20 daily log-return standard deviations over up to 252 trailing windows.
export function volatilityPercentile(c:Candle[]){
  const samples:number[]=[];
  for(let i=Math.max(20,c.length-252);i<c.length;i++){
    const returns:number[]=[];
    for(let j=i-19;j<=i;j++){
      if(!(c[j].close>0&&c[j-1].close>0)) return null;
      const r=Math.log(c[j].close/c[j-1].close);
      if(!Number.isFinite(r)||c[j].time<=c[j-1].time)return null;
      returns.push(r);
    }
    const avg=returns.reduce((a,b)=>a+b,0)/20;
    samples.push(Math.sqrt(returns.reduce((a,b)=>a+(b-avg)**2,0)/19));
  }
  if(samples.length<20)return null;
  const last=samples.at(-1)!;
  return {n:samples.length,pct:100*samples.reduce((sum,r)=>sum+(r<last?1:r===last?.5:0),0)/samples.length};
}
