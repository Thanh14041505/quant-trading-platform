export const rateLimitWait=(retryAfter,now=Date.now())=>{
 if(retryAfter==null||String(retryAfter).trim()==='')return null;
 const raw=String(retryAfter).trim();
 const ms=/^\d+(?:\.\d+)?$/.test(raw)?Number(raw)*1000:Date.parse(raw)-now;
 // Do not ignore a long cooldown or retry a malformed header.
 return Number.isFinite(ms)&&ms>=0&&ms<=15_000?ms:null;
};
export function waitRateLimit(ms,signal){
 return new Promise((resolve,reject)=>{
  signal?.throwIfAborted();
  const abort=()=>{clearTimeout(timer);reject(signal.reason);};
  const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},ms);
  signal?.addEventListener('abort',abort,{once:true});
 });
}
