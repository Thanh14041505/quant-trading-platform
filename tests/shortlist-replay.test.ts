import type {LedgerRun} from '../src/desk/engine';
import test from 'node:test';
import assert from 'node:assert/strict';
import {shortlistReplay} from '../src/overview/shortlist-replay';
import {vnDateFromUnix} from '../src/quant/dates';
import type {Quote} from '../src/overview/market';
import type {DecisionRun} from '../src/decision/record';

const bars=(step:number,volume=10_000_000)=>Array.from({length:210},(_,i)=>{
  const close=10_000+i*step;
  return {time:(i+18_000)*86_400,open:close,high:close,low:close,close,volume};
});
const quote=(symbol:string,step:number,volume?:number):Quote=>({symbol,price:20_000,change:0,volume:0,rvol20:null,
  industry:'Thép',closes:[],avgValue20:0,sessions:bars(step,volume)});
const noFee={buyFee:0,sellFee:0,sellTax:0,slippage:0};

test('chấm 5 phiên theo trạng thái, so rổ cùng sàn thanh khoản và trừ chi phí hai phía',()=>{
  const index=bars(2);
  const a=quote('FPT',25),b=quote('HPG',1),small=quote('AAA',80,1);
  const options={floor:1e9,costs:noFee,history:[],demo:false};
  const gross=shortlistReplay(index,[a,b,small],options);
  const net=shortlistReplay(index,[a,b,small],{...options,costs:{...noFee,buyFee:1}});
  assert.equal(gross.total.periods,1);
  assert.equal(gross.byRegime.find(row=>row.regime==='STRONG_BULL')?.periods,1);
  assert.ok(gross.total.excess!>0);
  assert.ok(net.total.list!<gross.total.list!&&net.total.basket!<gross.total.basket!);
  assert.deepEqual(gross,shortlistReplay(index,[{...a,avgValue20:9e12},b,small],options));
});

test('điểm thưởng Scanner lấy bản lưu đủ mã trước giờ mở cửa, không lấy bản đến muộn',()=>{
  const index=bars(2);
  const quotes=[quote('FPT',25),quote('HPG',12)];
  const day=vnDateFromUnix(index[204].time);
  const next=vnDateFromUnix(index[205].time);
  const run={observedAt:Date.parse(day+'T18:00:00+07:00'),
    snapshot:{asOf:day,cutoffICT:day+'T16:00:00+07:00',mode:'live'},
    records:[{symbol:'FPT',finalStatus:'READY'},{symbol:'HPG',finalStatus:'WAIT'}]} as DecisionRun;
  const options={floor:null,costs:noFee,demo:false};
  assert.equal(shortlistReplay(index,quotes,{...options,history:[run]}).total.scannerPeriods,1);
  const late={...run,observedAt:Date.parse(next+'T10:00:00+07:00')};
  assert.equal(shortlistReplay(index,quotes,{...options,history:[late]}).total.scannerDelta,null);
  assert.equal(shortlistReplay(index,quotes,{...options,history:[{...run,records:run.records.slice(0,1)}]}).total.scannerPeriods,0);
});

test('so top điểm Scanner bằng điểm Sức mạnh đã lưu cùng phiên',()=>{
  const index=bars(2),quotes=[quote('FPT',25),quote('HPG',1)];
  const day=vnDateFromUnix(index[204].time);
  const run={mode:'live',phase:'CLOSED',partial:false,observedAt:Date.parse(day+'T17:00:00+07:00'),
    rows:quotes.map(({symbol},i)=>({symbol,session:day,scoreSession:day,scoreAvailable:true,scoreVersion:'STRENGTH-1',score:70+i}))} as LedgerRun;

  const options={floor:1e9,costs:noFee,history:[],demo:false};
  const result=shortlistReplay(index,quotes,{...options,scanHistory:[run]});
  assert.equal(result.total.rankedPeriods,1);
  assert.ok(result.total.rankDelta!>0);
  assert.equal(shortlistReplay(index,quotes,{...options,scanHistory:[{...run,partial:true}]}).total.rankDelta,null);
});
