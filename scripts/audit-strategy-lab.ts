import {STRATEGY_VERSION} from '../src/strategy-lab/rules';
import fs from 'node:fs';import {performance} from 'node:perf_hooks';
import {runStrategySymbol,strategyDefaults,compactResult} from '../src/strategy-lab/backtest';
import {defaults} from '../src/model';import {SMART_PRESETS} from '../src/smart-filters';
const fixture=JSON.parse(fs.readFileSync('tests/fixtures/review-prices-2026-10-23.json','utf8')),started=new Date().toISOString(),all=[];let errors=[];
for(const [symbol,feed] of Object.entries(fixture.feeds) as [string,any][]){if(symbol==='VNINDEX')continue;const begin=performance.now();try{const r=runStrategySymbol(symbol,feed,fixture.feeds.VNINDEX,defaults,{...strategyDefaults(defaults),ids:SMART_PRESETS.map(p=>p.id)}).map(compactResult);all.push(...r);console.log(symbol,r.length,'combinations',((performance.now()-begin)/1000).toFixed(2)+'s');}catch(e){errors.push({symbol,error:String(e)});}}
const report={version:STRATEGY_VERSION,started,finished:new Date().toISOString(),mode:'Actual provider fixture captured2026-10-23, retrospective; no network calls, not prospective holdout',symbols:[...new Set(all.map(r=>r.symbol))],combinations:all.length,errors,notes:'No thresholds optimized after this experiment. Current cohort selection bias. Sparse tests do not establish edge.',results:all};fs.writeFileSync('docs/strategy-lab/real-fixture-audit.json',JSON.stringify(report,null,2));
console.log('TOTAL',all.length,'enoughSample',all.filter(r=>r.sampleEnough).length,'testTrades',all.reduce((s,r)=>s+r.test.metrics.trades,0));
