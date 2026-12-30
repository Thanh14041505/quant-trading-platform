import {alignedValuation} from './fresh.mjs';
import {ruleText} from '../cycle/sector.mjs';
import {livePolicy,sectorEvidence} from './sector-evidence.mjs';
import {bandRead} from '../technical.ts';
import {computeTf} from '../quant/ichimoku.ts';
import {lagDays} from './engine.mjs';
import {today} from './catalog.mjs';
export const HOLD_STATUS_STYLE={
 'Undervalued & Accumulating':['green','Định giá thấp & tích lũy'],
 'Quality & Trend Candidate':['teal','Chất lượng & xu hướng'],
 'Accumulation Watch':['blue','Theo dõi tích lũy'],
 'Sector Leader':['purple','Dẫn dắt ngành'],
 'Fairly Valued':['slate','Định giá quanh tham chiếu'],
 'Overvalued / High Risk':['red','Đắt / rủi ro cao'],
 'Valuation Unconfirmed':['amber','Chưa xác nhận định giá'],
 'Insufficient Data':['slate','Thiếu dữ liệu']};
export function valuationTiming(r,config,asOf=today(),bySector=false){
 const c=r.feed?.candles||[],v=r.val||{},fund=r.fund||{},financial=['BANK','SECURITIES','INSURANCE'].includes(r.form),refs={};
 for(const k of ['pe','pb']){const h=v.stats?.[k]?.[5]?.ready?v.stats[k][5]:v.stats?.[k]?.[3]?.ready?v.stats[k][3]:null;const peer=v[k==='pe'?'peerPE':'peerPB'];refs[k]=h?.median>0?{value:h.median,source:`Lịch sử ${h.years} năm · ${h.n} mẫu`}:peer>0?{value:peer,source:`Median peers · ${v.peerN?.[k]??0} mã`}:null;}
 const policy=livePolicy(r.symbol,r.industry?.name,r.form);
 const primary=policy?.metric;
 const history=[5,3].map(y=>v.stats?.[primary]?.[y]).find(h=>h?.ready);
 const date=r.valuationDay??r.bundle?.quote?.date;
 const evidence=bySector&&policy?sectorEvidence(policy,r,date??asOf,history?.percentile):null;
 const sector=evidence?.signal;
 const cycleOk=!evidence?.cycle||v[primary]<=history?.p25;
 const ratios={pe:v.pe>0&&refs.pe?v.pe/refs.pe.value:null,pb:v.pb>0&&refs.pb?v.pb/refs.pb.value:null},quality=bySector?(evidence?.quality&&cycleOk):v.eps>0&&v.bvps>0&&fund.roe>=.15&&fund.roa>=(financial?.01:.05)&&fund.coverage>=80;
 const aligned=bySector?alignedValuation(r.feed,r.tech?.asOf,date,v.price):c.length>0&&v.price>0&&Math.abs(c.at(-1).close/v.price-1)<=.03&&lagDays(r.bundle?.quote?.date,asOf)>=0&&lagDays(r.bundle?.quote?.date,asOf)<=3;
 const valuationOk=bySector?quality&&primary&&v[primary==='pe'?'eps':'bvps']>0&&v[primary+'Check']?.ready&&ratios[primary]!=null&&ratios[primary]<=.85:quality&&(financial?v.pbCheck?.ready&&ratios.pb!=null&&ratios.pb<=.85:v.peCheck?.ready&&v.pbCheck?.ready&&ratios.pe!=null&&ratios.pb!=null&&Math.min(ratios.pe,ratios.pb)<=.85&&Math.max(ratios.pe,ratios.pb)<=1);
 const base={symbol:r.symbol,refs,ratios,quality,valuationOk:Boolean(valuationOk),signals:[],anchor:null,asOf:r.tech?.asOf||null,stage:'DATA',label:'Thiếu / lệch dữ liệu',tone:'slate',reason:c.length<60?'Cần ít nhất 60 nến.':!aligned?'Cần giá và multiple cùng ngày, trễ tối đa 2 phiên, chênh giá không quá 3%.':'Kiểm tra phiên giá và khối lượng giao dịch.'};
 const lag=lagDays(r.tech?.asOf,asOf);if(c.length<60||lag<0||lag>3||!(c.at(-1).volume>0)||!aligned)return base;
 const b=c.at(-1),prev=c.at(-2),band=bandRead(c),prior=bandRead(c.slice(0,-1)),old=bandRead(c.slice(0,-5)),ichi=computeTf(c,config),prevIchi=computeTf(c.slice(0,-1),config),cmfWindow=c.slice(-20),total=cmfWindow.reduce((s,b)=>s+b.volume,0),cmf=total>0?cmfWindow.reduce((s,b)=>s+(b.high>b.low?(2*b.close-b.high-b.low)/(b.high-b.low)*b.volume:0),0)/total:null;
 const near=x=>x>0&&b.low>=x*.98&&b.low<=x*1.02&&b.close>=x&&b.close<=x*1.02,green=b.close>b.open&&b.close>=prev.close,signals=[];
 if(band.ma20>old.ma20&&b.close>=band.ma50&&[band.ma9,band.ma20].some(near)&&green&&Number.isFinite(cmf)&&cmf>=0)signals.push('Retest MA9/20 + CMF không âm');
 if(ichi.tenkan>=ichi.kijun&&ichi.kijun>=prevIchi.kijun&&[ichi.tenkan,ichi.kijun].some(near)&&green&&Number.isFinite(cmf)&&cmf>=0)signals.push('Giữ Tenkan/Kijun + CMF không âm');
 if(prior.squeeze&&band.upper>0&&b.close>band.upper&&green&&b.volume>=c.slice(-21,-1).reduce((s,b)=>s+b.volume,0)/20*1.2)signals.push('BB bung sau nén + volume≥1.2×');
 const weak=(band.ma9!=null&&band.ma20!=null&&b.close<band.ma9&&b.close<band.ma20)||(cmf!=null&&cmf<-.1),extended=band.ma20>0&&b.close/band.ma20-1>.08;
 const missingQuality=[v.eps,v.bvps,fund.roe,fund.roa].some(x=>!Number.isFinite(x));
 // Phân biệt thiếu bằng chứng với doanh nghiệp đã đo và không đạt.
 if(bySector){
  if(!policy)return {...base,reason:'Chưa xác định ngành.'};
  if(sector.quality==null||r.bundle.partial)return {...base,reason:evidence.failures.join(' · ')||sector.detail};
  const denominator=v[primary==='pe'?'eps':'bvps'];
  if(!Number.isFinite(denominator))return {...base,reason:'Thiếu mẫu số để đối chiếu '+primary.toUpperCase()};
  if(denominator<=0||!sector.quality||sector.m<=0)return {...base,stage:'VALUATION',tone:'amber',
    label:'Chưa đạt chất lượng',reason:evidence.failures.join(' · ')||sector.detail};
  if(!v[primary+'Check']?.ready)return {...base,reason:v[primary+'Check']?.reason||'Chưa khớp giá và multiple'};
  if(!refs[primary])return {...base,reason:'Thiếu tham chiếu '+primary.toUpperCase()};
  if(evidence.cycle&&(!Number.isFinite(history?.p25)||evidence.cycle.quarters==null))
    return {...base,reason:evidence.failures.join(' · ')||'Thiếu lịch sử ngành chu kỳ'};
  if(!quality)return {...base,stage:'VALUATION',tone:'amber',label:'Chưa đạt định giá / chất lượng',
    reason:evidence.failures.join(' · ')||'P/B trên P25 lịch sử'};
 }
 if(!bySector&&(missingQuality||!refs.pb||(!financial&&!refs.pe)))return {...base,reason:'Thiếu '+[missingQuality?'chỉ tiêu chất lượng':null,!refs.pb?'tham chiếu P/B':null,!financial&&!refs.pe?'tham chiếu P/E':null].filter(Boolean).join(', ')+'.'};
 const state=!quality||!valuationOk?'VALUATION':weak?'WEAK':extended?'EXTENDED':signals.length?'ALIGNED':'WAIT';
 const map={VALUATION:['amber','Chưa đạt định giá / chất lượng'],WEAK:['red','Định giá đạt · kỹ thuật yếu'],EXTENDED:['amber','Định giá đạt · giá đã giãn'],ALIGNED:['green','Định giá + kỹ thuật đồng thuận'],WAIT:['blue','Định giá đạt · chờ điểm vào']};
 return {...base,cmf,signals,anchor:band.ma9,stage:state,tone:map[state][0],label:map[state][1],reason:state==='ALIGNED'?signals.join('; ')+'. Chưa cấp quyền mua: kiểm tra ticket.':state==='VALUATION'&&bySector?policy.name+' · '+policy.rules.map(ruleText).join(', ')+' · '+sector.detail+' · cần động lượng dương và chiết khấu '+primary.toUpperCase()+' ≥15%.':state==='VALUATION'?'Cần EPS/BVPS dương, ROE≥15%, ROA phù hợp; discount≥15% với tham chiếu và kiểm tra cơ sở multiple.':state==='WEAK'?'Giá mất cả MA9/20 hoặc CMF<−0.1; chờ phục hồi.':state==='EXTENDED'?'Giá cao hơn MA20>8%; chờ retest, tránh đuổi.':'Chưa có nến retest hoặc breakout xác nhận; tiếp tục theo dõi.'};
}
