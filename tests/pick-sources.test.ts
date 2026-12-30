import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPicks,parsePicks,scorePick,scoreSources,type SourceRow} from '../src/journal/picks';
import {vnDateFromUnix} from '../src/quant/dates';
import type {Feed} from '../src/model';

const candles=(open:number,close:number)=>Array.from({length:30},(_,i)=>({time:(20_000+i)*86_400,open,high:close,low:open,close,volume:1000}));
const day=(i:number)=>vnDateFromUnix((20_000+i)*86_400);
const at=(i:number,hour='18:00')=>Date.parse(day(i)+'T'+hour+':00+07:00');
const feed=(bars:ReturnType<typeof candles>,last=29)=>({candles:bars,fetchedAt:at(last),sessionDate:day(last),source:'VCI'}) as Feed;
const costs={buyFee:0,sellFee:0,sellTax:0,slippage:0};
const row:SourceRow={source:'PREVIEW',symbol:'FPT',session:day(5),costs,gate:'BULL'};
const feeds=()=>({VNINDEX:feed(candles(100,101)),FPT:feed(candles(100,110))});

test('mua mở phiên sau, chấm giá đóng phiên thứ h, so VNINDEX cùng khoảng',()=>{
  const result=scorePick(row,feeds(),3);
  assert.equal(result.state,'DONE');
  assert.ok(result.state==='DONE'&&Math.abs(result.net-10)<1e-9&&Math.abs(result.excess-9)<1e-9);
  assert.equal(scorePick({...row,session:day(28)},feeds(),3).state,'PENDING');
});

test('không khớp phiên mua tách riêng; phiên bán không khớp thì bán phiên kế tiếp',()=>{
  const data=feeds();
  data.FPT.candles[6].volume=0;
  assert.equal(scorePick(row,data,3).state,'NO_FILL');
  data.FPT.candles[6].volume=1000;
  data.FPT.candles[8].volume=0;
  data.FPT.candles[9]={...data.FPT.candles[9],close:120};
  const late=scorePick(row,data,3);
  assert.ok(late.state==='DONE'&&Math.abs(late.net-20)<1e-9);
});

test('một mã chỉ tính một lần mỗi nguồn mỗi phiên, có dòng toàn kỳ và theo thị trường',()=>{
  const rows=scoreSources([row,row,{...row,source:'LONG'}],feeds(),3);
  assert.deepEqual(rows.map(r=>[r.source,r.gate,r.total]),[['PREVIEW',null,1],['PREVIEW','BULL',1],['LONG',null,1],['LONG','BULL',1]]);
});

test('chỉ ghi phiên đã chốt trong đúng ngày, không ghi demo hay ghi bù',()=>{
  const data={VNINDEX:feed(candles(100,101)),FPT:feed(candles(100,110))};
  const input={source:'PREVIEW' as const,symbols:['FPT','FPT','HPG'],session:day(29),now:at(29,'19:00'),feeds:data,demo:false,
    market:{gate:'BULL',stance:'x',series:null},costs};
  const picks=buildPicks(input);
  assert.deepEqual(picks.map(p=>p.symbol),['FPT']);
  assert.equal(buildPicks({...input,demo:true}).length,0);
  assert.equal(buildPicks({...input,now:at(29,'14:59')}).length,0);
  assert.equal(buildPicks({...input,now:at(30)}).length,0);
  assert.deepEqual(parsePicks(JSON.stringify(picks)),picks);
  assert.throws(()=>parsePicks('[{"source":"X"}]'));
});

test('đối chứng giữ nhóm, bỏ trần, hoãn sàn và so chỉ số đến đúng phiên thoát',()=>{
 const data=feeds(),r:SourceRow={...row,source:'COHORT',bucket:'NEAR',board:'HOSE'};
 const bar=(v:number)=>({...data.FPT.candles[6],open:v,high:v,low:v,close:v});
 for(const b of data.FPT.candles)Object.assign(b,{open:20000,high:20000,low:20000,close:20000});
 data.FPT.candles[6]=bar(21400);
 assert.equal(scorePick(r,data,3).state,'NO_FILL');
 data.FPT.candles[6]=bar(20000);data.FPT.candles[8]={...bar(18600),time:data.FPT.candles[8].time};
 data.VNINDEX.candles[9].close=120;
 assert.deepEqual(scoreSources([r,r],data,3).filter(x=>!x.gate).map(x=>[x.source,x.total,Math.round(x.excess!)]),[['COHORT',1,-20],['NEAR',1,-20]]);
 assert.equal(scorePick(r,data,2).state,'MISSING');
});
