import {atRatioDate,alignedValuation} from './fresh.mjs';
import {released} from './publication.mjs';
import {livePolicy,sectorEvidence} from './sector-evidence.mjs';
import {smcSwingPercent} from '../quant/smc-config';
import {vnDateFromUnix} from '../quant/dates';
import {holdFrameAnalysis,holdPlan} from './technical.mjs';
import {METRICS,isIsoDay,today} from './catalog.mjs';
import {valuationWindows} from './history.mjs';
export {cleanHistory,historyStats} from './history.mjs';
export const median=a=>{const x=a.filter(Number.isFinite).sort((a,b)=>a-b);return x.length?(x[Math.floor((x.length-1)/2)]+x[Math.ceil((x.length-1)/2)])/2:null;};
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
export const lagDays=(date,asOf=today())=>isIsoDay(date)?(Date.parse(asOf+'T12:00:00Z')-Date.parse(date+'T12:00:00Z'))/86400000:Infinity;
export function metricValue(bundle,key,asOf=today()) {
 const m=bundle?.ratios?.[key];
 if(!m||!Number.isFinite(m.value))return null;
 const daily=METRICS[key]?.[3]==='daily';
 const period=bundle.fiscalDetails?.date===m.date?bundle.fiscalDetails:null;
 const publicationDate=m.publicationDate??period?.publicationDate;
 if(!daily&&!released({...m,publicationDate},asOf))return null;
 const lag=lagDays(m.date,asOf);
 return lag>=0&&lag<=(daily?10:200)?m.value:null;
}
export function classifyForm(bundle,industry){if(bundle?.statementForm){if(bundle.statementForm==='BANK')return 'BANK';if(bundle.statementForm==='SECURITIES')return 'SECURITIES';if(bundle.statementForm.includes('INSURANCE'))return 'INSURANCE';if(bundle.statementForm==='NON_FINANCE')return 'NON_FINANCE';}const names=(industry?.name||'')+' '+(bundle?.profile?.vnName||'');if(/ngân hàng|banks/i.test(names))return 'BANK';if(/chứng khoán|securities/i.test(names))return 'SECURITIES';if(/bảo hiểm|insurance/i.test(names))return 'INSURANCE';return industry?'NON_FINANCE':'UNKNOWN';}
export {industryMembership} from './industry-catalog.mjs';
export function valuation(bundle,peers=[],asOf=today()){
 const pe=metricValue(bundle,'pe',asOf),pb=metricValue(bundle,'pb',asOf),eps=metricValue(bundle,'eps',asOf),bvps=metricValue(bundle,'bvps',asOf),price=bundle?.quote&&lagDays(bundle.quote.date,asOf)>=0&&lagDays(bundle.quote.date,asOf)<=10?bundle.quote.price:null;
 const stats={};
 for(const metric of ['pe','pb']){
  const date=bundle.ratios?.[metric]?.date,cutoff=isIsoDay(date)&&date<=asOf?date:asOf;
  const current=metric==='pe'?pe:pb;
  stats[metric]=valuationWindows(bundle.history?.[metric],bundle.symbol,metric,current,cutoff);
  const batch=bundle.referenceStats?.[metric];
  if(!stats[metric][3].ready&&batch?.ready&&batch.asOf===cutoff&&batch.current===current&&current>0)stats[metric][3]=batch;
 }
 const multiples=k=>peers.filter(p=>p.symbol!==bundle.symbol&&p.quote?.date===bundle.quote?.date&&p.ratios?.[k]?.date===bundle.quote?.date&&!p.partial)
  .map(b=>metricValue(b,k,asOf)).filter(v=>v>0);
 const pePeer=multiples('pe'),pbPeer=multiples('pb');
 const consistency=(multiple,denominator,key)=>{const q=bundle.quote,m=bundle.ratios?.[key],ok=price>0&&multiple>0&&denominator>0&&q?.date===m?.date;const calculated=price>0&&denominator>0?price/denominator:null,error=ok?Math.abs(calculated/multiple-1):null;return {ready:ok&&error<=.03,calculated,error,reason:!ok?'Thiếu giá/multiple cùng ngày hoặc mẫu số dương.':error>.03?'Giá / EPS hoặc BVPS lệch >3% so với multiple provider: khóa tự tính và giá hợp lý.':'Khớp trong dung sai 3%; là kiểm tra số học, không chứng minh chất lượng BCTC.'};};
 const peCheck=consistency(pe,eps,'pe'),pbCheck=consistency(pb,bvps,'pb'),ranges=[];
 for(const [m,denom,check] of [['pe',eps,peCheck],['pb',bvps,pbCheck]]){
  const ref=stats[m][5].ready?stats[m][5]:stats[m][3].ready?stats[m][3]:null;
  if(ref&&check.ready)ranges.push({method:m==='pe'?'EPS × P/E lịch sử':'BVPS × P/B lịch sử',low:denom*ref.p25,mid:denom*ref.median,high:denom*ref.p75,reference:`${ref.years} năm · ${ref.n} mẫu · P25/median/P75`,uncertainty:'Dải kịch bản multiple, không phải khoảng tin cậy hay giá mục tiêu chắc chắn.'});
 }
 return {pe,pb,eps,bvps,price,stats,peCheck,pbCheck,ranges,peerPE:pePeer.length>=3?median(pePeer):null,peerPB:pbPeer.length>=3?median(pbPeer):null,peerN:{pe:pePeer.length,pb:pbPeer.length},peerCaution:'Median các multiple dương từng mã, không phải P/E ngành tổng vốn hóa / tổng lợi nhuận.'};
}
const ma=(c,p,i=c.length-1)=>i>=p-1?c.slice(i-p+1,i+1).reduce((s,b)=>s+b.close,0)/p:null;
const day=b=>vnDateFromUnix(b.time);
export function technicalHold(feed,benchmark,benchmarkMap=null,asOfDate=today(),config={}){
 const c=feed?.candles||[],i=c.length-1;if(i<0)return {score:null,coverage:0,reasons:['Chưa có OHLCV'],asOf:null};const b=c[i],asOf=day(b);if(lagDays(asOf,asOfDate)>10||lagDays(asOf,asOfDate)<0)return {score:null,coverage:0,reasons:['OHLCV quá cũ / ở tương lai'],asOf:null};
 const m50=ma(c,50),m100=ma(c,100),m200=ma(c,200),r=n=>i>=n?(b.close/c[i-n].close-1)*100:null,returns={5:r(5),20:r(20),60:r(60)},bm=benchmarkMap||new Map((benchmark?.candles||[]).map(b=>[day(b),b.close]));
 const rs= i>=60&&bm.get(asOf)>0&&bm.get(day(c[i-60]))>0?((b.close/c[i-60].close)/(bm.get(asOf)/bm.get(day(c[i-60])))-1)*100:null;
 const oldClose=i>=65?c[i-5].close:null,oldBase=i>=65?c[i-65].close:null,oldBenchmark=i>=65?bm.get(day(c[i-5])):null,oldBenchmarkBase=i>=65?bm.get(day(c[i-65])):null;
 const rsPrior5=oldClose>0&&oldBase>0&&oldBenchmark>0&&oldBenchmarkBase>0?(oldClose/oldBase/(oldBenchmark/oldBenchmarkBase)-1)*100:null;
 const marketCalendar=(benchmark?.candles||[]).slice(-66).map(day),stockCalendar=c.slice(-66).map(day),common66=marketCalendar.length===66&&stockCalendar.length===66&&marketCalendar.every((d,j)=>d===stockCalendar[j]);
 const rsChange5=common66&&rs!=null&&rsPrior5!=null?rs-rsPrior5:null;
 const avgVol=i>=19?c.slice(-20).reduce((s,b)=>s+b.volume,0)/20:null,rvol=avgVol>0?b.volume/avgVol:null,high=i>=249?Math.max(...c.slice(-250).map(b=>b.high)):null,dd=high?(b.close/high-1)*100:null;
 let up=0,down=0;for(let j=Math.max(1,c.length-20);j<c.length;j++){const value=c[j].close*c[j].volume;if(c[j].close>c[j-1].close)up+=value;else if(c[j].close<c[j-1].close)down+=value;}const flow=up+down?(up-down)/(up+down):null;
 const terms=[['Trên MA50',m50!=null?b.close>m50:null,15],['Trên MA100',m100!=null?b.close>m100:null,15],['Trên MA200',m200!=null?b.close>m200:null,20],['MA50 > MA200',m50!=null&&m200!=null?m50>m200:null,15],['RS60 vượt VNINDEX',rs!=null?rs>0:null,15],['Momentum20 dương',returns[20]!=null?returns[20]>0:null,10],['Drawdown 250D tốt hơn −20%',dd!=null?dd> -20:null,5],['Áp lực giá-volume20 dương',flow!=null?flow>0:null,5]];
 const htf=holdFrameAnalysis(c,config,feed.fetchedAt);return {...htf,ma50:m50,ma100:m100,ma200:m200,price:b.close,returns,rs60:rs,rs60Prior5:rsPrior5,rsChange5,rvol,drawdown:dd,flow,asOf,above50:m50!=null?b.close>m50:null,above100:m100!=null?b.close>m100:null,above200:m200!=null?b.close>m200:null,reasons:terms.filter(x=>x[1]!==true).map(x=>x[0]+(x[1]==null?' · thiếu dữ liệu':' · chưa đạt')),spark:c.slice(-20).map(b=>b.close)};
}
export function fundamentalScore(bundle,v,form,asOf=today()){
 const get=k=>metricValue(bundle,k,asOf),financial=['BANK','SECURITIES','INSURANCE'].includes(form);
 const reference=m=>{const h=v.stats[m][5].ready?v.stats[m][5]:v.stats[m][3].ready?v.stats[m][3]:null;return h?.median>0&&v[m]>0?v[m]<=h.median:v[m]>0&&v[m==='pe'?'peerPE':'peerPB']>0?v[m]<=v[m==='pe'?'peerPE':'peerPB']:null;};
 const items=[['EPS TTM dương',get('eps')!=null?get('eps')>0:null,10],['BVPS dương',get('bvps')!=null?get('bvps')>0:null,10],['ROE ≥15%',get('roe')!=null?get('roe')>=.15:null,25],['ROA ≥ ngưỡng tham chiếu',get('roa')!=null?get('roa')>=(financial?.01:.05):null,15],['P/E dưới median lịch sử / peers',get('pe')!=null&&get('pe')<=0?false:reference('pe'),20],['P/B dưới median lịch sử / peers',get('pb')!=null&&get('pb')<=0?false:reference('pb'),20]];
 const coverage=items.filter(x=>x[1]!=null).reduce((s,x)=>s+x[2],0),points=items.filter(x=>x[1]===true).reduce((s,x)=>s+x[2],0),warnings=[];
 if(!v.peCheck.ready&&get('eps')>0&&v.pe>0)warnings.push('P/E và EPS chưa khớp cơ sở; vùng giá EPS bị khóa.');
 if(get('eps')!=null&&get('eps')<=0)warnings.push('EPS không dương: không kết luận P/E thấp là rẻ.');
 if(get('bvps')!=null&&get('bvps')<=0)warnings.push('BVPS không dương: không dùng P/B để định giá.');
 return {score:coverage>=60?points:null,coverage,items,warnings,provisional:false,scope:'Sáu chỉ số; không thẩm định BCTC, nợ vay hoặc rủi ro nghiệp vụ.',missing:items.filter(x=>x[1]==null).map(x=>x[0]),roe:get('roe'),roa:get('roa')};
}
export function sectorBoard(records,asOf=today()){
 const buckets=new Map();for(const r of records){if(!r.industry)continue;const id=r.industry.id;const b=buckets.get(id)||{id,name:r.industry.name,taxonomy:r.industry.taxonomy,members:[]};b.members.push(r);buckets.set(id,b);}
 const latest=[...records.map(r=>r.tech.asOf).filter(Boolean)].sort().at(-1);const out=[];
 for(const group of buckets.values()){
  const fresh=group.members.filter(r=>r.tech.asOf===latest),periods={};for(const n of [5,20,60]){const values=fresh.map(r=>r.tech.returns?.[n]).filter(Number.isFinite);periods[n]={value:mean(values),n:values.length};}
  const breadth={};for(const p of [50,100,200]){const values=fresh.map(r=>r.tech['above'+p]).filter(x=>x!=null);breadth[p]={value:values.length?values.filter(Boolean).length/values.length*100:null,n:values.length};}
  // MA20 is calculated from feed here, not substituted with MA50.
  const b20=fresh.filter(r=>r.feed?.candles.length>=20),above20=b20.filter(r=>r.feed.candles.at(-1).close>ma(r.feed.candles,20)).length;breadth[20]={value:b20.length?above20/b20.length*100:null,n:b20.length};
  const positives=k=>group.members.map(r=>r.val[k]).filter(v=>v>0),pe=positives('pe'),pb=positives('pb'),roe=group.members.map(r=>metricValue(r.bundle,'roe',r.bundle?.quote?.date<asOf?r.bundle.quote.date:asOf)).filter(Number.isFinite),flow=fresh.map(r=>r.tech.flow).filter(Number.isFinite);
  const trends={};for(const frame of ['W','M']){const eligible=fresh.filter(r=>r.tech.frames?.[frame]?.score!=null),scores=eligible.map(r=>r.tech.frames[frame].score),above=eligible.filter(r=>r.tech.frames[frame].above20===true).length,acc=eligible.filter(r=>r.tech.frames[frame].accumulating).length;trends[frame]={score:eligible.length>=3?mean(scores):null,n:eligible.length,coverage:eligible.length/group.members.length*100,breadth:eligible.length>=3?above/eligible.length*100:null,accumulating:acc};}const coverage=fresh.length/group.members.length*100;out.push({...group,trends,asOf:latest,priceMembers:fresh.length,coverage,periods,breadth,pe:pe.length>=3?median(pe):null,pb:pb.length>=3?median(pb):null,roe:roe.length>=3?median(roe):null,valuationN:{pe:pe.length,pb:pb.length,roe:roe.length},flow:mean(flow),momentum:coverage>=70&&fresh.length>=3?periods[60].value:null});
 }
 for(const n of [5,20,60]){const ranked=out.filter(g=>g.priceMembers>=3&&g.coverage>=70&&g.periods[n].value!=null).sort((a,b)=>b.periods[n].value-a.periods[n].value);for(const group of out){group.ranks??={};group.ranks[n]=ranked.includes(group)?ranked.indexOf(group)+1:null;}}
 const eligible=out.filter(g=>g.momentum!=null).sort((a,b)=>b.momentum-a.momentum);for(const group of out){const at=eligible.indexOf(group);group.rank=at>=0?at+1:null;const w=group.trends.W,m=group.trends.M;group.scoreBreakdown=[['Kỹ thuật W',w.coverage>=70?w.score:null,65],['Kỹ thuật M',m.coverage>=70?m.score:null,35]];group.scoreCoverage=group.scoreBreakdown.filter(x=>x[1]!=null).reduce((s,x)=>s+x[2],0);group.score=group.scoreCoverage===100?group.scoreBreakdown.reduce((s,x)=>s+x[1]*x[2]/100,0):null;group.fundLeaders=[...group.members].filter(r=>r.fund.score!=null).sort((a,b)=>b.fund.score-a.fund.score).slice(0,3).map(r=>r.symbol);group.leaders=[...group.members].filter(r=>r.tech.score!=null).sort((a,b)=>(b.tech.score??0)-(a.tech.score??0)).slice(0,3).map(r=>r.symbol);}
 return out.sort((a,b)=>(a.rank??999)-(b.rank??999)||a.name.localeCompare(b.name));
}
export const DEFAULT_WEIGHTS={fundamental:35,technical:65,sector:0};
const techCache=new WeakMap();
function cachedTechnical(feed,benchmark,benchmarkMap,asOf,config){if(!feed)return technicalHold(feed,benchmark,benchmarkMap,asOf,config);const old=techCache.get(feed);if(old&&old.benchmark===benchmark&&old.asOf===asOf&&old.swing===smcSwingPercent(config))return old.result;const result=technicalHold(feed,benchmark,benchmarkMap,asOf,config);techCache.set(feed,{benchmark,asOf,swing:smcSwingPercent(config),result});return result;}
function sectorFund(row,asOf){
 const profile=livePolicy(row.symbol,row.industry?.name,row.form);
 if(!profile)return {...row.fund,score:null,coverage:0,items:[],missing:['Ngành tích sản'],scope:'Chưa xác định ngành tích sản.'};
 const key=profile.metric,val=row.val;
 const history=[5,3].map(y=>val.stats[key][y]).find(s=>s.ready&&s.percentile!=null);
 const {signal,cycle,quality,items,failures,basis}=sectorEvidence(profile,row,asOf,history?.percentile);
 const eligible=quality&&val[key+'Check']?.ready&&alignedValuation(row.feed,row.tech.asOf,asOf,val.price)&&(!cycle||val[key]<=history?.p25);
 items.push(['Động lượng kinh doanh ngành dương',signal.m==null?null:signal.m>0,25],
  [key.toUpperCase()+(cycle?' đến P25':' dưới median lịch sử'),history?(cycle?val[key]<=history.p25:val[key]<history.median):null,25]);
 const covered=items.filter(x=>x[1]!=null),coverage=Math.round(covered.reduce((a,x)=>a+x[2],0));
 const score=covered.length===items.length?Math.round(items.reduce((a,x)=>a+(x[1]?x[2]:0),0)):null;
 return {...row.fund,score,coverage,items,missing:items.filter(x=>x[1]==null).map(x=>x[0]),scope:profile.name+' · '+profile.note,
  warnings:[...row.fund.warnings,...failures],cycle,qualityBasis:basis,
  sectorMetric:key,sectorState:!eligible&&signal.state==='Accumulation candidate'?'Chưa xác nhận':signal.state,sectorQuality:eligible};
}
export function buildHold(companies,feeds,industryMap,weights=DEFAULT_WEIGHTS,config={}){
 for(const v of Object.values(weights))if(!Number.isFinite(v)||v<0||v>100)throw Error('Trọng số cần từ 0 đến 100.');const weightTotal=Object.values(weights).reduce((s,v)=>s+v,0);if(weightTotal<=0)throw Error('Tổng trọng số phải lớn hơn 0.');
 const asOf=today(),benchmarkMap=new Map((feeds.VNINDEX?.candles||[]).map(b=>[day(b),b.close])),peerGroups=new Map();
 const dated=Object.values(companies).map(b=>{
  const sector=industryMap[b.symbol],feed=feeds[b.symbol];
  const metric=livePolicy(b.symbol,sector?.name,classifyForm(b,sector))?.metric;
  return atRatioDate(b,feed,feed?.sessionDate,metric);
 });
 for(const b of dated){const industry=industryMap[b.symbol],key=(industry?.id||'UNKNOWN')+':'+classifyForm(b,industry);const list=peerGroups.get(key)||[];list.push(b);peerGroups.set(key,list);}
 const records=dated.map(bundle=>{const symbol=bundle.symbol,industry=industryMap[symbol]||null,form=classifyForm(bundle,industry),peers=industry?peerGroups.get(industry.id+':'+form)||[]:[],
  cutoff=isIsoDay(bundle.quote?.date)&&bundle.quote.date<asOf?bundle.quote.date:asOf,
  val=valuation(bundle,peers,cutoff),tech=cachedTechnical(feeds[symbol],feeds.VNINDEX,benchmarkMap,asOf,config),fund=fundamentalScore(bundle,val,form,cutoff);const row={symbol,bundle:companies[symbol],valuationDay:bundle.quote?.date,industry,form,val,tech,fund,feed:feeds[symbol]};return {...row,fund:sectorFund(row,cutoff)};});
 const sectors=sectorBoard(records,asOf);
 for(const r of records){const sector=sectors.find(s=>s.id===r.industry?.id),pieces={fundamental:r.fund.score,technical:r.tech.score,sector:sector?.score??null};r.sectorScore=pieces.sector;const sufficient=Object.entries(weights).every(([k,w])=>w===0||pieces[k]!=null);r.score=sufficient?Object.entries(weights).reduce((s,[k,w])=>s+(pieces[k]??0)*w,0)/weightTotal:null;
  const stats=r.val.stats[r.fund.sectorMetric];
  const h=stats?.[5]?.ready?stats[5]:stats?.[3]?.ready?stats[3]:null;
  const cheap=r.fund.sectorState==='Accumulation candidate'&&r.val[r.fund.sectorMetric+'Check']?.ready;
  const expensive=h?.percentile!=null&&h.percentile>=85,acc=['W','M'].some(f=>r.tech.frames?.[f]?.accumulating);
  r.status=expensive?'Overvalued / High Risk':r.fund.score==null||r.tech.score==null?'Insufficient Data':cheap&&acc?'Undervalued & Accumulating':r.fund.sectorQuality&&r.fund.score>=75&&r.tech.score>=60?'Quality & Trend Candidate':acc?'Accumulation Watch':sector?.score>=60&&r.tech.score>=60?'Sector Leader':h?.percentile>=30&&h.percentile<=70?'Fairly Valued':'Valuation Unconfirmed';
  r.plan=holdPlan(r.tech,r.tech.price);
  // A status is a screening hypothesis. Scores do not express likelihood or a buy order.
  r.confidence=r.fund.coverage>=90&&r.tech.coverage>=90&&!r.fund.warnings.length?'Khá đủ dữ liệu trong phạm vi':'Sơ bộ / còn thiếu';r.reasons=[`Fundamental theo ngành ${r.fund.score??'N/A'} · phủ ${r.fund.coverage}%`,`Kỹ thuật W ${r.tech.frames?.W?.score??'N/A'} / M ${r.tech.frames?.M?.score??'N/A'} · chỉ nến đã đóng`,`Ngành ${sector?.name||'chưa phân ngành'} · kỹ thuật W/M ${sector?.score??'N/A'}`,r.fund.scope,...r.fund.warnings];r.changeConditions=['EPS/BVPS hoặc multiple đổi cơ sở cần tính lại định giá.','Mất MA/Kijun/Kumo, phá cấu trúc SMC hoặc phân kỳ âm trên W/M cần đánh giá lại.','Tuần thuận nhưng tháng yếu: giữ riêng từng góc nhìn, không coi điểm tổng là lệnh mua.'];
 }
 return {records:records.sort((a,b)=>(b.score??-1)-(a.score??-1)||(b.tech.score??-1)-(a.tech.score??-1)),sectors};
}
