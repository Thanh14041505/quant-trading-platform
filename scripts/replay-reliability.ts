// Optional public-provider integration check. Never imports outcomes into the live ledger.
import {loadOne} from '../server/market.mjs';
import {defaults,type Feed} from '../src/model';
import {runStudy} from '../src/validation/study';
import {segments} from '../src/validation/statistics';
import {calibration,HORIZONS} from '../src/signal-events/forward';

const feeds:Record<string,Feed>={};
for(const symbol of ['VNINDEX','FPT','HPG']){
  const feed:Feed=await loadOne(symbol,1000);
  if(symbol==='VNINDEX'?feed.priceBasis!=='INDEX_RAW':feed.priceBasis!=='ADJUSTED_OHLC'||feed.unit!=='VND')
    throw Error('Unverified price basis for '+symbol);
  feeds[symbol]=feed;
}
const options={sessions:100,stride:1,lookback:400,allowUnverified:false};
const result=runStudy({feeds,settings:defaults,options,sectors:{},exchanges:{FPT:'HOSE',HPG:'HOSE'}});
console.log(JSON.stringify({dates:result.dates,options,sources:result.sources,
  observations:result.observed.length,excluded:result.excluded.length,
  issued:result.signals.flatMap(s=>s.events).filter(e=>e.group==='READY'||e.group==='PROBE').length}));
for(const segment of segments)for(const horizon of HORIZONS){
  const rows=result.tickets.filter(r=>r.segment===segment&&r.horizon===horizon);
  console.log(JSON.stringify({segment,horizon,eligible:rows.length,
    vsa:calibration(rows,'vsa'),regime:calibration(rows,'regime')}));
}
