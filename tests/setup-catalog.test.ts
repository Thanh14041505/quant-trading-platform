import test from 'node:test';
import assert from 'node:assert/strict';
import {SMART_PRESETS} from '../src/smart-filters';
import {describeSetup,uniqueEvents} from '../src/decision/setup-catalog';
test('Đủ 79 preset, tách rõ bối cảnh và theo dõi',()=>{
 const rows=SMART_PRESETS.map(p=>describeSetup(p.id));
 assert.equal(rows.length,79);
 assert.equal(rows.filter(x=>x.role==='CONTEXT').length,23);
 assert.equal(rows.filter(x=>x.role==='WATCH').length,21);
 assert.ok(rows.every(x=>x.group||x.role==='CONTEXT'));
 assert.equal(describeSetup('RULE_TRIGGER:BB_BREAK').group,'Phá nền / tiếp diễn');
 assert.equal(describeSetup('CUSTOM_123').role,'UNKNOWN');
 assert.equal(describeSetup('p1','STRUCTURE').source,'STRUCTURE');
 const a={id:'DG_D',frame:'D',variant:'a',symbol:'AAA',knownAt:'2026-12-23'};
 assert.equal(uniqueEvents([a,a,{...a,frame:'M'}]).length,2);
});
