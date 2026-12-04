import assert from 'node:assert/strict';
import test from 'node:test';
import type {Feed} from '../src/model';
import {PARTICIPANT_PERIODS, participantCalendar, participantHistory, type ParticipantHistoryRow} from '../src/institutional/participant-history';

const calendar=Array.from({length:79},(_,i)=>new Date(Date.UTC(2026,8,i+1)))
  .filter(day=>![0,6].includes(day.getUTCDay())).map(day=>day.toISOString().slice(0,10));
const at=(index:number)=>calendar.at(index)!;
const makeRow=(symbol:string,date:string,f:number|null,p:number|null):ParticipantHistoryRow=>({symbol,date,f,p});

test('calendar comes from closed real VNINDEX candles at the original fetch cutoff',()=>{
  const benchmark:Feed={
    source:'VNDirect',cached:true,frequency:'D1',sessionDate:at(2),
    fetchedAt:Date.parse(at(2)+'T15:20:00+07:00'),
    candles:calendar.slice(0,4).map(day=>({
      time:Date.parse(day+'T07:00:00+07:00')/1000,open:100,high:104,low:96,close:100,volume:0,
    })),
  };
  const later=Date.parse(at(4)+'T17:00:00+07:00');
  assert.deepEqual(participantCalendar(benchmark,later),calendar.slice(0,2));
  assert.deepEqual(participantCalendar({...benchmark,fetchedAt:Date.parse(at(2)+'T16:00:00+07:00')}),calendar.slice(0,3));
  assert.deepEqual(participantCalendar({...benchmark,source:'DEMO'}),[]);
  assert.deepEqual(participantCalendar({...benchmark,frequency:'5m'}),[]);
});

test('1/5/10/20 use the same selected session with disjoint, equal-length comparison windows',()=>{
  const end=45;
  const actual=calendar.map((day,i)=>makeRow('AAA',day,i+1,1));
  actual.push(makeRow('OUTSIDE',at(end),99_000,99_000));
  const history=participantHistory({calendar,asOf:at(end),rows:actual,symbols:['AAA','aaa','VNINDEX','VN30','ZZZ']});
  assert.equal(history.asOf,at(end));
  assert.deepEqual(history.scope.symbols,['AAA','ZZZ']);
  for(const period of PARTICIPANT_PERIODS){
    const window=history.windows[period];
    assert.deepEqual(window.dates,calendar.slice(end-period+1,end+1));
    assert.deepEqual(window.previousDates,calendar.slice(end-2*period+1,end-period+1));
    const own=history.bySymbol.AAA.windows[period];
    const current=actual.slice(end-period+1,end+1).reduce((sum,row)=>sum+row.f!,0);
    assert.equal(own.foreign.net,current);
    assert.equal(own.foreign.change,period*period);
    assert.equal(own.proprietary.net,period);
    assert.equal(own.proprietary.change,0);
    assert.equal(own.group,'BOTH_BUY');
    assert.equal(history.bySymbol.ZZZ.windows[period].group,'UNKNOWN');
  }
});

test('actor sides remain independent through reported zero, missing rows, future dates and conflicts',()=>{
  const end=at(-2), earlier=at(-3), latestSource={source:'CafeF',fetchedAt:1234,publishedAt:null};
  const recent:ParticipantHistoryRow[]=[
    {...makeRow('AAA',end,0,null),fSource:latestSource},
    makeRow('AAA',end,NaN,null),
    makeRow('AAA',earlier,5,7),
    makeRow('BBB',end,10,0),
    makeRow('BBB',end,15,null),
    makeRow('BBB',end,10,0),
    makeRow('BBB',earlier,3,5),
    makeRow('CCC',end,-3,0),
    makeRow('AAA',at(-1),100,500),
    makeRow('AAA','2026-09-06',500,500),
  ];
  const input={calendar,asOf:end,symbols:['AAA','BBB','CCC']};
  const history=participantHistory({...input,rows:recent});
  assert.deepEqual(participantHistory({...input,rows:[...recent].reverse()}),history);
  const a=history.bySymbol.AAA.windows[1],b=history.bySymbol.BBB.windows[1],c=history.bySymbol.CCC.windows[1];
  assert.equal(a.foreign.net,0);
  assert.equal(a.foreign.status,'COMPLETE');
  assert.equal(a.foreign.zero,1);
  assert.equal(a.foreign.sourceCovered,1);
  assert.deepEqual(a.foreign.latestSource,latestSource);
  assert.equal(a.proprietary.net,null);
  assert.equal(a.proprietary.latest,earlier);
  assert.equal(a.group,'UNKNOWN');
  assert.equal(b.foreign.latest,earlier);
  assert.equal(b.foreign.net,null);
  assert.equal(b.foreign.status,'MISSING');
  assert.equal(b.proprietary.net,0);
  assert.equal(c.group,'ZERO_AXIS');
  assert.equal(history.windows[1].rankings.foreign.currentEligible,2);
  assert.equal(history.windows[1].rankings.foreign.buyers.length,0);
  assert.deepEqual(history.windows[1].rankings.foreign.sellers.map(row=>row.symbol),['CCC']);
  const wider=history.bySymbol.AAA.windows[5].foreign;
  assert.equal(wider.status,'PARTIAL');
  assert.equal(wider.net,null);
  assert.equal(wider.observedNet,5);
  assert.equal(wider.covered,2);
  assert.equal(wider.sourceCovered,1);
  assert.equal(wider.expected,5);
});

test('flows change only across the same complete actors, and rank change never borrows a new peer',()=>{
  const names=['AAA','BBB','CCC','DDD','EEE'];
  const short=calendar.slice(-10);
  const bank={id:'BANK',name:'Ngân hàng'};
  const metal={id:'METAL',name:'Thép'};
  const rows=short.flatMap((day,index)=>{
    const older=index<5;
    return [makeRow('AAA',day,older?5:4,older?-1:3),makeRow('BBB',day,older?10:-1,2),
      makeRow('CCC',day,older&&index===0?null:100,1),makeRow('DDD',day,0,0),
      makeRow('EEE',day,older?-2:-1,older?-3:-2)];
  });
  const history=participantHistory({rows,symbols:names,calendar,industries:{AAA:bank,BBB:bank,CCC:bank,DDD:metal,EEE:metal}});
  const result=history.windows[5];
  assert.deepEqual(result.rankings.foreign.buyers.map(row=>[row.symbol,row.rank]),[['CCC',1],['AAA',2]]);
  assert.deepEqual(result.rankings.foreign.sellers.map(row=>[row.symbol,row.rank]),[['BBB',1],['EEE',1]]);
  const change=result.rankings.foreign.changes.find(row=>row.symbol==='AAA');
  assert.deepEqual(change,{symbol:'AAA',currentNet:20,previousNet:25,currentRank:1,previousRank:2,delta:1});
  assert.equal(result.rankings.foreign.matched,4);
  assert.equal(result.rankings.foreign.changes.some(row=>row.symbol==='CCC'),false);

  const both=result.groups.find(group=>group.group==='BOTH_BUY')!;
  assert.deepEqual(both.symbols,['AAA','CCC']);
  assert.deepEqual(both.entered,['AAA']);
  assert.deepEqual(both.exited,['BBB']);
  assert.equal(history.bySymbol.CCC.windows[5].previousGroup,'UNKNOWN');

  const sector=history.sectors.find(value=>value.id===bank.id)!.windows[5];
  assert.equal(sector.foreign.net,515);
  assert.equal(sector.foreign.previousNet,null);
  assert.equal(sector.foreign.matchedMembers,2);
  assert.equal(sector.foreign.changeCurrentNet,15);
  assert.equal(sector.foreign.changePreviousNet,75);
  assert.equal(sector.foreign.change,-60);
  assert.equal(sector.groupChanged,null);
  assert.equal(result.sectorRankings.foreign.matched,1);
});

test('an incomplete calendar never treats a shorter window as complete or infers sessions from provider rows',()=>{
  const rows=[makeRow('AAA',at(0),3,2),makeRow('AAA',at(1),10,20)];
  const absent=participantHistory({rows,symbols:['AAA'],calendar:[]});
  assert.equal(absent.status,'NO_CALENDAR');
  assert.equal(absent.asOf,null);
  assert.equal(absent.bySymbol.AAA.windows[1].foreign.latest,null);
  assert.equal(absent.bySymbol.AAA.windows[1].foreign.net,null);
  const short=participantHistory({rows,symbols:['AAA'],calendar:calendar.slice(0,2)});
  assert.equal(short.bySymbol.AAA.windows[1].foreign.net,10);
  const five=short.bySymbol.AAA.windows[5].foreign;
  assert.equal(five.status,'NO_CALENDAR');
  assert.equal(five.net,null);
  assert.equal(five.observedNet,13);
  assert.equal(five.covered,2);
  assert.equal(five.expected,5);
});
