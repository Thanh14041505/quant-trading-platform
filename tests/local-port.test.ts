import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localPort} from '../server/local-port.mjs';

test('dev leaves hot reload to Vite and does not watch Vite temporary config modules',()=>{
  const {scripts}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
  assert.doesNotMatch(scripts.dev,/--watch\b/);
  assert.match(scripts.dev,/--env-file-if-exists=\.env\.local server\/local\.mjs/);
});
test('dev and production resolve CLI port before env including a split port option',()=>{
  for(const args of [['--port','8081'],['--','port','8081'],['port','8081'],['--production','--port=8081'],['-p','8081']])
    assert.equal(localPort(args,'8080'),8081);
  assert.equal(localPort(['--production'],'8082'),8082);
  assert.equal(localPort([],undefined),8080);
  for(const args of [['--port'],['--port','0'],['--port=-5'],['--port','65536'],['--port=88.8'],['--prt','8081']])
    assert.throws(()=>localPort(args,'8080'),/8081/);
});
