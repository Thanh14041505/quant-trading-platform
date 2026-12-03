import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTradeTape,summarizeTape,tradeTapeSessions,TAPE_EXAMPLE} from '../src/money-flow/trade-tape';

test('VWAP uses all validated matched volume while CVD uses the reported side subset',()=>{
  const tape=parseTradeTape({...TAPE_EXAMPLE,trades:[...TAPE_EXAMPLE.trades,TAPE_EXAMPLE.trades[0]]});
  const result=summarizeTape(tape,'2025-07-28');
  assert.equal(result.tradeCount,4);
  assert.equal(result.qty,4800);
  assert.equal(result.unknown,400);
  assert.equal(result.cvd,2400);
  assert.equal(result.coverage,4400/4800);
  assert.equal(result.vwap,(70100*2000+70000*1400+70200*1400)/4800);
  assert.deepEqual(result.minutes.map(row=>row.cvd),[2000,1000,2400]);
  assert.equal(summarizeTape(parseTradeTape({...TAPE_EXAMPLE,trades:TAPE_EXAMPLE.trades.map(t=>({...t,side:null}))}),'2025-07-28').cvd,null);
});

test('rejects impossible timestamps and conflicting trade IDs, sessions use Vietnam time',()=>{
  const row=TAPE_EXAMPLE.trades[0];
  assert.throws(()=>parseTradeTape({...TAPE_EXAMPLE,trades:[{...row,at:'2025-02-30T02:16:00Z'}]}),/thời gian ISO/);
  assert.throws(()=>parseTradeTape({...TAPE_EXAMPLE,trades:[row,{...row,quantity:123}]}),/xung đột/);
  const tape=parseTradeTape({...TAPE_EXAMPLE,trades:[row,{...row,at:'2025-07-28T18:16:00Z'}]});
  assert.deepEqual(tradeTapeSessions(tape),['2025-07-28','2025-07-29']);
});
