// Optional network audit of the reported case; not part of offline tests.
import {loadOne} from '../server/market.mjs';
import {analyze,defaults} from '../src/model';
import {writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const symbols=['VNINDEX','OCB','FPT','HPG','TCB','MBB','SSI'];
const feeds:Record<string,any>={};
for(let i=0;i<symbols.length;i+=3)await Promise.all(symbols.slice(i,i+3).map(async symbol=>{try{feeds[symbol]=await loadOne(symbol,3000);}catch(e){console.log(symbol,String(e));}}));
await writeFile(join(tmpdir(),'tplus-v12-audit.json'),JSON.stringify(feeds));
for(const symbol of symbols.slice(1)){if(!feeds[symbol])continue;const a=analyze(symbol,feeds[symbol],feeds.VNINDEX,defaults);console.log(JSON.stringify({symbol,date:a.feed.sessionDate,bars:a.feed.candles.length,price:a.row.price,decision:a.decision,reason:a.reason,plan:a.ticket,playbooks:a.playbooks.filter(p=>p.candidate).map(p=>({id:p.id,decision:p.decision,reason:p.reason})),dg:a.technical.levels.filter(x=>x.kind!=='KUMO').map(x=>({name:x.label,value:x.value,role:x.role})),bb:{D:a.technical.bands.D.squeeze,W:a.technical.bands.W.squeeze,M:a.technical.bands.M.squeeze}}));}
