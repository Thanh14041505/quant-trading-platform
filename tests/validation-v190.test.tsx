import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaults,type Feed} from '../src/model';
import {tradingCosts} from '../src/trading-costs';
import {vnDateFromUnix as day} from '../src/quant/dates';
import {partition,spearman,stats,type Observation} from '../src/validation/statistics';
import {defaultOptions,eventsAt,historicalFeed,runStudy,type StudyInput} from '../src/validation/study';
import {StudyResults} from '../src/validation/StudyPanel';

function fixture():StudyInput{
 const prices=JSON.parse(readFileSync(new URL('./fixtures/review-prices-2026-10-23.json',import.meta.url),'utf8')).feeds;
 const feeds:Record<string,Feed>={};
 for(const s of ['VNINDEX','KDH','MWG'])feeds[s]={...prices[s],candles:prices[s].candles.slice(-500)};
 return {feeds,settings:defaults,sectors:{KDH:'A',MWG:'A'},
  options:{...defaultOptions,sessions:100,stride:20,lookback:400,allowUnverified:true}};
}
test('split on market sessions and account for every event at each horizon',()=>{
 assert.deepEqual([59,60,79,80].map(i=>partition(i,100)),['development','validation','validation','test']);
 const input=fixture(),r=runStudy(input);
 assert.equal(r.scans.length,5);
 assert.ok(r.observed.length>0&&r.excluded.some(e=>e.reason==='BOUNDARY'));
 assert.equal(r.observed.length+r.excluded.length,r.signals.reduce((sum,s)=>sum+s.events.length*5,0));
 const {buyFactor,sellFactor}=tradingCosts(input.settings);
 for(const o of r.observed){
  assert.equal(partition(o.index+o.horizon,100),o.segment);
  const candles=input.feeds[o.symbol].candles,i=candles.findIndex(b=>day(b.time)===o.day);
  assert.equal(day(candles[i+1].time),o.entryDay);
  assert.equal(day(candles[i+o.horizon].time),o.exitDay);
  assert.ok(Math.abs(o.net-100*(candles[i+o.horizon].close*sellFactor/(candles[i+1].open*buyFactor)-1))<1e-8);
  assert.equal(o.peers,null); // one other member cannot stand in for a sector
  assert.ok(o.stress<o.net&&o.mfe>=o.net&&o.mae<=o.net);
 }
 const ui=renderToStaticMarkup(<StudyResults report={r}/>);
 assert.match(ui,/Mẫu nhỏ/);
 assert.match(ui,/Chỉ dùng để khảo sát/);
 assert.doesNotMatch(ui,/Infinity|NaN/);
});
test('signals at a cutoff are unaffected by later prices, volumes or activity',()=>{
 const input=fixture(),calendar=input.feeds.VNINDEX.candles.slice(0,401).map(b=>day(b.time));
 const date=calendar.at(-1)!,before=eventsAt(input,calendar,date);
 assert.ok(before.events.some(e=>e.factors?.length));
 for(const f of Object.values(input.feeds)){
  for(const b of f.candles.slice(401)){b.close*=5;b.high*=5;b.volume*=25;}
  Object.assign(f,{activity:{future:true}});
 }
 const h=historicalFeed(input.feeds.MWG,date,400)!;
 assert.equal(h.candles.length,400);
 assert.equal(day(h.candles.at(-1)!.time),date);
 assert.equal('activity' in h,false);
 assert.deepEqual(eventsAt(input,calendar,date),before);
});
test('strict mode rejects unverified history and opt-in never accepts demo or duplicate dates',()=>{
 const input=fixture();
 input.options.allowUnverified=false;
 assert.throws(()=>runStudy(input),/chưa xác minh/);
 input.options.allowUnverified=true;
 const stock=input.feeds.KDH;
 stock.candles[10]=stock.candles[9];
 assert.throws(()=>runStudy(input),/trùng phiên/);
 Object.assign(stock,{source:'DEMO'});
 assert.throws(()=>runStudy(input),/không nhận demo/);
});
test('midranks work for ties and incomplete groups have no ranking, Top 1 or basket',()=>{
 assert.equal(spearman([1,1,3],[4,4,1]),-1);
 assert.equal(spearman([1,1,1],[4,2,1]),null);
 assert.equal(spearman([1,2],[3,4]),null);
 const rows:Observation[]=[-2,0,5].map((net,i)=>({net,score:[1,3,3][i],equal:3-i,
  symbol:'S'+i,day:'2026-01-01',index:0,regime:'BULL',group:'BASE',segment:'test',horizon:5,
  entryDay:'2026-01-02',exitDay:'2026-01-08',benchmark:1,peers:0,mfe:5,mae:-2,stress:net-1}));
 const a=stats(rows,[]);
 assert.equal(a.pairs,1);assert.equal(a.top,2.5);assert.equal(a.uniform,-2);
 assert.equal(a.median,0);assert.equal(a.equalIC,-1);
 const b=stats(rows,[{...rows[0],symbol:'S3',reason:'MISSING'}]);
 assert.equal(b.n,3);assert.equal(b.pairs,0);assert.equal(b.top,null);assert.equal(b.periods,0);
 assert.equal(stats([],[]).win,null);assert.equal(stats([],[]).wilson,null);
 const dd=stats([0,2,5].map(index=>({...rows[0],index,day:'2026-01-0'+(index+1),net:index===2?-99:-10})),[]);
 assert.equal(dd.periods,2);assert.ok(Math.abs(dd.drawdown!+19)<1e-8);
});

test('replay chỉ tính ma trận Trend khi điều tiết tỷ trọng cần nó',()=>{
 const input=fixture(),calendar=input.feeds.VNINDEX.candles.slice(0,401).map(b=>day(b.time));
 for(const alphaExposure of [false,true]){
  input.settings={...defaults,alphaTrend:!alphaExposure,alphaExposure};
  const flags:boolean[]=[];
  eventsAt(input,calendar,calendar.at(-1)!,a=>flags.push(!!a.trendMatrix));
  assert.deepEqual(flags,[alphaExposure,alphaExposure]);
 }
});
