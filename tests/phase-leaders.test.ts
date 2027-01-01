import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/model';
import {demoSeries} from '../src/quant/demo-data';
import {vnDateFromUnix} from '../src/quant/dates';
import {preparePhase,holding,phaseStats,checkSelection,phaseLeaders,ranking,phaseWatch} from '../src/edge/phase-leaders.mjs';

const bar=(p:number,i:number)=>({open:p,close:p,high:p,low:p,volume:2e6,time:1700000000+i*86400});
const series=Array.from({length:50},(_,i)=>bar(20000,i));
function run(a:typeof series,start=20,h=5){
 const dates=a.map(b=>vnDateFromUnix(b.time));
 const q=preparePhase({symbol:'ACB',industry:'NH',sessions:a},dates,defaults);
 return holding(q,start,h,series);
}
test('mở phiên kế và thoát đúng hạn, tính chi phí và không nhìn trước thanh khoản',()=>{
 const same=run(series)!;
 assert.equal(same.end,26);assert.ok(same.net<0&&same.heavy<same.net);
 assert.equal(same.net,same.excess);
 assert.equal(run(series.slice(0,26)),null);
 const thin=series.map((b,i)=>i<=20?{...b,volume:1}:b);
 assert.equal(run(thin),null);
 const rising=series.map((b,i)=>i===26?{...b,open:21000,high:21000}:b);
 const result=run(rising)!;
 assert.ok(result.net>3&&result.net<5);
 assert.deepEqual(result,run(rising.slice(0,27)));
});
test('bỏ lượt mua trần, hoãn bán sàn, không dùng giá của nến chưa có',()=>{
 assert.equal(run(series.map((b,i)=>i===21?bar(24000,i):b)),null);
 const blocked=series.map((b,i)=>i===26?bar(16500,i):b);
 assert.equal(run(blocked)?.end,27);
 assert.equal(run(blocked.slice(0,27)),null);
});

const row=(start:number,net:number)=>({start,end:start+1,net,excess:net-.1,heavy:net-.2,members:1});
test('bình quân đợt, một đợt dài không lấn át các đợt ngắn, tách xác suất và ròng',()=>{
 const streak=[...Array(100).fill(0),1,2,3,4,5];
 const rows=streak.map((e,i)=>row(i,e?-1:6));
 const stats=phaseStats(rows,streak)!;
 assert.equal(stats.episodes,6);assert.ok(stats.prob<17);
 assert.equal(stats.without,-1);assert.equal(stats.pass,false);
 const a={name:'AA',stats},b={name:'BB',stats:{...stats,prob:60,net:-1}};
 assert.ok(ranking(a,b,'prob')>0);assert.ok(ranking(a,b,'net')<0);
 assert.equal(phaseStats([],streak),null);
});
test('chốt nhóm trước khi có kết quả, không đưa lệnh qua mốc vào huấn luyện',()=>{
 const episodes=Array.from({length:70},(_,i)=>Math.floor(i/4));
 const group=(name:string,base:number,future:number)=>({name,rows:episodes.map((_,i)=>row(i,i<24?base:future))});
 const check=(x:number)=>checkSelection([group('A',3,x),group('B',1,50),group('C',-1,3)],episodes,[24,36,50,70],1);
 const before=check(-6),after=check(20);
 assert.deepEqual(before.folds[0].picks,['A']);assert.deepEqual(after.folds[0].picks,['A']);
 assert.equal(before.folds[0].stats?.net,-6);
 assert.ok(before.folds[0].stats!.excess!<0);
 const cross=group('X',1,2);
 cross.rows.forEach(r=>{if(r.start<24)r.end=24;});
 assert.deepEqual(checkSelection([cross],episodes,[24,36,50,70],1).folds[0].picks,[]);
});

test('đủ 5 pha và 9 kỳ giữ, không tính ngành ít hơn 3 mã, không nhân ngày theo số mã',()=>{
 const now=Date.parse('2026-12-11T16:00:00+07:00');
 const index=demoSeries('VNINDEX',420,now);
 const quotes=['VCB','ACB','MBB','BID','CTG'].map((symbol,i)=>({symbol,industry:i<3?'NH':'Ít mã',
  sessions:index.map(b=>({...b,open:20000,close:20000,low:19900,high:20100,volume:2e6}))}));
 const result=phaseLeaders({index,quotes,settings:defaults});
 assert.equal(Object.keys(result.horizons).length,9);
 const data=result.horizons[10];
 assert.equal(Object.keys(data).length,5);
 const valid=Object.values(data).flatMap(d=>d.sectors.filter((s:{stats:unknown})=>s.stats));
 assert.ok(valid.length>0);assert.ok(valid.every(s=>s.name==='NH'&&s.stats?.members===3));
 assert.equal(valid.reduce((n,t)=>n+t.stats!.days,0),420-204-11);
});

test('chỉ đưa mã đạt cùng pha, cùng ngày, đang báo và không vướng rủi ro vào theo dõi',()=>{
 const day='2026-12-31',current='BULL',symbols=['ACB','VCB','MBB','HDB','BID'];
 const phase={day,current,minPrice:5000,floor:5e9,horizons:{10:{BULL:{stocks:symbols.map((name,i)=>({name,stats:{pass:i!==4}}))}}}};
 const report={day,current,failed:[],stocks:symbols.map((symbol,i)=>({symbol,price:20000,avgValue20:i===3?12:1e10,
  latest:{ids:i===1?[]:['EMA9'],warnings:i===2?['Mất đáy']:[]}}))};
 assert.deepEqual(phaseWatch(phase,report,10).map((r:{name:string})=>r.name),['ACB']);
 assert.deepEqual(phaseWatch(phase,{...report,current:'BEAR'},10),[]);
 assert.deepEqual(phaseWatch(phase,{...report,day:'2026-12-30'},10),[]);
});

test('lợi nhuận dương trên nhiều ngày chồng nhau không đủ để chọn giữ dài',()=>{
 const episodes=Array.from({length:400},(_,i)=>Math.floor(i/12));
 const rows=episodes.map((_,i)=>({...row(i,2),end:i+61}));
 const few=phaseStats(rows.slice(0,200),episodes,60)!;
 assert.equal(few.independent.n,4);assert.equal(few.pass,false);
 assert.equal(phaseStats(rows,episodes,60)?.pass,true);
 const biased=rows.map(r=>r.start%61? r : {...r,excess:-1});
 assert.equal(phaseStats(biased,episodes,60)?.pass,false);
});

test('kỳ dài chọn theo ngày vào, không lấy mẫu chưa đóng để chọn đoạn sau',()=>{
 const episodes=Array.from({length:700},(_,i)=>Math.floor(i/10));
 const rows=episodes.map((_,i)=>({...row(i,2),end:i+61}));
 const result=checkSelection([{name:'A',rows}],episodes,[350,400,450,700],1,60);
 assert.equal(result.folds[0].stats?.days,50);
 assert.equal(result.stats?.days,289);
 assert.equal(result.folds[2].stats?.days,189);
});
