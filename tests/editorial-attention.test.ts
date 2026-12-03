import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readEditorialAttention} from '../src/recommend/attention-news';
import type {AttentionPeer,EditorialItem,NewsPacket} from '../src/recommend/attention-news';

const days=Array.from({length:75},(_,i)=>new Date(Date.UTC(2026,7,i+1)))
  .filter(date=>date.getUTCDay()>0&&date.getUTCDay()<6).map(date=>date.toISOString().slice(0,10));
const today=days.at(-1)!;
const time=(day:string,hour='16:00:00')=>Date.parse(`${day}T${hour}+07:00`);
const now=time(today,'19:00:00');
const codes=['ACB','HPG','VNM','KLB','ELC'];
const peers:AttentionPeer[]=codes.map(symbol=>({symbol,industry:'TEST',exchange:'EX',liquidity:8e9,basis:'ESTIMATED'}));
const feed={id:'one',label:'Thử nghiệm',url:'https://example.test/feed',status:'ok' as const,observedAt:now,itemCount:0,
  error:null,coverage:[{from:time(days[3]),to:now}]};
const packet=(items:EditorialItem[]=[]):NewsPacket=>({schema:1,source:'Mẫu RSS',observedAt:now,supportedSymbols:codes,feeds:[feed],items});
const item=(id:string,symbol:string,day:string,hour='09:00:00'):EditorialItem=>({id,eventId:id,url:`https://example.test/${id}`,
  title:id,publishedDate:day,publishedAt:time(day,hour),timePrecision:'time',firstSeenAt:time(day,hour),correctionAt:null,
  sourceIds:['one'],tickerMatches:[{symbol,method:'alias',evidence:'Tên công ty'}]});

test('a cold feed and a gap between RSS polls never label zero articles low attention',()=>{
  const seed:NewsPacket={...packet(),feeds:[{...feed,coverage:[]}]};
  const cold=readEditorialAttention(peers,days,today,seed,now).get('KLB')!;
  assert.equal(cold.covered,0);
  assert.equal(cold.count,0);
  assert.equal(cold.status,'MISSING');
  const day=days.at(-8)!;
  const close=time(day,'14:45:00');
  const gap:NewsPacket={...packet(),feeds:[feed,{...feed,id:'two',coverage:[{from:time(days[0]),to:close-1},
    {from:close+1,to:now}]}]};
  const result=readEditorialAttention(peers,days,today,gap,now).get('KLB')!;
  assert.equal(result.covered,18);
  assert.equal(result.status,'MISSING');
});

test('common-coverage ranking keeps tied zeros when the cohort has no spread',()=>{
  const result=readEditorialAttention(peers,days,today,packet(),now).get('KLB')!;
  assert.equal(result.covered,20);
  assert.equal(result.status,'NO_DISPERSION');
  assert.equal(result.percentile,null);
  assert.equal(result.peers,5);
});

test('the prior 20-session window excludes date-only and after-close publications on its final date',()=>{
  const last=days.at(-2)!;
  const eligible=item('earlier','HPG',last);
  const rows=[eligible,{...eligible,id:'syndicated',firstSeenAt:time(last,'11:00:00')},
    item('after','HPG',last,'15:10:00'),{...item('day-only','HPG',last),timePrecision:'day' as const,publishedAt:null},
    {...item('not-seen','HPG',last),firstSeenAt:now+1},item('VNM','VNM',last),item('ELC','ELC',last),item('ACB','ACB',last)];
  const result=readEditorialAttention(peers,days,today,packet(rows),now);
  assert.equal(result.get('HPG')!.count,1);
  assert.equal(result.get('KLB')!.status,'LOW');
  assert.equal(result.get('KLB')!.percentile,10);
  assert.equal(result.get('KLB')!.group,'industry');
});

test('sparse industry can use same exchange and the same liquidity measurement basis',()=>{
  const groups=peers.map((peer,i)=>({...peer,industry:String(i)}));
  const data=packet([item('news','ACB',days.at(-2)!)]);
  assert.equal(readEditorialAttention(groups,days,today,data,now).get('KLB')!.group,'exchange');
  groups[0].basis='MATCHED';
  assert.equal(readEditorialAttention(groups,days,today,data,now).get('KLB')!.status,'NO_PEERS');
});
