// Chạy nguyên tệp trong hai worktree. Dữ liệu giá hồi cứu, không phải lệnh khớp.
import {readFileSync} from 'node:fs';
import {analyze,defaults,type Feed} from '../src/model';
import {prepareSignals} from '../src/recommend/engine';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {freezeDecision,scannerDefaults} from '../src/portfolio/scanner';

const data=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8')).feeds as Record<string,Feed>;
const scope='MML NAB ORS VSC BSR PAN TTA DPR BAF POW ACB CEO'.split(' ');
const dates=data.VNINDEX.candles.map(c=>day(c.time)).filter(d=>d>='2026-09-28'&&d<='2026-10-23');
if(new Set(dates).size!==20||dates.length!==20)throw Error('Lịch không đủ hoặc trùng phiên');
const settings={...defaults,bars:800 as const,planMode:'BALANCED' as const};
const rows=[];
for(const date of dates){
 const clock=Date.parse(date+'T17:00:00+07:00');
 const feeds:Record<string,Feed>={};
 for(const symbol of [...scope,'VNINDEX']){
  const f=data[symbol],candles=f.candles.filter(b=>day(b.time)<=date).slice(-800);
  if(!candles.length||day(candles.at(-1)!.time)!==date)throw Error('Thiếu phiên '+date+' '+symbol);
  feeds[symbol]={...f,candles,sessionDate:date,fetchedAt:clock,activity:undefined};
 }
 const analyses=scope.map(s=>analyze(s,feeds[s],feeds.VNINDEX,settings,false,false,clock));
 const signals=prepareSignals(analyses,feeds,settings,'live',clock);
 for(const a of analyses){
  const symbol=a.row.symbol,x=signals.tplusExecution.get(symbol);
  const d=freezeDecision(a,x,scannerDefaults,settings);
  const valid=a.row.status==='OK'&&!a.scanGates?.length&&a.feed.candles.at(-1)!.volume>0&&!a.priceBasis?.provisional;
  rows.push({date,symbol,valid,gates:a.scanGates??[],maLoss:a.technical?.bands.D.maLoss??null,
   bearVeto:'bearVeto' in a?a.bearVeto??null:null,consensus:a.row.consensus.signal,
   scanner:d.status,final:d.focus,sell:d.sell,reason:d.reason});
 }
}
console.log(JSON.stringify(rows,null,2));
