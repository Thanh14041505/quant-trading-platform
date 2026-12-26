import test from 'node:test';
import assert from 'node:assert/strict';
import {demoSession} from '../src/demo-session';
import {detectRegime} from '../src/quant/regime';
test('VNINDEX Demo đủ CMF và không biến thành giá thật',()=>{
 const f=demoSession(['FPT'],400,Date.parse('2026-12-11T16:30:00+07:00'));
 assert.ok(f.VNINDEX.candles.every(b=>b.volume>0));
 assert.notEqual(detectRegime(f.VNINDEX.candles).regime,'UNKNOWN');
 assert.ok(Object.values(f).every(x=>/DEMO/.test(x.source)));
});
