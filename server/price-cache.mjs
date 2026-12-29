import {needsCloseRefresh,CLOSE_HOUR_ICT} from '../src/session-clock.mjs';
import {readFile,mkdir,writeFile,rename,unlink} from 'node:fs/promises';
import path from 'node:path';
// Local-only disk persistence. Cached timestamps never become fetch timestamps.
export function priceCacheValid(feed,now=Date.now()){
 if(!Number.isFinite(now)||!feed||!Number.isFinite(feed.fetchedAt)||now<feed.fetchedAt)return false;
 const age=now-feed.fetchedAt;if(needsCloseRefresh(feed,now))return false;
 if(age<90_000)return true;
 const fetched=new Date(feed.fetchedAt+7*3600000),current=new Date(now+7*3600000);
 if(age>18*3600000||fetched.getUTCHours()<CLOSE_HOUR_ICT||feed.sessionDate!==fetched.toISOString().slice(0,10))return false;
 const sameDay=current.toISOString().slice(0,10)===fetched.toISOString().slice(0,10);
 return sameDay||current.getUTCHours()<9;
}
const filename=(dir,symbol,bars)=>/^[A-Z][A-Z0-9]{1,7}$/.test(symbol)&&[400,800,1000,2000,3000].includes(bars)?path.join(dir,`${symbol}-${bars}.json`):null;
export async function readPriceCache(dir,symbol,bars,now=Date.now()){
 if(!dir)return null;const file=filename(dir,symbol,bars);if(!file)return null;
 try{const f=JSON.parse(await readFile(file,'utf8'));if(!priceCacheValid(f,now)||!Array.isArray(f.candles)||f.candles.length<60||f.candles.length>bars||typeof f.source!=='string')return null;
  if(!f.candles.every((b,i)=>[b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)&&b.time>0&&b.low>0&&b.volume>=0&&b.high>=Math.max(b.open,b.close,b.low)&&b.low<=Math.min(b.open,b.close)&&(i===0||b.time>f.candles[i-1].time)))return null;
  return {...f,cached:true,cacheLayer:'local-disk'};
 }catch{return null;}
}
export async function writePriceCache(dir,symbol,bars,feed){
 if(!dir)return;const file=filename(dir,symbol,bars);if(!file)return;const temp=file+'.'+process.pid+'.tmp';
 try{await mkdir(dir,{recursive:true});await writeFile(temp,JSON.stringify(feed));await rename(temp,file);}catch{await unlink(temp).catch(()=>{});/* browser snapshot and in-memory cache still work */}
}
