import {test} from 'node:test';
import assert from 'node:assert/strict';
import {demoSeries} from '../src/quant/demo-data';
import {defaults} from '../src/model';
import {catalog,prepare} from '../src/edge/signals.mjs';
import {simulator} from '../src/edge/replay.mjs';
import {matrix,validate,role} from '../src/edge/matrix.mjs';

const clock=Date.parse('2026-12-11T16:00:00+07:00');
const a=demoSeries('FPT',420,clock);
const index=demoSeries('VNINDEX',420,clock);
const q={symbol:'FPT',industry:'A',sessions:a};

test('80 phương pháp duy nhất, cắt dữ liệu tương lai không đổi tín hiệu',()=>{
 assert.equal(new Set(catalog.map(r=>r.id)).size,80);
 const full=prepare(q,index,defaults);
 for(const i of [242,291,337]){
  const partial=prepare({...q,sessions:a.slice(0,i+1)},index.slice(0,i+1),defaults);
  assert.deepEqual(full.triggers(i),partial.triggers(i));
 }
});

test('quét ngoài mẫu loại lệnh xuyên ranh giới và hạ hạng mẫu nhỏ',()=>{
 const trades=[{start:120,end:151,net:1},{start:151,end:199,net:2},{start:170,end:210,net:100}];
 const v=validate(trades,300,100);
 assert.equal(v.n,1);assert.equal(v.net,2);
 assert.equal(v.folds[0].size,0);assert.equal(v.folds[1].size,2);
 assert.equal(role(v),'Thiếu mẫu');
});

test('khóa T+, gap và khóa trần, kết quả trừ phí bất lợi',()=>{
 const bars=a.map(b=>({...b,open:20000,high:20100,low:19900,close:20000,volume:20000}));
 bars[202].low=18000;
 bars[204]={...bars[204],open:19000,low:18900,close:19000};
 const sim=simulator(prepare({...q,sessions:bars},index,defaults),index,'FPT',defaults);
 const trade=sim.trade(200);
 assert.equal(trade.end,204);assert.equal(trade.breach,1);
 assert.ok(trade.net! < -5&&trade.heavy! < trade.net!);
 bars[201]={...bars[201],low:21400,high:21400,open:21400,close:21400};
 assert.equal(sim.trade(200).state,'miss');
});

test('ma trận chạy thật, tách mã khỏi ngành và bỏ ngày ngoài rổ',async()=>{
 const config={entry:'OPEN',exit:'BASE',duration:10};
 const quotes=[q,{...q,symbol:'B'},{...q,symbol:'C'}];
 const r=await matrix({quotes,index,settings:defaults,config,demo:true});
 assert.deepEqual(r.failed,[]);
 const pick=r.people[0].rows.find((t:{n:number})=>t.n>0)!;
 assert.equal(pick.peers,2);assert.ok(Math.abs(pick.peer!-pick.net!)<1e-8);
 assert.equal(pick.base.net,pick.full.net);
 const none=await matrix({quotes:[{...q,active:a.map(()=>false)}],index,settings:defaults,config,demo:true});
 assert.equal(none.people[0].sample,0);
});

import {candidate,shape,stress} from '../src/edge/diagnosis.mjs';
import {freeze,settle} from '../src/edge/paper.mjs';
test('Cấu trúc và mức bất lợi không đọc tương lai. Không chọn khi sai chế độ hoặc mất đáy',()=>{
 assert.deepEqual(shape(a,200),shape(a.slice(0,201),200));
 assert.deepEqual(stress(a,200,100,defaults),stress(a.slice(0,201),200,100,defaults));
 const config={regime:'BULL'};
 const p={industry:'A',diagnosis:{latest:{lost:false}},rows:[{id:'MA',today:true,plan:{stop:1},role:'Chính (thử nghiệm)',peer:1,adjusted:1}]};
 assert.equal(candidate(p,config,'BULL'),'MA');
 assert.equal(candidate(p,config,'BEAR'),null);
 p.diagnosis.latest.lost=true;
 assert.equal(candidate(p,config,'BULL'),null);
});
test('Mô phỏng mua hai phần, giới hạn gap và giá hỗ trợ',()=>{
 const bars=a.map(b=>({...b,open:20000,high:20100,low:19900,close:20000,volume:20000}));
 bars[201]={...bars[201],open:20500,low:20400,high:20600,close:20500};
 const s=simulator(prepare({...q,sessions:bars},index,defaults),index,'FPT',defaults);
 assert.equal(s.trade(200,'SPLIT').fraction,.5);
 assert.equal(s.trade(200,'SUPPORT').state,'miss');
 assert.equal(s.trade(200,'GAP').state,'miss');
});
test('Cặp thử ghi sau chốt. Đổi chi phí hoặc nến gốc không chấm lại',()=>{
 const now=a[301].time*1000+9*3600000;
 const props={p:{symbol:'FPT',rows:[{today:true,plan:{},id:'EMA20',n:10,net:1}]},settings:defaults,quotes:[{...q,sessions:a.slice(0,302)}],demo:false,parent:'id',
  result:{failed:[],day:new Date(now).toISOString().slice(0,10),config:{entry:'OPEN',exit:'BASE',duration:10}}};
 assert.equal(freeze({...props,demo:true},now),null);
 const frame=freeze(props,now);
 assert.ok(frame);
 assert.equal(settle(frame,q,index,defaults)?.delta,0);
 assert.equal(settle(frame,q,index,{...defaults,slippage:9}),null);
});
