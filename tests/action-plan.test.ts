import test from 'node:test';
import assert from 'node:assert/strict';
import {rangeEntry} from '../src/recommend/range-entry';
import {defaults} from '../src/model';
import {investmentBook,evidence,longPlans,tplusPlans} from '../src/decision/action-plan';

const ticket={low:100,high:105,maxBuyPrice:105,sl:95,tp1:120,tp2:null,netRR:2,state:'WAIT_RETEST'};
const rec=(symbol:string,group:string,price:number)=>({symbol,group,price,finalStatus:group,finalTicket:group==='READY'?ticket:null,rawTicket:ticket,nextCondition:'chờ',reason:''}) as any;

test('T+: nhóm mua đứng trước, rồi mã gần vùng mua hơn; mã thiếu dữ liệu bị loại',()=>{
  const plans=tplusPlans([rec('XA','PRICE',126),rec('GAN','PRICE',110.25),rec('MUA','READY',102),rec('LOI','DATA',102)]);
  assert.deepEqual(plans.map(p=>p.symbol),['MUA','GAN','XA']);
  assert.ok(Math.abs(plans[1].gap-5)<1e-9);
  assert.equal(plans[0].gap,0);
});

const day='2026-12-29';
const row=(price=100,changes={})=>({symbol:'NT2',horizon:'HOLD_VALUE',zone:[99,101],status:'IN_RANGE',
 evidence:{session:day,price,quality:true,incomeRegular:true,yieldPct:6,valuationRatio:.8},
 study:{week:99,month:96,weekHeld:true,monthHeld:true,room:'IN_RANGE',ceiling:120,holding:true,momentum:.1,position:35},
 ...changes}) as any;
test('Dài hạn chỉ xét vùng đủ biên, giữ hỗ trợ tuần và tháng, không lấy giá hiện tại làm trần',()=>{
  const plan=(r:any)=>longPlans([r],day)[0];
  assert.equal(plan(row()).tier,'GOM');
  const thin=row(100,{zone:null,status:'WATCH'});
  thin.study.room='THIN_REWARD';
  assert.equal(plan(thin).tier,'CHO');
  assert.equal(plan(thin).zone,null);
  assert.deepEqual(plan(thin).reference,[99,100]);
  thin.evidence.price=105;
  assert.deepEqual(plan(thin).reference,[99,100]);
  for(const field of ['weekHeld','monthHeld','holding']){
    const r=row();r.study[field]=false;
    assert.equal(plan(r).tier,'YEU');
  }
  const stale=row();stale.evidence.session='2026-12-28';assert.equal(plan(stale),undefined);
  const weak=row();weak.evidence.quality=false;assert.equal(plan(weak),undefined);
  const special=row();special.evidence.yieldPct=10;
  assert.equal(plan(special).tier,'RA_SOAT');
  assert.match(plan(special).reason,/đặc biệt/);
  const unknown=row();unknown.study.momentum=null;assert.equal(plan(unknown).tier,'CHO');
});

test('T+ giữ SL gốc, tính từ giá hiện tại và tách cổng chung bằng mã luật',()=>{
 const r=rec('IDC','MULTIPLE',100);
 r.diagnosticGates=[{ruleId:'MARKET_FREEZE',detail:'Thị trường'},{ruleId:'TRIGGER',detail:'Chờ cầu'}];
 const [plan]=tplusPlans([r]);
 assert.equal(plan.stop,95);
 assert.equal(plan.distanceSL.toFixed(1),'5.0');
 assert.equal(plan.frozen,true);
 assert.deepEqual(plan.obstacles,['Chờ cầu']);
 assert.deepEqual(tplusPlans([{...r,group:'READY',finalStatus:'BLOCKED'}]),[]);
});

test('khối ngoại thiếu phiên thì ghi thiếu, không coi là 0',()=>{
  assert.equal(evidence(undefined,[{symbol:'FPT',date:'2026-12-29',f:5,p:5} as any],'FPT','2026-12-29')[2].text,'thiếu');
});

test('Hồ sơ chỉ ghép cùng bản quét, cùng rổ và dùng lại đúng kết luận ở hai bảng',()=>{
 const d={...rec('NT2','PRICE',105),runId:'a'};
 const run:any={id:'a',snapshot:{asOf:day,runId:'a'},records:[d,{...d,symbol:'OLD',runId:'b'}]};
 const h:any={id:'ha',parentRevision:'a',records:[row(105),row(101,{symbol:'OLD'})]};
 const book=investmentBook(run,h)!;
 assert.equal(book.profiles.size,1);
 assert.equal(book.long.length,1);
 assert.equal(book.profiles.get('NT2')!.long,book.long[0]);
 assert.equal(book.profiles.get('NT2')!.short,book.short[0]);
 assert.equal(book.long[0].tier,'CHO_GIA');
 assert.equal(investmentBook(run,{...h,parentRevision:'b'}),undefined);
 const high=row();
 high.study.position=61;
 assert.equal(longPlans([high],day)[0].tier,'CHO');
});

test('Mua ròng 5 phiên phải theo đúng lịch VNINDEX kể cả khi có 5 dòng riêng',()=>{
 const days=['22','23','24','25','29'].map(d=>'2026-12-'+d);
 const rows=days.map(date=>({date,symbol:'FPT',f:12,p:null})) as any[];
 const read=()=>evidence(undefined,rows,'FPT',day,days);
 assert.equal(read()[2].tone,'mint');
 assert.equal(read()[3].text,'thiếu');
 rows[1].date='2026-12-21';
 assert.equal(read()[2].text,'thiếu');
});

test('NT2 ở vùng quan sát nhưng cản 22.280 quá gần để tạo vùng đủ biên',()=>{
 const read=rangeEntry([21780,22210],20570,22200,[{price:22280,source:'Cản gần'}],defaults,null,5);
 const r=row(22200,{zone:read.entry,stop:20570,status:'WATCH'});
 Object.assign(r.study,{reference:read.reference,week:21780,month:21000,room:read.state,ceiling:58150});
 const [result]=longPlans([r],day);
 assert.deepEqual(result.reference,[21780,22210]);
 assert.equal(result.zone,null);
 assert.equal(result.tier,'CHO');
 assert.match(result.reason,/Cản gần/);
});
