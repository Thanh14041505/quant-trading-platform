import {readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {holdFrameAnalysis,holdTechnicalSignals,HOLD_FAMILIES} from '../src/hold/technical.mjs';
import {simulate,backtestDefaults} from '../src/backtest.ts';
import {defaults} from '../src/model.ts';
import {attachIndexBenchmark} from '../src/hold/hold-utils.mjs';
const input=process.argv.find(x=>x.startsWith('--input='))?.slice(8)||join(tmpdir(),'hold-prices-audit.json');
const output=process.argv.find(x=>x.startsWith('--out='))?.slice(6)||join(tmpdir(),'hold-wm-audit.json');
const source=JSON.parse(await readFile(input,'utf8')),symbol=process.argv.find(x=>x.startsWith('--symbol='))?.slice(9)||'FPT',feed=source.feeds?.[symbol],benchmark=source.feeds?.VNINDEX;
if(!feed?.requestComplete||!benchmark?.requestComplete)throw Error('Cần audit OHLCV đã tải hoàn tất cho mã và VNINDEX. Chạy npm run audit:prices -- --bars=3000 trước.');
const report={runAt:new Date().toISOString(),sourceCapturedAt:source.capturedAt,symbol,source:feed.source,stockBars:feed.candles.length,benchmarkBars:benchmark.candles.length,technical:holdFrameAnalysis(feed.candles),runs:[],fundamentalBacktest:false};
for(const frame of ['W','M'])for(const family of HOLD_FAMILIES){
 const {signals,frameBars}=holdTechnicalSignals(feed.candles,{frame,family}),config={...backtestDefaults(defaults),frame,family,holdMonths:6,maxHold:3000,stopPct:12,takeProfitPct:0,trailingPct:18};
 const ready=[...signals.values()].filter(s=>s.ready).length;
 if(!ready){report.runs.push({frame,family,available:false,reason:'Thiếu warm-up'});continue;}
 const result=attachIndexBenchmark(simulate(feed.candles,signals,config,frameBars),benchmark.candles);
 const summary={frame,family,available:true,ready,signals:result.signalCount,trades:result.metrics.trades,returnPct:result.metrics.netReturnPct,indexReturnPct:result.indexReturnPct,indexComplete:result.indexComplete};report.runs.push(summary);console.log(JSON.stringify(summary));
}
await writeFile(output,JSON.stringify(report,null,2));console.log('Audit:',output,'— kết quả kiểm tra implementation trên một mã, chưa chứng minh chiến thuật hiệu quả.');
