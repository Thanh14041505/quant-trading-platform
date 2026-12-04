import assert from 'node:assert/strict';
import test from 'node:test';
import {createInstitutionalRateGate,InstitutionalRateLimitError} from '../server/institutional-rate.mjs';

const now = Date.parse('2026-12-04T10:00:00Z');
const ok = async ()=>Response.json({ok:true});

function isRateLimit(kind: string, retryAt?: number) {
  return (error: unknown)=>error instanceof InstitutionalRateLimitError && error.kind===kind
    && error.status===429 && (retryAt===undefined || error.retryAt===retryAt);
}

test('both CRT endpoints share one cadence and excess queued requests are deferred',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  const gate = createInstitutionalRateGate({maxQueued:2});
  const starts: Array<[string,number]> = [];
  function call(route: string) {
    return gate(()=>{
      starts.push([route,Date.now()-now]);
      return ok();
    });
  }
  const p1 = call('proprietary'), f1 = call('foreign'), p2 = call('proprietary');
  await assert.rejects(call('foreign'),isRateLimit('queue',now+6_000));
  await p1;
  t.mock.timers.tick(1_999);
  assert.deepEqual(starts,[['proprietary',0]]);
  t.mock.timers.tick(1);
  await f1;
  t.mock.timers.tick(2_000);
  await p2;
  assert.deepEqual(starts,[['proprietary',0],['foreign',2_000],['proprietary',4_000]]);
});

test('provider 429 flushes queued work and shares Retry-After seconds across endpoints',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  const gate = createInstitutionalRateGate();
  let calls = 0;
  const limit = gate(async ()=>new Response(null,{status:429,headers:{'Retry-After':'14'}}));
  const queued = gate(()=>{calls++;return ok();});
  await Promise.all([
    assert.rejects(limit,isRateLimit('provider',now+14_000)),
    assert.rejects(queued,isRateLimit('cooldown',now+14_000)),
  ]);
  const attempt = ()=>gate(()=>{calls++;return ok();});
  t.mock.timers.tick(13_999);
  await assert.rejects(attempt(),error=>isRateLimit('cooldown',now+14_000)(error)
    && (error as InstitutionalRateLimitError).retryAfterMs===1);
  assert.equal(calls,0);
  t.mock.timers.tick(1);
  await attempt();
  assert.equal(calls,1);
});

test('supports HTTP-date Retry-After and a conservative default for malformed headers',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  const gate = createInstitutionalRateGate();
  const limited = (retryAfter: string)=>gate(async ()=>new Response(null,{status:429,
    headers:{'Retry-After':retryAfter}}));
  await assert.rejects(limited(new Date(now+35_000).toUTCString()),isRateLimit('provider',now+35_000));
  t.mock.timers.tick(35_000);
  await assert.rejects(limited('broken-value'),isRateLimit('provider',now+95_000));
});

test('active response consumption occupies a slot until complete',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  const gate = createInstitutionalRateGate({maxActive:1});
  let release = ()=>{};
  const consumed = new Promise<string>(resolve=>{release=()=>resolve('parsed');});
  const first = gate(ok,{consume:()=>consumed});
  const starts: number[] = [];
  const second = gate(()=>{starts.push(Date.now()-now);return ok();});
  t.mock.timers.tick(2_500);
  assert.deepEqual(starts,[]);
  release();
  assert.equal(await first,'parsed');
  await second;
  assert.deepEqual(starts,[2_500]);
});

test('an externally cancelled request is removed before its queued outbound call',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  const gate = createInstitutionalRateGate({maxQueued:1});
  const controller = new AbortController();
  const first = gate(ok);
  const cancelled = gate(async ()=>assert.fail('aborted work started'),{signal:controller.signal});
  const rejected = assert.rejects(cancelled,{name:'AbortError'});
  controller.abort();
  await rejected;
  const next = gate(ok);
  await first;
  t.mock.timers.tick(2_000);
  await next;
});

test('deadline includes queue time and aborts a pending upstream fetch',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  const gate = createInstitutionalRateGate({timeoutMs:900});
  let outboundSignal: AbortSignal | undefined;
  const stalled = gate(signal=>{
    outboundSignal = signal;
    return new Promise((_resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
    });
  });
  const queued = gate(async ()=>assert.fail('outbound call started after queue deadline'));
  const checked = Promise.all([
    assert.rejects(stalled,{name:'TimeoutError'}),
    assert.rejects(queued,{name:'TimeoutError'}),
  ]);
  t.mock.timers.tick(900);
  await checked;
  assert.equal(outboundSignal?.aborted,true);
});

test('a delayed pacing timer cannot start expired work before its timeout fires',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  let wall = now;
  const gate = createInstitutionalRateGate({clock:()=>wall,timeoutMs:5_000});
  await gate(ok);
  const queued = gate(async ()=>assert.fail('expired work started when the event loop resumed'));
  const checked = assert.rejects(queued,{name:'TimeoutError'});
  wall += 6_000;
  t.mock.timers.tick(2_000);
  await checked;
});
