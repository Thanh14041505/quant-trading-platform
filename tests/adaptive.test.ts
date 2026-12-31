import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {priceStyle} from '../src/edge/price-style.mjs';
import {timing,qualityFacts} from '../src/edge/quality-timing.mjs';
import {assigned,stockMethods,compareDays,deterioration,evaluateFold} from '../src/edge/adaptive.mjs';
import {familyById,familyEvents,exitChoice,familyResearch,exitWarning} from '../src/edge/family-exits.mjs';
import {priorSnapshot} from '../src/edge/radar.mjs';
import {support} from '../src/edge/priorities.mjs';

test('đặc tính chỉ dùng 60 bước giá đã biết và ưu tiên biến động cao',()=>{
 const f={close:Array.from({length:61},(_,i)=>100+i),adx14:Array(61).fill(26),atr14:Array(61).fill(2)};
 assert.equal(priceStyle(f,59),null);
 const before=priceStyle(f,60);
 assert.equal(before?.kind,'trend');
 f.close.push(90);
 assert.deepEqual(priceStyle(f,60),before);
 f.atr14[60]=7;
 assert.equal(priceStyle(f,60)?.kind,'fast');
 f.atr14[60]=1;f.adx14[60]=15;f.close[60]=100;
 assert.equal(priceStyle(f,60)?.kind,'range');
});

const event=(start:number,fold=0,five=3)=>({
 start,fold,state:'BULL',ids:['MA_FAST','MA_FAST'],style:'trend',price:20000,avgValue20:1e11,warning:false,
 base:1,excess:.4,heavy:.5,half:1,halfExcess:.4,halfHeavy:.5,
 pair:{five,fiveHeavy:five-.5,fiveExcess:five-.6,ten:0,twenty:-1,ma:0,tenExcess:-1,twentyExcess:-2,maExcess:-1,tenHeavy:-1,twentyHeavy:-2,maHeavy:-1}
});
test('gộp tín hiệu trùng họ và dành trọn cửa sổ 20 phiên cho cả sáu cách bán',()=>{
 const events=[event(1),event(22),event(23)];
 assert.equal([...familyEvents([{events}]).values()][0].length,2);
 const past=Array.from({length:30},(_,i)=>event(i*22));
 assert.equal(exitChoice(past.slice(1)).key,'base');
 assert.equal(exitChoice(past).key,'five');
 assert.equal(exitChoice(past.map(t=>({...t,pair:{...t.pair,fiveHeavy:-.1}}))).key,'base');
 assert.equal(exitChoice(past.map((t,i)=>event(t.start,0,i?1:100))).key,'base');
 const run=(x:number)=>familyResearch([{events:[...past,event(660,1,x)]}])['BULL|'+familyById.MA_FAST];
 assert.equal(run(-10).folds[0].key,'five');
 assert.equal(run(50).folds[0].key,'five');
 assert.equal(run(-10).net,-10);
 assert.ok(exitWarning(run(-10)));
 assert.equal(run(-10).byStyle[0].net,1);
});

const stats={n:10,net:2,blocks:5,folds:2,positive:2,excess:1,heavy:1,trimmed:1};
const stock={symbol:'ACB',industry:'NH',picks:{},cells:{'BULL|MA_FAST':stats},latest:{ids:['MEAN'],warnings:[]},price:20000,avgValue20:1e11};
const prior={stocks:[stock],sectors:{'NH|BULL|MA_FAST':{net:1,count:4}},failed:[]};
test('hạ hạng nếu suy giảm, không dùng mã đang xét làm đối chứng ngành',()=>{
 const history=[4,3,2,4,3,-3,-1,-2,1,1].map(net=>({net}));
 assert.equal(deterioration(history.slice(1)),null);
 const drift=deterioration(history);
 assert.equal(drift?.weak,true);
 const rows=stockMethods(prior,stock,'BULL');
 assert.equal(assigned(rows)?.role,4);
 assert.equal(rows[0].peer,2/3);
 assert.equal(assigned(stockMethods({...prior,sectors:{}},stock,'BULL')),null);
 const worse={...stock,cells:{'BULL|MA_FAST':{...stats,drift}}};
 const weak=stockMethods(prior,worse,'BULL');
 assert.equal(support(weak[0]),0);
 assert.equal(assigned(weak),null);
});

test('ảnh tại mốc không nhận lệnh chưa đóng hoặc kết quả của đoạn mới',()=>{
 const sample={start:75,end:86,net:1,excess:1,r:1,half:1,heavy:1,block:3,fold:0,breach:0,day:'2025-01-20'};
 const snapshot=(extra:typeof sample[])=>priorSnapshot([{...stock,tape:new Map([['BULL|MA_FAST',[sample,...extra]]])}],100,1);
 assert.deepEqual(snapshot([{...sample,end:100,net:99},{...sample,fold:1,net:80}]),snapshot([]));
});

test('chốt lựa chọn trước khi biết có mua được, không thay bằng tín hiệu khác cùng mã',()=>{
 const index=[{time:1700000000},{time:1700086400}];
 const events=[event(0,1),{...event(1,1),ids:['MEAN']}];
 const run=(first:object)=>evaluateFold(prior,[{...stock,events:[first,events[1]]}],defaults,1,index);
 const days=run(events[0]);
 assert.equal(days[0].all.signals,1);
 assert.equal(days[0].methods[0].id,'MA_FAST');
 assert.equal(days[1].adaptive.signals,0);
 const missing=run({...events[0],base:null,miss:true});
 assert.equal(missing[0].codes[0].symbol,'ACB');
 assert.equal(compareDays(missing,'top').miss,1);
 assert.equal(compareDays(missing,'top').net,null);
});

test('so trên cùng ngày, mỗi ngày một phiếu, bỏ ngày tốt nhất và đếm riêng lượt trượt',()=>{
 const group=(n:number,net:number)=>({signals:n,n,net,excess:net-1,heavy:net-1,miss:0});
 const days=[{top:group(1,5),all:group(3,2),liquid:group(3,2)},
  {top:group(5,-1),all:group(6,0),liquid:group(5,-1)},
  {top:group(0,0),all:group(20,100),liquid:group(20,100)}];
 const r=compareDays(days,'top');
 assert.equal(r.days,2);assert.equal(r.n,6);assert.equal(r.net,2);
 assert.equal(r.without,-1);assert.equal(r.all.delta,1);assert.equal(r.liquid.delta,1.5);
});

test('tích sản cần đúng hồ sơ, biên giá, MA100 và tín hiệu sạch',()=>{
 const fact={screen:{ready:true,ma100:19000,position:42}};
 assert.equal(timing(stock,null,defaults).rank,0);
 assert.equal(timing(stock,{screen:{ready:false,reasons:['Giá cũ']}},defaults).rank,1);
 assert.equal(timing(stock,fact,defaults).rank,3);
 assert.equal(timing({...stock,avgValue20:12},fact,defaults).rank,2);
 assert.equal(timing(stock,{screen:{...fact.screen,position:51}},defaults).rank,2);
 assert.equal(timing({...stock,latest:{...stock.latest,warnings:['Gãy nền']}},fact,defaults).rank,2);
 assert.equal(timing({...stock,latest:{ids:[],warnings:[]}},fact,defaults).rank,2);
 assert.deepEqual(qualityFacts([{...stock,sessions:[]}],{},{},'2026-12-30'),{});
});

test('bỏ nến mới và hệ số sau ngày chốt, chỉ ghép giá đúng ngày báo',()=>{
 const day='2026-12-30',future='2026-12-31',industry='Xây dựng công trình';
 const date='2026-09-30',quote={date:day,price:20000},symbol='CTD';
 const fiscalDetails={date,values:{roe:.2,eps:2000}};
 const bar={time:Date.parse(day+'T08:00Z')/1000,close:20000,high:21000,low:19000};
 const feeds={CTD:{sessionDate:future,candles:[bar,{...bar,time:bar.time+86400,close:40000}],
  activity:{source:'VNDirect stock_prices',rows:[{date:day,rawCloseVnd:20000},{date:future,rawCloseVnd:40000}]}}};
 const read=(when:string,bars=[bar])=>qualityFacts([{...stock,symbol,industry,sessions:bars}],
  {CTD:{symbol,quote,fiscalDetails,ratios:{pe:{date:when,value:10},eps:{date,value:2000}}}},feeds,day).CTD;
 assert.equal(read(future).screen,undefined);
 assert.equal(read(day,feeds.CTD.candles).screen,undefined);
 assert.equal(read(day).price,20000);
 assert.equal(read(day).screen.aligned,true);
 assert.equal(read(day).screen.ready,false);
});
