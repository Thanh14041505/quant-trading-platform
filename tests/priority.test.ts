import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audit,pairedExits,resilient} from '../src/edge/regime-audit.mjs';
import {watchlist,currentFits,sections,leaders} from '../src/edge/priorities.mjs';
import {basket} from '../src/edge/basket.mjs';
import {defaults} from '../src/model';

test('một đợt hồi đồng loạt không được tính như nhiều cụm độc lập',()=>{
 const sample=(net:number,block:number)=>({net,block,day:String(block),fold:block%3+1,excess:net-1,half:net/2});
 const a=audit([...Array(100).fill(sample(10,1)),sample(-2,2),sample(-2,3),sample(-2,4),sample(-2,5)]);
 assert.equal(a?.days,5);assert.equal(a?.peak,100);
 assert.equal(a?.net,.4);assert.equal(a?.without,-2);assert.equal(a?.pair,null);
 assert.equal(resilient({n:104,net:8,heavy:7,excess:3,blocks:5,audit:a}),false);
 const good=audit(Array.from({length:10},(_,i)=>sample(2,1+i%5)));
 assert.equal(resilient({n:10,net:2,heavy:1,excess:1,blocks:5,audit:good}),true);
});
test('thoát so cặp cùng điểm vào, lệnh vượt ranh giới loại cả cặp',()=>{
 const sim={trade:(i:number,_entry:string,mode:string,h:number)=>({state:'done',net:mode==='MA'?3:h,excess:h-1,end:i+h+1})};
 assert.equal(pairedExits(sim,0,21),null);
 const pair=pairedExits(sim,0,22);
 assert.deepEqual(pair,{five:5,ten:10,twenty:20,ma:3,index:1});
 const a=audit([{net:2,half:3,pair},{net:10,half:20,pair:null}]);
 assert.deepEqual(a?.pair,{...pair,n:1,base:2,half:3});
});
const s={n:6,net:2,excess:1,heavy:1,trimmed:1,blocks:4};
const row=(symbol:string,industry='NH')=>({
 stock:{symbol,industry,price:20000,avgValue20:10e9,latest:{ids:['X'],warnings:[] as string[]},cells:{'BEAR|X':s},picks:{}},
 rows:[{id:'Y',picked:true,s},{id:'X',picked:false,s}]});
test('phải báo đúng quy tắc và áp dụng ngưỡng theo dõi trước xếp hạng',()=>{
 const list=[row('AAA'),row('BBB'),row('CCC'),row('DDD','G'),row('EEE','G'),row('FFF','G')];
 assert.equal(currentFits(list).length,6);
 assert.equal(currentFits(list,true).length,0);
 list.forEach(r=>{r.stock.latest.ids=['Y'];});
 list[4].stock.latest.warnings.push('Mất EMA20');
 list[5].stock.avgValue20=1e9;
 const book={profiles:new Map([['CCC',{decision:{finalTicket:true},short:{tier:'BUY'}}]])};
 const b=watchlist(list,defaults,book);
 assert.deepEqual(b.shortlist.map(t=>t.stock.symbol),['CCC','AAA','DDD']);
 assert.equal(watchlist(list,{...defaults,minValue:12000},book).shortlist.length,0);
});
test('chọn đúng mã, ngành, trạng thái và quy tắc cho từng góc nhìn',()=>{
 const stocks=[row('AAA'),row('BBB'),row('CCC','G')].map(r=>r.stock);
 const report={stocks,current:'BEAR',validation:[{symbol:'AAA'},{symbol:'CCC'}],sectorTest:stocks,failed:[],sectors:{}};
 const parts=sections(report,stocks[0]);
 assert.deepEqual(parts.map(part=>part[1].length),[1,2,1]);
 assert.equal(leaders(report,'NH','BULL','X').length,0);
 assert.equal(leaders(report,'NH','BEAR','Y').length,0);
 assert.equal(leaders(report,'NH','BEAR','X').length,2);
 assert.ok(leaders(report,'NH','BEAR','X').every((r:{active:boolean})=>r.active));
});
test('rổ tùy chọn lọc chéo mã, phương pháp, vai trò và tình trạng đang báo',()=>{
 const people=['AAA','BBB','CCC'].map((symbol,i)=>({symbol,industry:i===2?'G':'NH',rows:[
  {id:'A',role:'Bổ trợ',adjusted:i,n:30,today:i===0},{id:'B',role:'Thiếu mẫu',adjusted:50,n:1,today:true}
 ]}));
 const ids=new Set(['B','A']);
 const b=basket(people,ids,{symbols:'aaa, BBB CCC',industry:'NH'});
 assert.deepEqual(b.stocks.map(r=>r.p.symbol),['BBB','AAA']);
 assert.equal(b.methods[0].id,'A');assert.equal(b.methods[0].list[0].p.symbol,'BBB');
 const active=basket(people,ids,{today:true,qualified:true});
 assert.equal(active.stocks.length,1);assert.equal(active.methods.length,1);
 assert.equal(basket(people,new Set(['A']),{symbols:'AA'}).stocks.length,0);
});
test('mẫu mỏng có hai dấu hiệu hỗ trợ vẫn tách khỏi cặp phù hợp',()=>{
 const p=row('AAA');
 const thin={...p,rows:[{id:'X',s:{...s,n:3,blocks:3,trimmed:-3},picked:false,peer:1}]};
 assert.equal(currentFits([thin],true).length,0);
 assert.equal(watchlist([thin],defaults,null).shortlist[0].level,1);
 thin.rows[0].peer=-1;
 assert.equal(watchlist([thin],defaults,null).shortlist.length,0);
});
