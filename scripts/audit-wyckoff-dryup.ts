import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {defaults} from '../src/model';
import {strategyDefaults,runStrategySymbol} from '../src/strategy-lab/backtest';
import {STRATEGY_VERSION} from '../src/strategy-lab/rules';
import {DRYUP_VERSION,dryupMembership,dryupExecution} from '../src/strategy-lab/wyckoff-dryup';
import {closedDaily} from '../src/money-flow/pack';
import type {Feed} from '../src/model';
const start=performance.now();
const sample=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8'));
const feeds=sample.feeds as Record<string,Feed>,symbols=Object.keys(feeds).filter(s=>s!=='VNINDEX');
const settings={...defaults,minValue:1000,bars:2000 as const};
const options={...strategyDefaults(settings),ids:['WYCKOFF_DRYUP' as const]};
const results:unknown[]=[],errors:Record<string,string>={};
for(const symbol of symbols){
 const before=performance.now();
 try{
  const daily=closedDaily(feeds[symbol].candles,feeds[symbol].fetchedAt);
  const latest={prepare:dryupMembership(daily,daily.length-1),execute:dryupExecution(daily,daily.length-1)};
  const frames=(['D','W'] as const).map(frame=>runStrategySymbol(symbol,feeds[symbol],feeds.VNINDEX,settings,{...options,frame})[0]);
  results.push({symbol,bars:daily.length,source:feeds[symbol].source,session:feeds[symbol].sessionDate,fetchedAt:feeds[symbol].fetchedAt,latest,frames,seconds:(performance.now()-before)/1000});
  console.log(symbol,frames.map(r=>`${r.frame}: setup${r.setupBars}/trigger${r.triggerBars}/testClosed${r.test.metrics.trades}`).join(' · '));
 }catch(e){errors[symbol]=String(e);}
}
const report={version:JSON.parse(fs.readFileSync('package.json','utf8')).version,rule:DRYUP_VERSION,engine:STRATEGY_VERSION,at:new Date().toISOString(),settings,options,symbols,errors,providerErrors:sample.errors,seconds:(performance.now()-start)/1000,results,
 methodology:'Frozen real provider responses already saved through2026-10-26. Selected12 current symbols, not a random or survivorship-free universe. D/W closed availability, next daily open, lot100, liquidity eligibility, fees, slippage, settlement and original SIGNAL stop. No thresholds optimized from this run. Train/test are chronological slices of previously available data, not proven unseen holdout.',
 limitations:['No participant identity from OHLCV.','No full queue/price-limit/corporate-action vintage model.','Preparation bars overlap; counts are not independent campaigns. Each symbol/frame is a separate hypothetical account; do not sum returns.','W uses120 weekly bars for context, same thresholds per selected-frame bar; maxHold remains daily sessions.','Sparse trades cannot establish a positive edge; a zero-match run is retained.']};
fs.mkdirSync('docs/wyckoff-dryup',{recursive:true});
fs.writeFileSync('docs/wyckoff-dryup/actual-audit.json',JSON.stringify(report,null,2));
console.log('Saved actual-audit.json',report.seconds.toFixed(2)+'s',Object.keys(errors).length+' errors');
