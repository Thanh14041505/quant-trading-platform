// Hồi cứu riêng. Không ghi sổ, không thay sell:false của policy-series.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {analyze,defaults,type Feed} from '../src/model';
import {prepareSignals} from '../src/recommend/engine';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {freezeDecision,scannerDefaults,runAccounts,type ScanDecision} from '../src/portfolio/scanner';
import {portfolioDefaults,simulatePortfolio,type PortfolioSignal} from '../src/portfolio/engine';

const data=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8')).feeds as Record<string,Feed>;
const scope='MML NAB ORS VSC BSR PAN TTA DPR BAF POW ACB CEO'.split(' ');
const dates=data.VNINDEX.candles.map(c=>day(c.time)).filter(d=>d>='2026-09-28'&&d<='2026-10-23');
assert.equal(new Set(dates).size,20);
const variants=[0,1,2,3].map(i=>({id:'A'+i,settings:{...defaults,bars:800 as const,
 alphaDivUnified:!!(i&1),alphaExitMa9:!!(i&2)},decisions:[] as ScanDecision[]}));
const trace=[];
let feeds:Record<string,Feed>={};
for(const date of dates){
 const clock=Date.parse(date+'T17:00:00+07:00');
 feeds={};
 for(const symbol of [...scope,'VNINDEX']){
  const f=data[symbol],candles=f.candles.filter(b=>day(b.time)<=date).slice(-800);
  assert.equal(day(candles.at(-1)!.time),date);
  feeds[symbol]={...f,candles,sessionDate:date,fetchedAt:clock,activity:undefined};
 }
 // Hai cờ chỉ được đọc từ Focus và lúc đóng băng ý định, nên dùng chung giá và phân tích gốc.
 const analyses=scope.map(s=>analyze(s,feeds[s],feeds.VNINDEX,variants[0].settings,false,false,clock));
 for(const v of variants){
  const signals=prepareSignals(analyses,feeds,v.settings,'live',clock);
  for(const a of analyses){
   const x=signals.tplusExecution.get(a.row.symbol);
   const d=freezeDecision(a,x,scannerDefaults,v.settings);
   v.decisions.push(d);
   trace.push({variant:v.id,...d,gates:a.scanGates,maLoss:a.technical?.bands.D.maLoss,
    bearVeto:a.bearVeto,consensus:a.row.consensus.signal});
  }
 }
}
const matrix=[0,0,0,0];
variants[0].decisions.forEach((d,i)=>{
 assert.equal(d.sell,variants[1].decisions[i].sell);
 assert.equal(variants[2].decisions[i].sell,variants[3].decisions[i].sell);
 matrix[Number(d.sell)*2+Number(variants[3].decisions[i].sell)]++;
});
assert.deepEqual(matrix,[71,67,39,63]);

// Một tài khoản nghiên cứu riêng cho mỗi mã. Gửi cùng một tín hiệu giả lập
// ở phiên liền trước để thử thoát cả khi kỳ khảo sát không phát vé mua.
const benchmark=feeds.VNINDEX.candles;
const start=day(benchmark[benchmark.findIndex(b=>day(b.time)===dates[0])-1].time);
const results=variants.map(({id,settings,decisions})=>{
 const report=runAccounts(feeds,dates,decisions,settings,scannerDefaults,{});
 const scanner=report.accounts.filter(a=>a.range==='all').map(a=>({scenario:a.scenario,fills:a.fills,
  closed:a.closed,net:a.net,drawdown:a.drawdown,orders:a.orders,trades:a.trades}));
 const probes=scope.map(symbol=>{
  const signals=new Map<string,PortfolioSignal>();
  const signal={ready:true,buy:true,sell:false,reason:'Lô đối chứng',anchor:null,priority:1};
  signals.set(start,signal);
  for(const d of decisions)if(d.symbol===symbol)signals.set(d.day,{...signal,buy:false,sell:d.sell});
  const r=simulatePortfolio([{symbol,sector:'Chưa phân ngành',signals,candles:feeds[symbol].candles}],benchmark,
   settings,{...portfolioDefaults(settings),start,end:dates.at(-1)!,scenario:'BASE'});
  return {symbol,opened:!!(r.open.length||r.trades.length),net:r.netReturnPct,drawdown:r.maxDrawdownPct,
   trades:r.trades,open:r.open,skipped:r.skipped,fees:r.fees};
 });
 return {id,sells:decisions.filter(d=>d.sell).length,focusChanges:decisions.filter((d,i)=>d.focus!==variants[0].decisions[i].focus).length,scanner,probes};
});
console.log(JSON.stringify({dates,matrix,results,...(process.argv.includes('--trace')?{trace}:{})},null,2));
