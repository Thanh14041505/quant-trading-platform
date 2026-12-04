const messages = {
  provider:'CRT trả HTTP 429.',
  cooldown:'CRT đang tạm nghỉ sau HTTP 429.',
  queue:'Đã đủ lượt yêu cầu CRT đang chờ.',
};

/** A deferral can be surfaced to the browser independently of any fallback result. */
export class InstitutionalRateLimitError extends Error {
  constructor(kind, now, retryAt) {
    const retryAfterMs = Math.max(0,retryAt-now);
    super(messages[kind]+' Thử lại sau '+Math.max(1,Math.ceil(retryAfterMs/1000))+' giây.');
    this.name = 'InstitutionalRateLimitError';
    this.kind = kind;
    this.status = 429;
    this.retryAt = retryAt;
    this.retryAfterMs = retryAfterMs;
  }
}

function retryDelay(value, now, fallback) {
  const text = value?.trim() ?? '';
  if (/^\d+$/.test(text)) {
    const delay = Number(text)*1000;
    return Number.isSafeInteger(now+delay) ? delay : fallback;
  }
  const time = /^[A-Za-z]{3}/.test(text) ? Date.parse(text) : NaN;
  return time > now ? time-now : fallback;
}

function timeoutError() {
  return new DOMException('Hết thời gian chờ phản hồi CRT.','TimeoutError');
}

/** Shares pacing and provider cooldown between both CRT endpoints within one server instance. */
export function createInstitutionalRateGate({
  minIntervalMs=2_000,maxActive=2,maxQueued=3,timeoutMs=8_500,defaultCooldownMs=60_000,clock=Date.now,
}={}) {
  const queued = [];
  let active = 0, nextStart = 0, cooldownUntil = 0, wakeTimer;

  function settle(entry, complete, value) {
    if (entry.done) return;
    entry.done = true;
    clearTimeout(entry.deadline);
    entry.external?.removeEventListener('abort',entry.abort);
    complete(value);
  }

  function cancel(entry, reason) {
    if (entry.done) return;
    const pos = queued.indexOf(entry);
    if (pos >= 0) queued.splice(pos,1);
    settle(entry,entry.reject,reason);
    entry.controller.abort(reason);
    pump();
  }

  async function run(entry) {
    try {
      const result = await entry.request(entry.controller.signal);
      if (result.status === 429) {
        const now = clock();
        const delay = retryDelay(result.headers?.get('retry-after'),now,defaultCooldownMs);
        cooldownUntil = Math.max(cooldownUntil,now+Math.max(minIntervalMs,delay));
        void result.body?.cancel().catch(()=>{});
        throw new InstitutionalRateLimitError('provider',now,cooldownUntil);
      }
      if (!entry.done) settle(entry,entry.resolve,entry.consume ? await entry.consume(result) : result);
    } catch (error) {
      settle(entry,entry.reject,error);
    } finally {
      active--;
      pump();
    }
  }

  function pump() {
    clearTimeout(wakeTimer);
    if (!queued.length) return;
    const now = clock();
    if (cooldownUntil > now) {
      for (const entry of queued.splice(0)) {
        settle(entry,entry.reject,new InstitutionalRateLimitError('cooldown',now,cooldownUntil));
      }
      return;
    }
    while (queued[0]?.expiresAt <= now) {
      const expired = queued.shift();
      settle(expired,expired.reject,timeoutError());
    }
    if (!queued.length) return;
    if (active >= maxActive) return;
    if (nextStart > now) {
      wakeTimer = setTimeout(pump,nextStart-now);
      return;
    }
    const entry = queued.shift();
    nextStart = now+minIntervalMs;
    active++;
    void run(entry);
    pump();
  }

  /**
   * @template [T=Response]
   * @param {(signal:AbortSignal)=>Promise<Response>} request
   * @param {{signal?:AbortSignal,consume?:(response:Response)=>T|Promise<T>}} [options]
   * @returns {Promise<T>}
   */
  return function requestThroughGate(request,{signal,consume}={}) {
    const now = clock();
    if (signal?.aborted) return Promise.reject(signal.reason);
    if (cooldownUntil > now) return Promise.reject(new InstitutionalRateLimitError('cooldown',now,cooldownUntil));
    if (queued.length >= maxQueued) {
      const retryAt = Math.max(now+minIntervalMs,nextStart+queued.length*minIntervalMs);
      return Promise.reject(new InstitutionalRateLimitError('queue',now,retryAt));
    }
    return new Promise((resolve,reject)=>{
      const entry = {
        request,consume,resolve,reject,controller:new AbortController(),external:signal,
        done:false,expiresAt:now+timeoutMs,
      };
      entry.abort = ()=>cancel(entry,signal.reason);
      entry.deadline = setTimeout(()=>cancel(entry,timeoutError()),timeoutMs);
      signal?.addEventListener('abort',entry.abort,{once:true});
      queued.push(entry);
      pump();
    });
  };
}
