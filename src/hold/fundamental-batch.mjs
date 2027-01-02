import {archiveFiscal} from './point-in-time.mjs';
import {publicationOf,released} from './publication.mjs';
import {DAILY_FIELDS,FISCAL_FIELDS,METRICS,today,isIsoDay} from './catalog.mjs';
import {historyStats,valuationWindows} from './history.mjs';
import {evidence,pages,ratioRead,syncFundamentals} from './client.mjs';
import {readRecord,writeRecord} from './storage.mjs';
import {livePolicy} from './sector-evidence.mjs';
import {classifyForm} from './engine.mjs';
import {atRatioDate} from './fresh.mjs';
import {needsCloseRefresh} from '../session-clock.mjs';

const empty={rows:[],responses:[],truncated:false};
const coreQuarter=['eps','roe','roa','roe4','roa4','profit'].map(k=>METRICS[k][0]);
const fatal=(err,options)=>options.signal?.aborted||[401,403,429].includes(err.status);

async function batch(input,options){
  try{
    const result=await pages(input,{...options,retryRateLimit:true},3);
    if(result.truncated)throw Error('Thiếu trang dữ liệu.');
    return result;
  }catch(err){
    // Tải nền phải dừng ngay khi nguồn hỏng để không ghi dữ liệu khuyết đè bản đang dùng.
    if(options.background||fatal(err,options))throw err;
    if(err.status===400&&/action không hợp lệ/i.test(err.message))throw err;
    return {...empty,truncated:true,error:err.message};
  }
}

function scannerQuote(feed,day){
  if(!feed||feed.source!=='VNDirect'||feed.activity?.source!=='VNDirect stock_prices'||
    feed.sessionDate!==day||needsCloseRefresh(feed,Date.now())||!Number.isFinite(feed.fetchedAt)||
    Date.now()<feed.fetchedAt||Date.now()-feed.fetchedAt>6*3600000)return null;
  const raw=feed.activity.rows?.find(r=>r.date===day);
  if(!(raw?.rawCloseVnd>0))return null;
  return {date:day,price:raw.rawCloseVnd,unit:'VND',basis:'UNADJUSTED_CLOSE',raw,source:'VNDirect stock_prices',fetchedAt:feed.fetchedAt};
}

export function quarterlyPeriods(rows){
  const dates=new Map();
  for(const r of rows){
    if(!dates.has(r.reportDate))dates.set(r.reportDate,[]);
    dates.get(r.reportDate).push(r);
  }
  return [...dates].sort(([a],[b])=>b.localeCompare(a))
    .filter(([,items])=>items.some(r=>coreQuarter.includes(r.ratioCode)))
    .map(([date,items])=>{
      const values={},conflicts=[];
      for(const field of FISCAL_FIELDS){
        const hits=items.filter(r=>r.ratioCode===METRICS[field][0]);
        if(new Set(hits.map(r=>r.value)).size>1)conflicts.push(field);
        else if(hits.length)values[field]=hits[0].value;
      }
      return {date,values,conflicts,publicationDate:publicationOf(items)};
    });
}

// Giữ dãy ngày và hệ số gọn để kiểm tra các lần hồi cũ, không thay lịch sử biểu đồ.
export function referenceSeries(rows,symbol,metric){
 const own=rows.filter(r=>r.code===symbol&&r.ratioCode===METRICS[metric][0]&&isIsoDay(r.reportDate)&&Number.isFinite(r.value));
 return {symbol,metric,series:{dates:own.map(r=>r.reportDate),values:own.map(r=>r.value)}};
}
async function references(bundles,membership,asOf,options){
  for(const metric of ['pe','pb']){
    const group=bundles.filter(b=>{
      const industry=membership[b.symbol];
      const policy=livePolicy(b.symbol,industry?.name,classifyForm(b,industry));
      const ref=b.referenceStats?.[metric],current=b.ratios[metric];
      const saved=b.history?.[metric];
      if(policy?.metric===metric&&current?.value>0&&saved?.asOf===current.date&&!saved.truncated&&!saved.error&&
        valuationWindows(saved,b.symbol,metric,current.value,current.date)[3].ready)return false;
      const age=Date.now()-ref?.fetchedAt;
      if(ref?.ready&&ref.asOf===current?.date&&ref.current===current?.value&&age>=0&&age<6*3600000)return false;
      if(policy?.metric!==metric||!(current?.value>0))return false;
      // P/E, P/B có thể về chậm. Tìm giá gốc cùng ngày hệ số như màn Hold
      // để tải phân phối tham chiếu, vẫn giữ giá mới nhất cho các màn khác.
      const feed=options.feeds?.[b.symbol];
      const aligned=Array.isArray(feed?.activity?.rows)?
        atRatioDate(b,feed,options.priceDay??asOf,metric):b;
      return !!current.date&&current.date===aligned.quote?.date;
    });
    for(let i=0;i<group.length;i+=10){
      const part=group.slice(i,i+10);
      const result=await batch({action:'fundamentals',group:metric,asOf,symbols:part.map(b=>b.symbol).join(',')},{...options,persist:false});
      for(const bundle of part){
        const current=bundle.ratios[metric];
        if(result.error){bundle.warnings.push(metric+' · '+result.error);continue;}
        const own=result.rows.filter(r=>r.code===bundle.symbol);
        const stats=historyStats(own,bundle.symbol,metric,current.value,3,current.date);
        bundle.entryReference=referenceSeries(own,bundle.symbol,metric);
        bundle.referenceStats={[metric]:{...stats,current:current.value,sourceUrl:result.responses[0]?.sourceUrl,
          fetchedAt:result.responses[0]?.fetchedAt}};
      }
    }
  }
}

/** @param {string[]} symbols
 * @param {Record<string,any>} existing
 * @param {{signal?:AbortSignal,apiKey?:string,feeds?:Record<string,any>,background?:boolean,priceDay?:string,membership?:Record<string,any>}} options
 * @param {(done:number,total:number,companies:Record<string,any>)=>void} [onProgress]
 */
export async function syncFundamentalBoard(symbols,existing,options,onProgress=()=>{}){
  const out={...existing},asOf=today(),ids=[...new Set(symbols)],membership=options.membership??{};
  // VNDirect có thể đã tạo dòng giá sáng nay khi VNINDEX mới chốt phiên hôm qua.
  // Ngày kiểm tra nguồn vẫn là hôm nay. Chỉ ghép giá và tỷ số có sẵn tới phiên đã đóng.
  const priceDay=options.priceDay??asOf;
  if(!isIsoDay(priceDay)||priceDay>asOf)throw Error('Phiên chốt giá không hợp lệ.');
  const asOfPrice=Date.parse(asOf)-Date.parse(priceDay)<=10*864e5?priceDay:asOf;
  for(let offset=0;offset<ids.length;offset+=20){
    options.signal?.throwIfAborted();
    const group=ids.slice(offset,offset+20),codes=group.join(',');
    let daily;
    try{daily=await batch({action:'fundamentals',group:'daily',symbols:codes,asOf:asOfPrice},options);}
    catch(e){
      if(!options.background&&offset===0&&e.status===400&&/action không hợp lệ/i.test(e.message))
        return syncFundamentals(ids,existing,{...options,retryRateLimit:true},onProgress);
      throw e;
    }
    daily={...daily,rows:daily.rows.filter(r=>r.reportDate<=priceDay)};
    const quarter=await batch({action:'fundamentals',group:'quarter',symbols:codes,asOf},options);
    const profiles=await batch({action:'profiles',symbols:codes},options);
    const reused=new Map(group.map(s=>{
      const day=daily.rows.filter(r=>r.code===s).map(r=>r.reportDate).sort().at(-1);
      return [s,scannerQuote(options.feeds?.[s],day)];
    }));
    const missing=group.filter(s=>!reused.get(s));
    const packet=missing.length?await batch({action:'quote',asOf:asOfPrice,symbols:missing.join(',')},options):empty;
    const quotes={...packet,rows:packet.rows.filter(r=>r.date<=priceDay)};
    const bundles=[];
    for(const symbol of group){
      const old=out[symbol]??await readRecord('company:'+symbol);
      const warnings=[daily,quarter,profiles,...(reused.get(symbol)?[]:[quotes])].flatMap(b=>b.error?[b.error]:[]);
      const quarterRows=quarter.rows.filter(r=>r.code===symbol);
      const periods=quarterlyPeriods(quarterRows);
      const cutoff=reused.get(symbol)?.date??quotes.rows.filter(r=>r.code===symbol).map(r=>r.date).sort().at(-1)??priceDay;
      const eligible=periods.find(p=>released(p,cutoff));
      const fiscalDate=eligible?.date??null;
      if(periods.length&&eligible!==periods[0])warnings.push('Kỳ mới nhất chưa tới ngày được dùng. Áp dụng ngày công bố hoặc độ trễ 60 ngày.');
      const latest={...quarter,rows:quarterRows.filter(r=>r.reportDate===fiscalDate)};
      const ratios={},ratioAudit={},provenance={daily:{},quarter:evidence(quarter.responses,symbol),
        profile:evidence(profiles.responses,symbol),quote:evidence(quotes.responses,symbol)};
      for(const key of [...DAILY_FIELDS,'eps','roe','roa']){
        const packet=DAILY_FIELDS.includes(key)?daily:latest;
        const preferred=ratioRead(packet,symbol,key),attempts=[preferred.audit];
        let item=preferred.item;
        if(!item&&(key==='roe'||key==='roa')&&preferred.audit.state!=='conflict'){
          const alternate=ratioRead(packet,symbol,key+'4');
          item=alternate.item;attempts.push(alternate.audit);
        }
        ratios[key]=item;ratioAudit[key]={attempts,state:item?'found':attempts.at(-1).state};
        provenance.daily[key]=packet===latest?provenance.quarter:evidence(daily.responses,symbol);
        if(packet.error&&old?.ratios?.[key]){
          ratios[key]=old.ratios[key];ratioAudit[key].state='retained';
          provenance.daily[key]=old.provenance?.daily?.[key]??[];
        }
      }
      const quoteRows=quotes.rows.filter(r=>r.code===symbol).sort((a,b)=>b.date.localeCompare(a.date));
      const raw=quoteRows[0];
      const agrees=raw&&quoteRows.every(r=>r.date!==raw.date||r.close===raw.close);
      const quote=reused.get(symbol)??(agrees?{date:raw.date,price:raw.close*1000,unit:'VND',basis:'UNADJUSTED_CLOSE',raw}
        :quotes.error?old?.quote:null);
      if(reused.get(symbol))provenance.quote=[{source:quote.source,fetchedAt:quote.fetchedAt,usedRows:[quote.raw]}];
      const matches=profiles.rows.filter(r=>r.code===symbol);
      const profile=matches.length===1?matches[0]:profiles.error?old?.profile:null;
      const fiscalDetails=eligible?{schema:2,...eligible,provenance:provenance.quarter}:quarter.error?old?.fiscalDetails:null;
      // HTTP 200 vẫn có thể thiếu một mã hoặc trả trang rỗng.
      if(options.background&&old&&(
        (old.quote?.date&&old.quote.date<=priceDay&&(!quote||quote.date<old.quote.date))||
        (old.fiscalDate&&(!fiscalDate||fiscalDate<old.fiscalDate))||
        (old.ratios?.pb&&!ratios.pb)||(old.ratios?.pe&&!ratios.pe)
      )){
        out[symbol]=old;
        continue;
      }
      bundles.push({...old,schema:1,batchVersion:2,industryName:membership[symbol]?.name??null,symbol,profile,quote,asOf,ratios,ratioAudit,provenance:{...provenance,seed:provenance.quarter},
        fiscalDate:fiscalDate??fiscalDetails?.date??null,fiscalDetails,fiscalPeriods:quarter.error?old?.fiscalPeriods:periods,
        fetchedAt:Date.now(),pointInTime:false,warnings,partial:Boolean(quarter.error||daily.error||(!reused.get(symbol)&&quotes.error))});
    }
    await references(bundles,membership,asOf,options);
    options.signal?.throwIfAborted();
    for(const b of bundles){
      try{await archiveFiscal(b);}
      catch(error){b.warnings.push('Chưa lưu được revision cơ bản PIT: '+String(error));}
      out[b.symbol]=b;
    }
    await Promise.all(bundles.map(b=>writeRecord('company:'+b.symbol,b)));
    onProgress(offset+group.length,ids.length,{...out});
  }
  return out;
}
