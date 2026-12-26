import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,type Feed} from '../src/model';
import {allocateDecisionRun,type AccountSnapshot} from '../src/portfolio/allocation';
import {earliestSellSession,sellableShares,settledOn} from '../src/portfolio/settlement';
import {makeLongTicket} from '../src/execution';
import {scanSnapshot} from '../src/decision/snapshot';
import {buildDecisionRun,type DecisionRun} from '../src/decision/record';
import {fillPrice,firstTouch,lockedSide} from '../src/quant/fills';

const calendar=['2026-12-04','2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11'];
const asOf=calendar.at(-1)!,clock=Date.parse(asOf+'T17:00:00+07:00');
const settings={...defaults,planMode:'CLASSIC' as const,slippage:0,capital:1e9};
const candles=calendar.map(d=>({time:Date.parse(d+'T00:00:00Z')/1000,open:10000,close:10000,low:9900,high:10100,volume:100000}));
const base:Feed={candles,source:'VNDirect',fetchedAt:clock,sessionDate:asOf,cached:false,priceBasis:'RAW_OHLC',unit:'VND'};
const feeds:Record<string,Feed>={VNINDEX:{...base,priceBasis:'INDEX_RAW',unit:'INDEX_POINTS'},AAA:base,BBB:{...base}};
const scope=['AAA','BBB'];
const ticket=makeLongTicket({low:10000,high:10000,sl:9500,targets:[12000],targetSource:'test boundary',entrySource:'test boundary'},10000,settings)!;
function fixture(f:Record<string,Feed>=feeds):DecisionRun{
 const run=buildDecisionRun(scanSnapshot(f,scope,settings,'live',clock),[],new Map(),settings,new Map());
 return {...run,records:run.records.map(r=>({...r,finalStatus:'READY',group:'READY',price:10000,finalTicket:ticket}))};
}
const account=():AccountSnapshot=>({asOf,settledCash:78e6,pendingCash:[],reservations:[{id:'reserved',symbol:'OLD',sector:'bank',notional:2e6,cash:2e6,risk:50000}],
 lots:[{id:'held',symbol:'OLD',sector:'bank',shares:2200,entry:10000,mark:10000,stop:9500,originalStop:9500,boughtOn:calendar[0],confirmedSellable:2200}],
 grossPct:25,sectorPct:100,symbolPct:100,totalRiskPct:100,symbolRiskPct:100,boards:{AAA:'HOSE',BBB:'HOSE',OLD:'HOSE'},sectors:{AAA:'tech',BBB:'tech',OLD:'bank'}});

test('gross room 1M, round 100 shares, reserve fees, deterministic order and no double exposure',()=>{
 const run=fixture(),a=account(),before=JSON.stringify([run,a]);
 const result=allocateDecisionRun(run,a,feeds,settings);
 assert.equal(result.nav,100e6);assert.equal(result.rows[0].allocatedShares,100);assert.equal(result.rows[1].allocatedShares,0);
 assert.equal(result.gross,25e6);assert.equal(result.availableCash,76e6-100*10000*(1+settings.buyFee/100));
 assert.equal(result.holds[0].sellable,2200);
 assert.equal(JSON.stringify([run,a]),before);
 const scaled={...run,records:run.records.map(r=>({...r,finalTicket:{...ticket,shares:100}}))};
 const wide={...a,grossPct:100};
 assert.equal(allocateDecisionRun(scaled,wide,feeds,settings).rows[0].allocatedShares,100);
});

test('pending cash cannot fund buys; missing exchange, adjusted-only and changed revision fail closed',()=>{
 const a=account();
 a.settledCash=2e6;a.pendingCash=[{id:'future',amount:76e6,availableOn:null}];
 assert.equal(allocateDecisionRun(fixture(),a,feeds,settings).rows.every(r=>r.allocatedShares===0),true);
 const missing=account();delete missing.boards.AAA;
 assert.match(allocateDecisionRun(fixture(),missing,feeds,settings).rows[0].reason,/sàn/);
 const adjusted={...feeds,AAA:{...base,priceBasis:'ADJUSTED_OHLC' as const}};
 assert.match(allocateDecisionRun(fixture(adjusted),account(),adjusted,settings).rows[0].reason,/giá giao dịch gốc/);
 assert.throws(()=>allocateDecisionRun(fixture(),account(),adjusted,settings),/revision mới/);
 assert.throws(()=>allocateDecisionRun(fixture(),account(),feeds,{...settings,slippage:1}),/revision mới/);
});

test('confirmed lot visibility uses actual trading calendar T+3 and broker availability, never assumes pending cash',()=>{
 const l=account().lots[0];const fresh={...l,boughtOn:calendar[2],confirmedSellable:150};
 assert.equal(earliestSellSession(fresh.boughtOn,calendar),calendar[5]);
 assert.equal(sellableShares(fresh,calendar,calendar[4]),0);
 assert.equal(sellableShares(fresh,calendar,calendar[5]),100);
 assert.equal(sellableShares({...fresh,confirmedSellable:0},calendar,calendar[5]),0);
 assert.equal(sellableShares({...fresh,boughtOn:'2026-12-03'},calendar,calendar[5]),0);
 assert.deepEqual(settledOn([{id:'a',amount:1,availableOn:null},{id:'b',amount:2,availableOn:calendar[5]}],calendar[4],calendar),[]);
});

test('execution primitives remain conservative at tick boundaries, same candle SL/TP and locked side',()=>{
 assert.equal(fillPrice(9999,'BUY',0,'HOSE'),10000);assert.equal(fillPrice(10001,'BUY',0,'HOSE'),10050);
 assert.equal(fillPrice(49999,'BUY',0,'HOSE'),50000);assert.equal(fillPrice(50001,'BUY',0,'HOSE'),50100);
 assert.equal(fillPrice(10001,'BUY',0,'HNX'),10100);assert.equal(fillPrice(10001,'SELL',0,'UPCOM'),10000);
 const bar={...candles[0],open:9200,low:9000,high:12500,close:11000};
 assert.deepEqual(firstTouch(bar,9500,12000),{barrier:'SL',price:9200});
 assert.equal(lockedSide({...bar,volume:0},10000,'HOSE','SELL'),true);
});

import {modelLimits,drawdownAlert} from '../src/portfolio/desktop-risk';
test('Trần tiền độc lập số dư, ngưỡng 7% chỉ cảnh báo',()=>{
 const a={...account(),...modelLimits,settledCash:500e6};
 const x=allocateDecisionRun(fixture(),a,feeds,settings);
 assert.equal(x.ceiling,200e6);assert.equal(x.drawdown,null);
 assert.equal(drawdownAlert(186e6,200e6)?.alert,true);
 assert.equal(drawdownAlert(187e6,200e6)?.alert,false);
 assert.throws(()=>allocateDecisionRun(fixture(),{...a,maxInvestedVnd:-1},feeds,settings));
});
test('Kịch bản tính cả giữ chỗ, chặn mã thứ 4 cùng ngành mà không sửa gốc',()=>{
 const a=account();a.grossPct=100;
 for(let i=0;i<3;i++)a.sectors['R'+i]='tech';
 for(let i=0;i<3;i++)a.reservations.push({id:'R'+i,symbol:'R'+i,sector:'tech',cash:1e6,notional:1e6,risk:10});
 assert.ok(allocateDecisionRun(fixture(),a,feeds,settings).rows[0].allocatedShares>0);
 assert.match(allocateDecisionRun(fixture(),a,feeds,settings,true).rows[0].reason,/3 mã/);
});
