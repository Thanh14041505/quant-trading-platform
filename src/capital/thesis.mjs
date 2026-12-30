import {median,classifyForm} from '../hold/engine.mjs';
import {cycleAssessment,livePolicy} from '../hold/sector-evidence.mjs';
import {released} from '../hold/publication.mjs';
import {valuationWindows} from '../hold/history.mjs';
import {isFundFresh,atRatioDate,alignedValuation} from '../hold/fresh.mjs';
import {validPacket} from '../hold/calendar-packet';
import {dividendRead,usableQuote} from '../hold/dividends.mjs';
import {closedFrameSeries} from '../hold/technical.mjs';
import {volumeLevels} from '../edge/signals.mjs';

export const styles=['Chất lượng tăng trưởng','Giá trị','Cổ tức ổn định','Phục hồi chu kỳ','Chất lượng về hỗ trợ'];
export function periods(list,day){
 const eligible=list.filter(p=>released(p,day)).sort((a,b)=>b.date.localeCompare(a.date));
 return eligible.map(p=>{
  const v={...p.values};
  for(const field of p.conflicts??[])delete v[field];
  if(!p.conflicts?.includes('roe'))v.roe??=v.roe4;
  if(!p.conflicts?.includes('roa'))v.roa??=v.roa4;
  return {date:p.date,...v};
 });
}

export function valuation(b,feed,day,policy,quarters,margin){
 const metric=policy?.metric,r=b?.ratios?.[metric],date=r?.date;
 if(!['pe','pb'].includes(metric)||!(r?.value>0)||!isFundFresh(date,day))return null;
 const quote=atRatioDate(b,feed,day,metric)?.quote;
 if(!usableQuote(quote,day)||date!==quote.date||!alignedValuation(feed,day,date,quote.price))return null;
 const saved=b.history?.[metric],ref=b.referenceStats?.[metric];
 const windows=saved&&!saved.truncated&&!saved.error&&saved.asOf===date?valuationWindows(saved,b.symbol,metric,r.value,date):null;
 const stats=windows?.[5]?.ready?windows[5]:windows?.[3]?.ready?windows[3]:ref;
 if(!stats?.ready||stats.asOf!==date||stats===ref&&stats.current!==r.value||
   ![stats.p25,stats.median,stats.p75].every(n=>n>0))return null;
 // Không dùng EPS đỉnh chu kỳ hay tự suy BVPS từ nến điều chỉnh.
 const bv=b.ratios.bvps,eps=quarters.slice(0,12).map(p=>p.eps).filter(Number.isFinite);
 const base=metric==='pb'?(bv?.date===date?bv.value:null):
  eps.length>=4&&quarters[0]?.eps>0?Math.min(quarters[0].eps,median(eps)):null;
 if(!(base>0)||!(margin>=0&&margin<=80))return null;
 const prices=[stats.p25,stats.median,stats.p75].map(x=>base*x);
 return {metric,date,base,prices,cap:prices[1]*(1-margin/100),years:stats.years,n:stats.n};
}

export function structure(a){
 const levels=[],ranges=[];
 const add=(name,price)=>{if(price>0&&Number.isFinite(price))levels.push({name,price});};
 for(const [name,bars] of [['D',a],['W',closedFrameSeries(a,'W').bars],['M',closedFrameSeries(a,'M').bars]]){
  for(const n of name==='D'?[50,200]:[20,50])if(bars.length>=n)add(name+' MA'+n,bars.slice(-n).reduce((v,b)=>v+b.close,0)/n);
  // Đáy cần hai nến sau nó xác nhận. Không vẽ pivot chưa xác nhận.
  for(let i=bars.length-3;i>=2;i--){
   if(bars.slice(i-2,i+3).every(b=>b.low>=bars[i].low)){add(name+' đáy xác nhận',bars[i].low);break;}
  }
 }
 for(const n of [252,504,756]){
  if(a.length<n)continue;
  const part=a.slice(-n),low=Math.min(...part.map(x=>x.low)),high=Math.max(...part.map(x=>x.high));
  ranges.push({n,low,high,position:high>low?100*(a.at(-1).close-low)/(high-low):null});
  add('VWAP từ đáy '+n,volumeLevels(part).anchor);
 }
 return {levels,ranges};
}

export function dividendSafety(income,q,financial,target){
 const recurring=income?.cash12>0?income.cash12-(income.special12??0):null;
 if(!(recurring>0&&target>0))return null;
 const payout=q?.eps>0?100*recurring/q.eps:null;
 const cover=!financial&&q?.profit>0&&Number.isFinite(q.cfoTTM)&&q.revenue>0?q.cfoTTM*q.revenue/q.profit:null;
 const caution=!income.recurring||income.yieldPct>=10||income.special12>0||income.warnings?.length>0||payout==null||
   payout>90||!financial&&!(cover>=payout/100);
 return {recurring,payout,cover,caution,prices:[1,.75,.5].map(x=>recurring*x*100/target)};
}

export function thesis({q,record,b,packet,feed,day,margin,target,extended}){
 const {symbol,industry,price}=q;
 const form=classifyForm(b,{name:industry}),policy=livePolicy(symbol,industry,form);
 const series=periods(extended??b?.fiscalPeriods??(b?.fiscalDetails?[b.fiscalDetails]:[]),day);
 const latest=series[0],financial=['BANK','INSURANCE','SECURITIES'].includes(form);
 const verified=record?.evidence?.session===day&&record.evidence.quality===true;
 const cycle=b?cycleAssessment(policy,b,day):null;
 const income=validPacket(packet,day)&&packet.quote?.date===day?dividendRead(packet.rows,symbol,packet.quote,day):null;
 const safe=dividendSafety(income,latest,financial,target);
 const fresh=!!latest&&latest.date===b?.fiscalDate&&Date.parse(day)-Date.parse(latest.date)<=200*864e5;
 const fair=fresh?valuation(b,feed,day,policy,series,margin):null;
 const study=record?.study,band=study?.reference;
 const quality=verified&&fresh&&!b.partial&&(!cycle||cycle.ready);
 const group=[];
 if(quality){
  if(latest.profitGrowth>0&&(financial?latest.roe>0:latest.revenueGrowth>0)&&study?.momentum>0)group.push(styles[0]);
  if(fair&&price<=fair.cap)group.push(styles[1]);
  if(safe&&!safe.caution&&income.yieldPct>=target)group.push(styles[2]);
  if(cycle?.ready)group.push(styles[3]);
  if(band&&study.weekHeld&&study.monthHeld&&study.holding&&price>=band[0]&&price<=band[1])group.push(styles[4]);
 }
 return {symbol,price,series,fair,group,quality,cycle,income,safe,financial,policyId:policy?.id,policy:policy?.name,study};
}

export function tranches(t,plan,budget){
 const holds=[];
 if(!t.quality)holds.push('Thiếu xác nhận chất lượng hoặc báo cáo mới');
 if(!t.fair||t.price>t.fair.cap)holds.push('Chưa đạt biên an toàn theo kịch bản');
 if(plan?.tier!=='GOM'||!plan.zone||t.price<plan.zone[0]||t.price>plan.zone[1])holds.push(plan?.reason||'Chưa có vùng gom đủ điều kiện');
 if(t.study?.incomeWarning||t.safe?.caution||t.income?.yieldPct>=10||t.income?.special12>0)holds.push('Rà soát cổ tức và nguồn chi trả');
 if(!(budget>0))holds.push('Chưa có ngân sách');
 const price=plan?.zone&&t.fair?Math.min(plan.zone[1],t.fair.cap):0;
 return {holds,parts:['Vào vùng, giữ đáy','Tuần sau xác nhận lại hỗ trợ','Báo cáo mới giữ chất lượng'].map((when,i)=>{
  const cash=budget*[.3,.3,.4][i];
  return {when,cash,lots:price>0?Math.floor(cash/(100*price)):0};
 })};
}
