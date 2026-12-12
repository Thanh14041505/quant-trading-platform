import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {limits,measureBundle,startupAssets} from '../scripts/check-bundle.mjs';

const manifest={
  'index.html':{file:'main.js',imports:['vendor','quant'],dynamicImports:['heavy'],css:['main.css']},
  vendor:{file:'vendor.js',imports:['shared']},
  quant:{file:'quant.js',imports:['shared'],css:['main.css']},
  shared:{file:'shared.js',css:['base.css']},
  heavy:{file:'later.js',css:['later.css']},
};

test('startup budget counts shared JS and CSS exactly once, excluding deferred routes',()=>{
  assert.deepEqual(startupAssets(manifest).sort(),['base.css','main.css','main.js','quant.js','shared.js','vendor.js']);
  assert.throws(()=>startupAssets({...manifest,shared:undefined}),/Missing Vite entry/);
  assert.ok(measureBundle(manifest,()=>Buffer.from('ok')).withinBudget);
});

test('budget fails on a transitive JS or CSS regression even when the entry is small',()=>{
  for(const [suffix,bytes] of Object.entries(limits)){
    const result=measureBundle(manifest,(file:string)=>file.endsWith('.'+suffix)?randomBytes(bytes):Buffer.from('ok'));
    assert.equal(result.withinBudget,false);
  }
});
