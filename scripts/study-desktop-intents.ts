// Hồi cứu riêng. Không ghi sổ, không thay sell:false của policy-series.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {analyze,defaults,type Feed} from '../src/model';
import {prepareSignals} from '../src/recommend/engine';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {freezeDecision,scannerDefaults,type ScanDecision} from '../src/portfolio/scanner';


const data=JSON.parse(readFileSync('docs/entry-audit/provider-sample.json','utf8')).feeds as Record<string,Feed>;
const scope='MML NAB ORS VSC BSR PAN TTA DPR BAF POW ACB CEO'.split(' ');
const dates=data.VNINDEX.candles.map(c=>day(c.time)).filter(d=>d>='2026-05-04'&&d<='2026-10-23');
assert.equal(new Set(dates).size,122);
const variants=[0,1,2,3].map(i=>({id:'A'+i,settings:{...defaults,bars:800 as const,
 alphaDivUnified:!!(i&1),alphaExitMa9:!!(i&2)},decisions:[] as ScanDecision[]}));
const trace=[];
let feeds:Record<string,Feed>={};
for(const date of dates){
 const clock=Date.parse(date+'T17:00:00+07:00');
 feeds={};
 for(const symbol of [...scope,'VNINDEX']){
  const f=data[symbol],candles=f.candles.filter(b=>day(b.time)<=date).slice(-800);
  if(day(candles.at(-1)!.time)!==date)continue;
  feeds[symbol]={...f,candles,sessionDate:date,fetchedAt:clock,activity:undefined};
 }
 // Hai cờ chỉ được đọc từ Focus và lúc đóng băng ý định, nên dùng chung giá và phân tích gốc.
 const analyses=scope.filter(s=>feeds[s]).map(s=>analyze(s,feeds[s],feeds.VNINDEX,variants[0].settings,false,false,clock));
 for(const v of variants){
  const signals=prepareSignals(analyses,feeds,v.settings,'live',clock);
  for(const a of analyses){
   const x=signals.tplusExecution.get(a.row.symbol);
   const d=freezeDecision(a,x,scannerDefaults,v.settings);
   v.decisions.push(d);
   trace.push({variant:v.id,...d,gates:a.scanGates,maLoss:a.technical?.bands.D.maLoss,
    bearVeto:a.bearVeto,consensus:a.row.consensus.signal,vsa:a.vsa,structure:x?.structure?.id,blueSky:a.ticket?.blueSky,price:a.row.price});
  }
 }
}
const matrix=[0,0,0,0];
variants[0].decisions.forEach((d,i)=>{
 assert.equal(d.sell,variants[1].decisions[i].sell);
 assert.equal(variants[2].decisions[i].sell,variants[3].decisions[i].sell);
 matrix[Number(d.sell)*2+Number(variants[3].decisions[i].sell)]++;
});

// Không suy diễn quyền bán hay P&L nếu chưa xác minh sàn và cơ sở giá.
const summaries=variants.map(v=>({variant:v.id,count:v.decisions.length,
 sells:v.decisions.filter(d=>d.sell).length,focusChanged:v.decisions.filter((d,i)=>d.focus!==variants[0].decisions[i].focus).length,
 sellOnly:v.decisions.filter(d=>d.sell&&!d.ticket).length}));
console.log(JSON.stringify({dates,matrix,summaries,...(process.argv.includes('--trace')?{trace}:{})},null,2));
