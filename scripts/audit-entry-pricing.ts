// Run with: node --import tsx scripts/audit-entry-pricing.ts 252 CLASSIC BALANCED STRICT
import {readFileSync} from 'node:fs';
import {analyze,defaults,type Feed} from '../src/model';
import {ticketEntry} from '../src/execution';
import {estimate,boardFor,type PlanMode} from '../src/entry-pricing';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {prepareSignals,recommendationTicket} from '../src/recommend/engine';
import {settleTicket,type ForwardSignal} from '../src/signal-events/forward';

const {feeds}:{feeds:Record<string,Feed>}=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf-8'));
const count=Number(process.argv[2]??252), modes=process.argv.slice(3);
if(!Number.isInteger(count)||count<1||count>252)throw Error('Choose 1–252 sessions');
const sample=feeds.VNINDEX.candles.slice(-count);
const mean=(x:number[])=>x.length?+(x.reduce((a,b)=>a+b,0)/x.length).toFixed(3):null;
for(const mode of modes.length?modes:['CLASSIC','BALANCED']){
  if(!['CLASSIC','BALANCED','STRICT'].includes(mode))throw Error('Invalid mode');
  const s={...defaults,planMode:mode as PlanMode,bars:800 as const};
  const stats={mode,rows:0,zones:0,ready:0,probe:0,projected:0,stopOver10:0,missed:0,revisited:0,closed:0,tp:0,sl:0,time:0,unresolved:0};
  const comparisons={RETEST:[] as number[],SPLIT:[] as number[],STRESS:[] as number[]};
  const rr:number[]=[],net:number[]=[],realized:number[]=[],mae:number[]=[],mfe:number[]=[];
  for (const b of sample) {
    const sessionDate=day(b.time),clock=Date.parse(sessionDate+'T16:30:00+07:00');
    const sub:Record<string,Feed>={};
    for(const [k,f] of Object.entries(feeds)) {
      const candles=f.candles.filter(x=>x.time<=b.time).slice(-800);
      if(candles.at(-1)?.time!==b.time)continue;
      sub[k]={...f,candles,fetchedAt:clock,sessionDate};
    }
    const aa=Object.keys(sub).filter(k=>k!=='VNINDEX').map(k=>analyze(k,sub[k],sub.VNINDEX,s,false,false,clock));
    const sig=prepareSignals(aa,sub,s,'live',clock);
    for(const a of aa){
      stats.rows++;
      const symbol=a.row.symbol,ex=sig.tplusExecution.get(symbol)!;
      const t=recommendationTicket(a,ex),z=ticketEntry(t);
      if(z)stats.zones++;
      if(!['READY','PROBE'].includes(ex.status))continue;
      if(!t||!z)throw Error(symbol+' '+sessionDate+' actionable without a zone');
      if(ex.status==='READY')stats.ready++;else stats.probe++;
      if(!t.tp1Zone)stats.projected++;
      const exchange=boardFor(s,symbol),atCap=estimate(z.high,t.sl,t.tp1,s,exchange)!;
      rr.push(atCap.netRR);
      if(atCap.netLossPct>10)stats.stopOver10++;
      // Only inspect the future after freezing the signal. Require aligned sessions.
      const cal=feeds.VNINDEX.candles.filter(x=>x.time>b.time).slice(0,10);
      const future=feeds[symbol].candles.filter(x=>x.time>b.time).slice(0,10);
      if(future.length!==10||future.some((x,i)=>x.time!==cal[i]?.time)){stats.unresolved++;continue;}
      const trade:ForwardSignal={id:symbol+'/'+sessionDate,symbol,session:sessionDate,observedAt:clock,knownAt:clock,
        source:ex.source??'SCANNER',status:ex.status==='PROBE'?'PROBE':'READY',score:a.score,regime:a.row.regime,
        playbook:a.primaryId??'STRUCTURE',vsa:a.vsa,provider:sub[symbol].source,...z,close:a.row.price,stop:t.sl,target:t.tp1,minSellSessions:3,costs:s,exchange,
        limits:t.pricing?.rules,atr:t.minMove,shares:t.shares,
        target2:t.tp2Zone&&!t.tp2Projected&&!t.tp2Conditional?t.tp2Zone.low:undefined};
      if(t.pricing)for(const scenario of ['RETEST','SPLIT','STRESS'] as const){
        const r=settleTicket(trade,future,10,scenario);
        if(r.state==='CLOSED')comparisons[scenario].push(r.netPct);
      }
      const f=settleTicket(trade,future,10);
      if(f.state==='NO_FILL'){
        stats.missed++;
        // A range overlap is diagnostic only, never a simulated fill or profit.
        if(f.revisited)stats.revisited++;
        continue;
      }
      if(f.state!=='CLOSED'){stats.unresolved++;continue;}
      stats.closed++;
      if(f.barrier==='SL')stats.sl++;else if(f.barrier==='TP1')stats.tp++;else stats.time++;
      net.push(f.netPct);
      realized.push(f.netPct/estimate(future[0].open,t.sl,t.tp1,s,exchange)!.netLossPct);
      const held=future.slice(0,f.held);
      mae.push(100*(Math.min(f.entry,f.exit,...held.map(x=>x.low))/f.entry-1));
      mfe.push(100*(Math.max(f.entry,f.exit,...held.map(x=>x.high))/f.entry-1));
    }
  }
  console.log(JSON.stringify({...stats,meanCapRR:mean(rr),meanNetPct:mean(net),meanR:mean(realized),
    meanMaePct:mean(mae),meanMfePct:mean(mfe),
    alternatives:mode==='CLASSIC'?undefined:Object.fromEntries(Object.entries(comparisons)
      .map(([name,x])=>[name,{closed:x.length,meanNetPct:mean(x)}]))}));
}
