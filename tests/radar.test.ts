import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {demoSeries} from '../src/quant/demo-data';
import {prepare} from '../src/edge/signals.mjs';
import {methods,radarRules,sectorContext} from '../src/edge/radar-rules.mjs';
import {preview,radar,priorPick,summarize} from '../src/edge/radar.mjs';
import {matches,evidence,groupPass} from '../src/edge/radar-view.mjs';

const now=Date.parse('2026-12-11T16:00:00+07:00');
const index=demoSeries('VNINDEX',420,now);
const quotes=['VCB','ACB','MBB','TPB'].map(symbol=>({symbol,industry:'Ngân hàng',sessions:demoSeries(symbol,420,now)}));
const inputs={index,quotes,settings:defaults};
test('88 quy tắc duy nhất, phiên xem nhanh khớp phát lại toàn lịch',async()=>{
 assert.equal(new Set(methods.map(m=>m.id)).size,88);
 const quick=preview(inputs),full=await radar(inputs);
 assert.equal(full.stocks.length,4);
 assert.equal(full.current,quick.current);
 assert.deepEqual(full.stocks.map((s:{latest:unknown})=>s.latest),quick.stocks.map(s=>s.latest));
});
test('thêm nến ngày mai không đổi nến hôm nay hoặc độ rộng ngành',()=>{
 const read=(n:number,i:number)=>{
  const group=quotes.map(q=>({...q,sessions:q.sessions.slice(0,n)})),bench=index.slice(0,n);
  const data=prepare(group[0],bench,defaults);
  return radarRules(data,group[0].industry,sectorContext(group,bench))(i);
 };
 for(const i of [233,305,382]){
  const early=read(i+1,i);
  assert.equal(early.peer?.n,3);
  assert.deepEqual(read(420,i),early);
 }
 const q=quotes[0],data=prepare(q,index,defaults);
 assert.equal(sectorContext(quotes.slice(0,3),index)(q.industry,data,350),null);
});
test('ngành loại mã đang xét, đối chiếu lệnh cùng trạng thái và không nâng hạng mẫu bé',()=>{
 const base={net:2,n:5,folds:2,blocks:5,excess:1,heavy:1,trimmed:1,positive:2};
 const stock={symbol:'ACB',industry:'NH',cells:{'BULL|MA':base},picks:{},latest:{ids:['MA','EMA'],warnings:['Mất EMA20']}};
 const report={stocks:[stock],failed:[],sectors:{'NH|BULL|MA':{count:4,net:5}}};
 const result=evidence(report,stock,'BULL','MA');
 assert.equal(result.peer,6);
 assert.equal(result.pass,false);
 assert.equal(evidence(report,stock,'BEAR','MA').s,undefined);
 const rows=matches(report,'BULL',new Set(['MA','EMA']),'NH','ACB','live');
 assert.equal(rows.length,1);
 assert.equal(rows[0].rows.length,2);
 assert.equal(matches(report,'BULL',new Set(),'','ACB','risk').length,1);
 assert.equal(groupPass({...base,blocks:1,count:5,n:100,up:5}),false);
});
test('chọn trước không dùng đoạn kiểm tra, không kéo lệnh giữa hai trạng thái',()=>{
 const trades=(net:number,fold:number)=>Array.from({length:6},(_,block)=>({fold,block,net,excess:net-.5,heavy:net-.2,breach:0,r:net/4,half:net-.1}));
 const tape=new Map([['BULL|X',[...trades(1,0),...trades(-3,1)]],['BULL|Y',trades(100,1)]]);
 assert.equal(priorPick(tape,'BULL',1),'X');
 assert.equal(priorPick(tape,'BEAR',1),null);
 const report=summarize(['A','B','C','D'].map(symbol=>({symbol,industry:'G',tape})));
 assert.equal(report.pool['BULL|X'].net,-3);
 for(const rows of [report.validation,report.sectorTest]){
  const f=rows.filter(r=>r.fold===1);
  assert.equal(f.length,4);
  assert.ok(f.every(r=>r.id==='X'&&r.s?.net===-3));
 }
});
test('lấy lại RSI50 và phá kênh chỉ xác nhận khi có điều kiện đi kèm',()=>{
 const q=quotes[0],data=prepare(q,index,defaults),f=data.f,i=300;
 const read=radarRules({...data,triggers:()=>['EMA21','DC20']},q.industry,()=>({strong:true}));
 f.rsi14.fill(45,i-9,i);f.rsi14[i]=55;f.ma50[i]=12;f.ma50[i-5]=11;f.close[i]=1e6;
 f.cmf20[i]=-1;f.adx14[i]=12;
 const x=read(i).ids;
 assert.ok(x.includes('RANGE50')&&!x.includes('RANGE_FLOW'));
 assert.ok(x.includes('EMA_GROUP')&&x.includes('HIGH_GROUP')&&!x.includes('KC_DI'));
});
