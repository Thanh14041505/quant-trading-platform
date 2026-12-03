import test from 'node:test';
import assert from 'node:assert/strict';
import {observe,changes,outcomeRows,type Day,type DecisionRow} from '../src/recommend/session';
import {sectorSpread} from '../src/recommend/sector-spread';
import type {Feed} from '../src/model';
const row:DecisionRow={symbol:'AAA',sector:'Test',eligible:true,price:100,buy:'Chờ',held:'Giữ',entry:'Chờ test',tech:true,combined:false,fund:'',valuation:null,base:'Chưa có vùng gom',holdZone:[95,97],gom:null,ticket:null,stop:null,target:null,rr:null};
const base:Day={day:'2026-11-02',rules:'test',rows:[row],observed:Date.parse('2026-11-02T17:00:00+07:00'),costs:[.001,.002]};
test('rescan keeps first signal levels and time, captures later financial evidence separately',()=>{
 const first=observe(undefined,base),next=observe(first,{...base,observed:base.observed+5000,rows:[{...row,combined:true,price:96,fund:'verified'}]});
 assert.equal(Object.keys(next.signals).length,2);assert.equal(next.signals['AAA/Hold PTKT'].row.price,100);assert.equal(next.signals['AAA/Hold kết hợp'].at,base.observed+5000);
 assert.equal(changes(next.rows,first.rows,new Set()).length,2);assert.equal(changes(next.rows,next.rows,new Set()).length,0);
 assert.equal(changes([{...row,symbol:'BBB'}],first.rows,new Set())[0].reason,'Mới có dữ liệu');
});
const time=Date.parse('2026-11-02')/1000;
const candles=Array.from({length:30},(_,i)=>({time:time+i*86400,open:100,close:100,low:98,high:102,volume:100}));
const feed:Feed={source:'test',fetchedAt:(time+31*86400)*1000,sessionDate:'2026-12-01',cached:false,candles};
const feeds={AAA:feed,VNINDEX:feed};
test('forward observations skip uncertain exits, late captures, unavailable symbols and repriced histories',()=>{
 const record=observe(undefined,{...base,rows:[{...row,ticket:[99,101],stop:95,target:105,gom:[97,99]}]});
 const forward=(f=feeds)=>outcomeRows([record],f,'T+',5)[0];
 assert.equal(forward().status,'Đủ kỳ');assert.ok(forward().ret!<0);
 const changed=structuredClone(feeds);changed.AAA.candles[4].high=110;changed.AAA.candles[4].low=90;
 assert.equal(forward(changed).status,'Cùng nến TP/SL');
 changed.AAA.candles[1].low=90;assert.match(forward(changed).status,/Chạm sớm/);
 changed.AAA.candles[0].close=70;assert.match(forward(changed).status,/đổi cơ sở/);
 assert.equal(outcomeRows([record],feeds,'Gom',5)[0].status,'Chạm và giữ nền');
 const late=observe(undefined,{...base,observed:base.observed+86400000});assert.equal(outcomeRows([late],feeds,'Hold PTKT',5)[0].status,'Quan sát muộn');
});
test('sector comparison uses the same observed names at both dates and exact turnover',()=>{
 const mk=(value:number)=>({...feed,activity:{source:'test',fetchedAt:feed.fetchedAt,rows:candles.map((b,i)=>({date:new Date(b.time*1000).toISOString().slice(0,10),matchedValue:i===29?value:10,matchedVolume:1,putThroughValue:null,putThroughVolume:null}))}});
 const g=sectorSpread({VNINDEX:feed,AAA:mk(30),BBB:mk(10),CCC:feed},{AAA:{name:'A'},BBB:{name:'B'},CCC:{name:'A'}},['AAA','BBB','CCC']);
 assert.equal(g.A.n,1);assert.equal(g.A.share,75);assert.equal(g.A.delta,25);assert.equal(g.A.concentration,100);
 assert.deepEqual(g.A.leaders,[{symbol:'AAA',share:100}]);
});
