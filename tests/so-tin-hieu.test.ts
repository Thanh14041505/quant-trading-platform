import test from 'node:test';
import assert from 'node:assert/strict';
import {demoFeeds} from '../src/model';
import {closedDaily} from '../src/money-flow/pack';
import {vnDateFromUnix} from '../src/quant/dates';
import {captureEntries,scoreJournal} from '../src/journal/journal';

const now=Date.parse('2026-12-23T17:00:00+07:00');
const demo=demoFeeds(['FPT'],100,now);
// Cổ phiếu tăng 1 điểm mỗi phiên, VNINDEX đi ngang: phần hơn VNINDEX phải bằng đúng mức tăng của mã.
const feed=(f:typeof demo.FPT,step:number)=>({...f,source:'test',candles:f.candles.map((b,i)=>{const c=100+i*step;return {...b,open:c,high:c,low:c,close:c};})});
const feeds={FPT:feed(demo.FPT,1),VNINDEX:feed(demo.VNINDEX,0)};
const bars=closedDaily(feeds.FPT.candles,feeds.FPT.fetchedAt);
const row={symbol:'FPT',setup:'BREAKOUT',why:'t'} as any;

test('chỉ ghi đúng phiên đã chốt',()=>{
 const session=vnDateFromUnix(bars.at(-1)!.time);
 const f={...feeds.FPT,sessionDate:session,fetchedAt:Date.parse(session+'T17:00:00+07:00')};
 const c={buy:[],pending:[],locked:[row]};
 assert.equal(captureEntries(c,{FPT:f},session,now).length,1);
 assert.equal(captureEntries(c,{FPT:{...f,fetchedAt:Date.parse(session+'T10:00:00+07:00')}},session,now).length,0);
});
test('chấm so với VNINDEX và bỏ qua mẫu chưa đủ phiên',()=>{
 const entry=(i:number)=>({id:String(i),symbol:'FPT',session:vnDateFromUnix(bars.at(i)!.time),observedAt:i,group:'locked' as const,setup:'BREAKOUT',why:'t',close:1});
 const [s]=scoreJournal([entry(-10),entry(-1)],feeds,5);
 assert.deepEqual([s.total,s.scored],[2,1]);
 assert.ok(s.avg!>0&&Math.abs(s.avg!-s.excess!)<1e-9);
});
