import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {makeLongTicket} from '../src/execution';
import {defaults,type Analysis} from '../src/model';
import {WyckoffWatch} from '../src/recommend/WyckoffWatch';
import type {TplusExecution} from '../src/recommend/engine';
import {buildWyckoffWatch,matchesWyckoffView} from '../src/recommend/wyckoff-watch';
import type {WyckoffPhaseRead} from '../src/strategy-lab/wyckoff-phase';

const day='2026-12-11';
const time=Date.parse(day)/1000;
const phaseRead=(patch:Partial<WyckoffPhaseRead>={}):WyckoffPhaseRead=>({
  asOf:time,phase:'D',phaseAt:time,bias:'ACCUMULATION',status:'ACTIVE',
  range:{low:9500,high:10600,from:time-5*86400,knownAt:time-3*86400,tolerance:80},
  events:[{kind:'SOS',phase:'D',time,knownAt:time,price:10600,rvol:1.8}],
  summary:'Vượt biên với khối lượng cao.',next:'Kiểm tra giá giữ được biên trên.',
  invalidation:{direction:'BELOW',price:10600},...patch,
});
const baseTicket=makeLongTicket({low:10600,high:10900,sl:10300,entrySource:'Biên',targets:[12200],targetSource:'Cản'},10700,defaults)!;
const analysis=(symbol:string,phase:WyckoffPhaseRead,patch:Partial<Analysis>={}):Analysis=>({
  row:{symbol,price:10700},feed:{sessionDate:day},
  ticket:baseTicket,decision:'BUY_NOW',reason:'Kế hoạch thử',wyckoffPhase:phase,...patch,
} as Analysis);
const report=(states:Record<string,TplusExecution>)=>({asOf:day,provisional:false,tplusExecution:new Map(Object.entries(states))});
const ready:TplusExecution={status:'READY',gates:[],source:'SCANNER'};

test('Wyckoff shortlist separates a phase D ticket, a phase C test and a distribution risk',()=>{
  const rows=buildWyckoffWatch([
    analysis('C',phaseRead({phase:'C'})),
    analysis('D',phaseRead()),
    analysis('RISK',phaseRead({bias:'DISTRIBUTION'})),
    analysis('B',phaseRead({phase:'B',bias:'UNCLASSIFIED'})),
  ],report({C:ready,D:ready,RISK:ready,B:ready}),'live',defaults.minRR);
  assert.deepEqual(rows.filter(row=>matchesWyckoffView(row,'watch')).map(row=>[row.symbol,row.state]),[['D','READY'],['C','WAIT_CONFIRM']]);
  assert.deepEqual(rows.filter(row=>matchesWyckoffView(row,'risk')).map(row=>[row.symbol,row.state,row.ticket]),[['RISK','RISK',null]]);
  assert.equal(rows.find(row=>row.symbol==='B')?.state,'OBSERVE');
  const screen=renderToStaticMarkup(<WyckoffWatch rows={rows} scanned={4}/>);
  assert.match(screen,/Theo dõi nền Wyckoff D1/);
  assert.match(screen,/T\+ hiện đủ điều kiện/);
  assert.match(screen,/Chờ xác nhận/);
  assert.match(screen,/R:R ròng/);
  assert.match(screen,/Kiểm tra giá giữ được biên trên/);
});

test('price cap, existing gates, stale dates and demo keep a phase D from granting eligibility',()=>{
  const execution=report({
    PRICE:ready, THIN:ready, STALE:ready, BAD:ready, CANNOT:{status:'WAIT',gates:[{id:'veto',detail:'VNINDEX chưa phù hợp'}]},
  });
  const cases=[
    analysis('PRICE',phaseRead(),{row:{symbol:'PRICE',price:10940} as Analysis['row']}),
    analysis('THIN',phaseRead(),{ticket:{...baseTicket,maxBuyPrice:10500}}),
    analysis('STALE',phaseRead({asOf:time-86400})),
    analysis('BAD',phaseRead(),{ticket:{...baseTicket,state:'INVALIDATED'}}),
    analysis('CANNOT',phaseRead()),
  ];
  const rows=Object.fromEntries(buildWyckoffWatch(cases,execution,'live',defaults.minRR).map(row=>[row.symbol,row]));
  assert.equal(rows.PRICE.state,'WAIT_PRICE');
  assert.equal(rows.THIN.state,'THIN_REWARD');
  assert.equal(rows.STALE.state,'STALE');
  assert.equal(rows.STALE.ticket,null);
  assert.equal(matchesWyckoffView(rows.STALE,'watch'),false);
  assert.equal(matchesWyckoffView(rows.STALE,'all'),true);
  assert.equal(rows.BAD.state,'WAIT_TICKET');
  assert.equal(rows.BAD.ticket,null);
  assert.equal(rows.CANNOT.state,'WAIT_CONFIRM');
  assert.equal(rows.CANNOT.reason,'VNINDEX chưa phù hợp');
  assert.ok(buildWyckoffWatch(cases,execution,'demo',defaults.minRR).every(row=>!['READY','PROBE'].includes(row.state)&&!row.ticket));
});
