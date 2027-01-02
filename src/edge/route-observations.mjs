import {fingerprint} from '../decision/snapshot';
import {sessionClose} from '../session-clock.mjs';
import {vnDateFromUnix} from '../quant/dates';
import {boardFor} from '../entry-pricing';
import {tradingCosts} from '../trading-costs';
import {fillPrice,lockedSide} from '../quant/fills';
import {computeFeatures} from '../quant/indicators';
import {playReversal} from './reversal-model.mjs';
import {continueAt,ridePolicy} from './exit-paths.mjs';

const day=b=>vnDateFromUnix(b.time);
const prefix='paper|diem2|';
export const isRouteFrame=f=>f?.version==='DIEM-2'&&f.id?.startsWith(prefix)&&f.rows?.length===1;
const stamp=(a,i)=>fingerprint(a.slice(i-59,i+1).map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume]));

// Dùng chung kho kiểm chứng với Probe. Giữ lần đầu từng mã, từng luận điểm, kể cả khi quét lại.
export function captureRoutes({data,rows,run,quotes,index,feeds,settings,stale,demo},now=Date.now()){
 const session=data?.day,cut=sessionClose(session),s=run?.snapshot;
 if(!data||data.quick||demo||stale||s?.mode!=='live'||s.runId!==run.id||s.asOf!==session||
  !(s.observedAt>=cut&&s.observedAt<=now)||session!==vnDateFromUnix(now/1000)||!index?.length||
  day(index.at(-1))!==session||data.issues.some(t=>t.includes('Error')))return [];
 const valid=(f,basis)=>f?.priceBasis===basis&&f.sessionDate===session&&f.fetchedAt>=cut&&f.fetchedAt<=now&&
  !/demo/i.test(f.source)&&f.candles?.length&&day(f.candles.at(-1))===session;
 if(!valid(feeds.VNINDEX,'INDEX_RAW'))return [];
 const byCode=new Map(quotes.map(q=>[q.symbol,q.sessions]));
 const records=new Map(run.records.filter(r=>r.runId===run.id).map(r=>[r.symbol,r]));
 const frames=[];
 for(const r of rows){
  const {symbol,best:p}=r,a=byCode.get(symbol),feed=feeds[symbol],actual=records.get(symbol);
  if(!r.active||!valid(feed,'ADJUSTED_OHLC')||feed.unit!=='VND'||!a||a.length<61||day(a.at(-1))!==session||
    a.at(-1).close!==r.price||feed.candles.at(-1).close!==r.price||actual?.price!==r.price)continue;
  const {buyFee,sellFee,sellTax,slippage,planMode,probeMinRR}=settings;
  const cfg={buyFee,sellFee,sellTax,slippage,probeMinRR,planMode,pricingProfiles:{PROBE:settings.pricingProfiles?.PROBE},
   defaultExchange:boardFor(settings,symbol,session)};
  const add=(kind,detail)=>frames.push({id:prefix+session+'|'+symbol+'|'+kind,day:session,decision:run.id,observedAt:now,version:'DIEM-2',
   rows:[{symbol,kind,phase:data.phase,stage:r.stage.key,status:actual.finalStatus,price:r.price,
    stamp:stamp(a,a.length-1),benchmark:stamp(index,index.length-1),cfg,...detail}]});
  if(p?.eligible&&(!p.delayed&&p.method!=='confirm'||p.delayed&&p.method==='confirm')){
   const {family,zone,stop,target,shares,board,eligible}=p;
   add('T+',{plan:{family,zone,stop,target,shares,board,eligible},method:p.method,term:p.term??10,
    tested:!!r.trigger,touch:p.touch,origin:p.origin??session});
  }
  // Gộp các xác nhận của một đợt khi chúng trùng phiên và cùng mức giá.
  const signals=r.rebound??[],shock=signals[0]?.normal;
  if(shock?.eligible)add('Hồi',{plan:shock,method:'pullback',term:10,signals:signals.map(t=>t.key),
   origin:signals[0].origin,touch:r.price>=shock.zone.low&&r.price<=shock.zone.high});
  if(r.holdNow)add('Hold',{zone:r.hold.zone,stop:r.hold.stop,term:60});
 }
 return frames;
}

function followHold(row,a,i){
 const j=i+1,b=a[j],s=row.cfg;
 if(!b)return {state:'new'};
 const board=boardFor(s,row.symbol,day(b)),c=tradingCosts(s);
 if(b.open<row.zone.low||b.open>row.zone.high||lockedSide(b,a[i].close,board,'BUY'))return {state:'miss',reason:'Ngoài vùng hoặc không khớp'};
 const debit=fillPrice(b.open,'BUY',c.slip,board)*(1+c.buyFeeRate);
 let lost=false;
 for(let k=j+1;k<a.length;k++){
  if(a[k-1].close<row.stop)lost=true;
  const venue=boardFor(s,row.symbol,day(a[k]));
  if(k-j<3||!lost&&k-j<60||lockedSide(a[k],a[k-1].close,venue,'SELL'))continue;
  const credit=fillPrice(a[k].open,'SELL',c.slip,venue)*(1-c.sellFeeRate);
  return {state:'done',entry:day(b),exit:day(a[k]),reason:lost?'Mất hỗ trợ':'Đủ 60 phiên',net:100*(credit/debit-1)};
 }
 return {state:'open',entry:day(b),reason:lost?'Chờ bán sau mất hỗ trợ':'Đang giữ'};
}

// Không chấm lại với tham số, giá điều chỉnh hoặc lịch mới khác bản đã biết.
export function settleRoute(frame,q,index){
 const r=frame.rows[0],a=q?.sessions;
 const missing=reason=>({state:'missing',reason});
 if(!isRouteFrame(frame)||!r.cfg||r.symbol!==q?.symbol||!a?.length||!index.length)return missing('Thiếu lịch sử cùng mã');
 const i=a.findIndex(b=>day(b)===frame.day),off=index.length-a.length;
 if(i<59||off<0||stamp(a,i)!==r.stamp||stamp(index,i+off)!==r.benchmark||
    a.slice(i).some((b,k)=>day(b)!==day(index[i+off+k])))return missing('Giá hoặc lịch đã đổi');
 if(r.kind==='Hold')return followHold(r,a,i);
 if(!r.plan?.eligible||!r.plan.zone)return missing('Thiếu kế hoạch gốc');
 const d={a,off},retest=r.method==='pullback';
 const sim=(h,policy=null)=>playReversal(r.plan,d,i,index,r.symbol,r.cfg,retest,h,policy);
 const chosen=sim(r.term);
 if(!['done','open'].includes(chosen.state))return chosen;
 const base=r.term===10?chosen:sim(10);
 if(a.length<i+11)return {...chosen,base};
 d.f=computeFeatures(a);
 const ride=sim(10,ridePolicy);
 const next=a.length===i+11&&base.state==='open'&&!base.breach&&continueAt(d,i+10,index,base.priceIn);
 return {...chosen,base,ride,next,delta:base.state==='done'&&ride.state==='done'?ride.net-base.net:null};
}

export function reviewFrames(frames,quotes,index){
 const prices=new Map(quotes.map(q=>[q.symbol,q]));
 return frames.filter(isRouteFrame).filter(f=>f.day<=day(index.at(-1))).sort((a,b)=>b.day.localeCompare(a.day))
  .map(frame=>({id:frame.id,day:frame.day,...frame.rows[0],result:settleRoute(frame,prices.get(frame.rows[0].symbol),index)}));
}
