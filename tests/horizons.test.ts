import test from 'node:test';
import assert from 'node:assert/strict';
import {sortSectorNames,horizonView,marketStance,connectDots,trendOf,pickChanges} from '../src/overview/horizons';

const bars=(n:number,step:number)=>Array.from({length:n},(_,i)=>{const close=100+i*step;return {time:(i+1)*86400,open:close,high:close,low:close,close,volume:1000};});
const quote=(symbol:string,step:number)=>({symbol,industry:'Thép',sessions:bars(80,step)}) as any;

test('xếp mã và ngành theo khung, nối với Scanner',()=>{
  const view=horizonView(bars(80,.1),[quote('AAA',1),quote('BBB',.5),quote('CCC',-.2)],20);
  assert.equal(view.covered,3);
  assert.equal(view.sectors[0].name,'Thép');
  assert.deepEqual(view.leaders.map(l=>l.symbol),['AAA','BBB']);
  assert.equal(connectDots([view],['BBB'])[0].symbol,'BBB');
});
test('thiếu lịch sử thì không kết luận',()=>{
  assert.equal(horizonView(bars(30,1),[quote('AAA',1)],60).covered,0);
  assert.equal(trendOf(bars(10,1),20),null);
  assert.equal(marketStance(bars(10,1),{above:1,covered:2}).label,'Chưa đủ dữ liệu');
});
test('so danh sách với phiên trước',()=>{
  const quotes=[quote('AAA',1),quote('BBB',.5),quote('CCC',-.2)];
  assert.deepEqual(pickChanges(bars(80,.1),quotes),{added:[],removed:[]});
});

test('Sắp xếp ngành trước khi giới hạn, phân biệt số 0 và khung thiếu',()=>{
  const view=horizonView(bars(80,.1),[quote('AAA',1)],5);
  const names=['Thiếu','B','A','C'];
  const sectors=[-2,0,1].map((change,i)=>({...view.sectors[0],name:names[i+1],change,shareDelta:-change}));
  const views=[{...view,sectors}];
  assert.deepEqual(sortSectorNames(names,views,'change',5,true),['B','A','C','Thiếu']);
  assert.deepEqual(sortSectorNames(names,views,'change',5,false),['C','A','B','Thiếu']);
  assert.deepEqual(sortSectorNames(names,views,'shareDelta',5,false),['B','A','C','Thiếu']);
  assert.deepEqual(sortSectorNames(names,views,'change','name',true),['A','B','C','Thiếu']);
  assert.equal(names[0],'Thiếu');
});
