import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {defaults} from '../src/model';
import type {Feed} from '../src/model';
import {SMART_PRESETS,BASE_FAMILIES} from '../src/smart-filters';
import {buildSmartSnapshot,createRuleContext,smartExecutionAt} from '../src/strategy-lab/rules';
import {strategyDefaults,runStrategySymbol} from '../src/strategy-lab/backtest';
import {closedDaily} from '../src/money-flow/pack';
const started=performance.now();
const saved=JSON.parse(fs.readFileSync('docs/entry-audit/provider-sample.json','utf8'));
const fresh=JSON.parse(fs.readFileSync('docs/signals/provider-bsr.json','utf8'));
const feeds:Record<string,Feed>={...saved.feeds,...fresh.feeds};
if(!fresh.feeds.BSR||!fresh.feeds.VNINDEX)throw Error('Missing verified BSR/benchmark source response.');
const sample=[];
for(const [symbol,f]of Object.entries(feeds).filter(([s])=>s!=='VNINDEX')){
 const start=performance.now(),snapshot=buildSmartSnapshot(f.candles,feeds.VNINDEX.candles,defaults,undefined,f.fetchedAt,feeds.VNINDEX.fetchedAt);
 sample.push({symbol,source:f.source,rawSession:f.sessionDate,fetchedAt:f.fetchedAt,closedSession:snapshot.reads.D.MA_FAST.knownAt,ms:performance.now()-start,active:SMART_PRESETS.filter(p=>snapshot.reads.D[p.id].trigger).map(p=>({id:p.id,...snapshot.reads.D[p.id].timing}))});
}
const bsr=fresh.feeds.BSR as Feed,bm=fresh.feeds.VNINDEX as Feed,c=closedDaily(bsr.candles,bsr.fetchedAt),ctx=createRuleContext(c,closedDaily(bm.candles,bm.fetchedAt),defaults);
const bsrRuleDates=c.slice(-10).map((b,k)=>({date:new Date(b.time*1000).toISOString().slice(0,10),close:b.close,buy:smartExecutionAt(ctx,c.length-10+k,'MA_SLOW','D').buy}));
const labStart=performance.now(),results=runStrategySymbol('BSR',bsr,bm,defaults,{...strategyDefaults(defaults),ids:SMART_PRESETS.map(p=>p.id)}),labMs=performance.now()-labStart;
const report={at:new Date().toISOString(),app:'1.32.0',data:'Actual provider OHLCV, existing 12-symbol selected snapshot plus newly fetched BSR/VNINDEX; no full-market reload.',settings:defaults,registry:SMART_PRESETS.length,baseFamilies:BASE_FAMILIES,sample,bsrRuleDates,bsrLast:sample.find(x=>x.symbol==='BSR')?.active.find(x=>x.id==='MA_SLOW'),strategies:results.map(r=>({id:r.id,setups:r.setupBars,triggers:r.triggerBars,fullClosed:r.full.metrics.trades,testClosed:r.test.metrics.trades,lastSignals:r.test.signalLog,currentTrigger:r.currentTrigger,openPosition:r.test.openPosition})),labMs,totalMs:performance.now()-started,limits:['Selected symbols, not an unbiased evaluation universe.','No rule or parameter selection performed based on these results.','This audit checks dates, engine coverage and signal/order visibility, not proof of profitable trading.','Snapshot timings are local Node calculations, not browser rendering or a 352-symbol scan.','Old feeds retain their original fetchedAt; no early candle is retroactively promoted to closed.']};
fs.writeFileSync('docs/signals/actual-audit.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({registry:report.registry,symbols:sample.length,bsr:report.bsrLast,dates:bsrRuleDates,lastMA:report.strategies.find(r=>r.id==='MA_SLOW'),snapshotMs:sample.reduce((s,r)=>s+r.ms,0),labMs,totalMs:report.totalMs},null,2));
