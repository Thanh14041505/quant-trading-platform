import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,analyze,type Feed} from '../src/model';
import {detectRegime} from '../src/quant/regime';
import {demoSeries} from '../src/quant/demo-data';
import {vnDateFromUnix} from '../src/quant/dates';
import {observe,outcomes,scenarios,reversalIds} from '../src/edge/opportunities.mjs';
import {opportunityStudy} from '../src/edge/opportunity-study.mjs';
import {preview} from '../src/edge/radar.mjs';
import {methods} from '../src/edge/radar-rules.mjs';
import {focusRead} from '../src/focus';
import {studyPolicy} from '../src/decision/policy-study';
import {screenFromHash} from '../src/workspace/ui-state';

const clock=Date.parse('2026-12-11T16:00:00+07:00');
const index=demoSeries('VNINDEX',340,clock).map((b,i)=>{
 const price=2000-i*2;
 return {...b,open:price+1,close:price,high:price+2,low:price-0.1,volume:1e6};
});
const days=index.map(b=>vnDateFromUnix(b.time));
const quotes=['ACB','VCB','MBB','STB'].map(symbol=>({symbol,sessions:demoSeries(symbol,340,clock),industry:'Ngân hàng'}));
const feed=(s:string):Feed=>({sessionDate:days.at(-1)!,candles:s==='VNINDEX'?index:quotes.find(q=>q.symbol===s)!.sessions,
 source:'VNDirect',fetchedAt:clock,cached:true,priceBasis:s==='VNINDEX'?'INDEX_RAW':'ADJUSTED_OHLC',unit:s==='VNINDEX'?'INDEX_POINTS':'VND',frequency:'D1'});
const feeds={VNINDEX:feed('VNINDEX'),ACB:feed('ACB')};
const input={index,quotes,scope:['ACB'],settings:defaults,from:days[300],to:days[339],feeds,membership:{ACB:{name:'Ngân hàng',id:'BANK'}}};

test('tín hiệu gốc khớp Radar ở từng ngày chốt, giữ tín hiệu Bear mạnh khi đổi ngưỡng lọc',()=>{
 assert.equal(detectRegime(index).regime,'STRONG_BEAR');
 const a=observe(input);
 assert.equal(a.rows.length,40);
 assert.equal(a.failures.length,0);
 const strict=observe({...input,settings:{...defaults,minPrice:1e12,alphaExposure:true}});
 assert.deepEqual(a.rows.map(r=>[r.day,r.symbol,r.ids,r.result]),strict.rows.map(r=>[r.day,r.symbol,r.ids,r.result]));
 assert.ok(a.rows.some(r=>r.ids.length));
 for(const r of a.rows.filter((r,i)=>i%6===0||r.ids.length)){
  const n=days.indexOf(r.day)+1;
  const quick=preview({settings:defaults,index:index.slice(0,n),quotes:quotes.map(q=>({...q,sessions:q.sessions.slice(0,n)}))});
  assert.deepEqual(r.ids,quick.stocks[0].latest.ids);
  assert.deepEqual(r.warnings,quick.stocks[0].latest.warnings);
 }
 assert.equal([...reversalIds].filter(id=>methods.some(m=>m.id===id)).length,16);
});

test('phát lại tính bốn nhánh độc lập, không cấp vé vì thiếu dữ liệu hoặc chỉ nhờ đổi nhãn',()=>{
 const scope=['ACB','GEL'];
 const s=studyPolicy({feeds,clock,scope,settings:defaults,comparison:'OPPORTUNITIES',participants:[],membership:{},mode:'live'});
 assert.deepEqual(s.variants.map(v=>v.name),scenarios);
 assert.ok(s.variants.every(v=>!v.rows[1].issued&&v.rows[1].status==='UNKNOWN'));
 assert.ok(s.comparisons.every(c=>c.comparedTo==='CURRENT'));
 const gates=s.variants.map(v=>v.rows[0].gates);
 for(const [i,rows] of gates.entries()){
  assert.equal(rows.some(g=>g.rule==='MARKET_FREEZE'),i===0||i===2);
  if(i>1)assert.ok(!rows.some(g=>g.rule==='FOCUS_REQUIREMENTS'&&/điểm [0-9]+\/100/.test(g.reason)));
 }
 const a=analyze('ACB',feeds.ACB,feeds.VNINDEX,defaults,false,false,clock);
 const bypass=focusRead(a,feeds.VNINDEX,defaults,days[339],'UNKNOWN',clock,{ignoreMarketGates:true,ignoreFocusScore:true});
 assert.equal(bypass.buy,'NO_NEW');
 assert.ok(bypass.gateDetails.some(g=>g.id==='data'));
 const normal=studyPolicy({feeds,clock,scope,settings:defaults,participants:[],membership:{},mode:'live'});
 assert.equal(normal.variants.length,6);
 assert.deepEqual(s.variants[0].rows.map(r=>r.status),normal.variants[0].rows.map(r=>r.status));
});

test('bốn danh mục cùng vốn và lịch, không trộn phiên cuối với ca chưa đủ 250 nến',()=>{
 const limited={...input,quotes:[{...quotes[0],sessions:quotes[0].sessions.slice(-64)}],feeds:{...feeds,ACB:{...feeds.ACB,candles:feeds.ACB.candles.slice(-64)}},from:days[334]};
 const short=opportunityStudy(limited);
 assert.equal(short.rows[0].missing,'Thiếu 61 nến liên tục');
 assert.equal(short.rows.at(-1).missing,undefined);
 assert.equal(short.portfolios.length,0);
 const study=opportunityStudy({...input,from:days[338]});
 assert.equal(study.portfolios.length,4);
 assert.equal(study.manifest.range.capital,defaults.capital);
 assert.deepEqual(study.manifest.calendar,days.slice(-2));
 assert.ok(study.portfolios.every((v:{metrics:unknown})=>v.metrics!=null));
 assert.deepEqual(Object.keys(study.rows[0].policies),scenarios);
 assert.deepEqual(study.rows.map((r:{ids:string[]})=>r.ids),observe({...input,from:days[338]}).rows.map(r=>r.ids));
 const last=opportunityStudy({...input,from:days[339]});
 assert.ok(last.portfolios.every((v:{metrics:unknown})=>!v.metrics));
 assert.equal(opportunityStudy({...input,demo:true}).portfolios,undefined);
 assert.throws(()=>opportunityStudy({...input,feeds:{...feeds,ACB:{...feeds.ACB,source:'DEMO'}}}),/giá thật/);
});
test('báo nhiều quy tắc chỉ tính một lượt, lệnh chưa khớp và chưa xong không tính vào ròng',()=>{
 const a=outcomes(['done','pending','miss','done'].map((state,i)=>({day:'2026-12-01',symbol:String(i),ids:['MEAN','RSI2'],result:{state,net:i===0?4:-2}})));
 assert.equal(a.avg,1);assert.equal(a.closed,2);assert.equal(a.losses,1);assert.equal(a.wins,1);assert.equal(a.days,1);assert.equal(a.pending,1);assert.equal(a.miss,1);
 assert.equal(outcomes([]).avg,null);
 assert.equal(screenFromHash('#opportunities?symbol=ACB','scanner'),'overview');
});

test('lượt SL sớm chưa đủ cửa sổ thoát không kéo lệch ròng của các ngày mới nhất',()=>{
 const result=outcomes([{day:days[338],symbol:'ACB',ids:['MEAN'],mature:false,result:{state:'done',net:-7}}]);
 assert.equal(result.closed,0);assert.equal(result.avg,null);assert.equal(result.pending,1);
});
