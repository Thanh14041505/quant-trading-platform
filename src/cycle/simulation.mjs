import {policies,resolveSector,sectorSignal} from './sector.mjs';
import {today} from '../hold/catalog.mjs';
import {rolling,validatePack} from './valuation.mjs';
const end=today(),currentYear=Number(end.slice(0,4));
export const periods=Object.fromEntries([
 ['2020 → nay',['2020-01-01',end]],['2021 → nay',['2021-01-01',end]],
 ...Array.from({length:currentYear-2019},(_,i)=>{const year=2020+i;return [String(year),[year+'-01-01',year===currentYear?end:year+'-12-31']];})
]);
export function evaluate(pack,{metric='auto',sectorId='',years=3,staged=true,capital=100e6,fee=.0015,tax=.001,slip=.001,period='2020 → nay'}={}){
 validatePack(pack);
 const chosen=sectorId||pack.sectorId;
 const profile=chosen?policies.find(p=>p.id===chosen):resolveSector(pack.symbol);
 if(!profile)throw Error('Chọn ngành cho mã này để kiểm định.');
 if(metric==='auto')metric=profile.metric;
 if(!['pe','pb'].includes(metric)||![1,3,5,10].includes(years)||!periods[period]||!Number.isFinite(capital)||capital<=0||![fee,tax,slip].every(v=>Number.isFinite(v)&&v>=0&&v<1))throw Error('Tham số backtest không hợp lệ.');
 const {entry,exit:target}=profile.playbook;
 const [from,to]=periods[period],rank=rolling(years),reports=[...pack.reports].sort((a,b)=>a.availableOn.localeCompare(b.availableOn)||a.periodEnd.localeCompare(b.periodEnd));
 let ri=0,report=null,factor=1,cash=capital,shares=0,stage=0,equity=capital,peak=capital,drawdown=0,covered=0,eligible=0,sessions=0,base=capital,pending=null,prev=null,latest=null,first=null,firstEligible=null,last=null,dividends=0;
 const factors=new Map(),orders=[];
 let passiveShares=0,passiveCash=capital,passiveActive=false,passiveValue=capital;
 for(const bar of pack.bars){
  const day=bar.date;if(day>to)break;
  const before=factor;
  factor*=bar.split??1;factors.set(day,factor);
  while(ri<reports.length&&reports[ri].availableOn<=day){
   const r=reports[ri++];if(!report||r.periodEnd>=report.periodEnd)report=r;
  }
  // Denominators are per share on fiscal period-end basis; include intervening splits.
  const periodFactor=report?factors.get(report.periodEnd):null;
  let basis=periodFactor;
  if(report&&basis==null&&report.periodEnd>=pack.bars[0].date){
   // Non-trading fiscal close: last known share count basis before that date.
   for(const b of pack.bars){if(b.date>report.periodEnd)break;basis=factors.get(b.date);}
  }
  const fresh=report&&Date.parse(day)-Date.parse(report.periodEnd)<=200*864e5;
  const denominator=fresh&&basis>0?report[metric==='pe'?'eps':'bvps']:null;
  const current=Number.isFinite(denominator)&&denominator!==0?bar.close*factor/(denominator*basis):null;
  const p=rank(day,current);
  const {m,state,quality}=sectorSignal(profile,p,fresh?report:{});
  if(day<from){prev=bar;continue;}
  first??=day;last=day;sessions++;if(p!=null)covered++;if(state!=='Thiếu dữ liệu'){eligible++;firstEligible??=day;}
  const dividend=shares*(bar.dividend??0);cash+=dividend;dividends+=dividend;shares*=factor/before;
  if(passiveActive){passiveCash+=passiveShares*(bar.dividend??0);passiveShares*=factor/before;}
  if(!passiveActive&&latest?.p!=null){
   const cost=bar.open*(1+slip)*(1+fee);passiveShares=100*Math.floor(capital*.85/(100*cost));passiveCash-=passiveShares*cost;passiveActive=true;
  }
  passiveValue=passiveCash+passiveShares*bar.close;
  if(pending){
   if(pending.sell){
    const proceeds=shares*bar.open*(1-slip)*(1-fee-tax);
    orders.push({day,signal:pending.day,side:'Bán',qty:shares,price:bar.open*(1-slip),reason:pending.reason});
    cash+=proceeds;shares=0;stage=0;base=cash;
   }else{
    const fill=bar.open*(1+slip),budget=Math.min(cash,base*pending.weight);
    const qty=Math.floor(budget/(fill*(1+fee)*100))*100;
    if(qty>0){shares+=qty;cash-=qty*fill*(1+fee);stage++;orders.push({day,signal:pending.day,side:'Mua '+stage,qty,price:fill,reason:pending.reason});}
   }
   pending=null;
  }
  equity=cash+shares*bar.close;peak=Math.max(peak,equity);drawdown=Math.min(drawdown,equity/peak-1);
  const exit=shares>0&&(p>=target&&p!=null||m!=null&&m<0);
  if(exit)pending={day,sell:true,reason:p>=target?'Định giá ≥P'+target:'Kinh doanh suy giảm'};
  else if(stage===0&&state==='Accumulation candidate')pending={day,weight:staged?.10:.85,reason:profile.name+' · P10–'+entry+', đạt chất lượng và động lượng ngành'};
  else if(staged&&p!=null&&m>0&&quality===true&&p<75){
   if(stage===1&&bar.supportHeld===true)pending={day,weight:.20,reason:'Giữ hỗ trợ đã biết'};
   if(stage===2&&bar.rs>0&&bar.rvol>=1&&bar.breadth>=.5&&Number.isFinite(prev?.breadth)&&bar.breadth>prev.breadth)pending={day,weight:.30,reason:'RS dương, RVOL ≥1, độ rộng cải thiện'};
   if(stage===3&&bar.higherHighLow===true&&report.epsGrowth>0)pending={day,weight:.25,reason:'HH/HL và EPS tăng'};
  }
  latest={day,p,m,state,periodEnd:report?.periodEnd,availableOn:report?.availableOn,current,next:pending?.reason??null};prev=bar;
 }
 return {strategy:profile.playbook.name,profileName:profile.name,entry,target,passive:passiveActive?passiveValue/capital-1:null,first,firstEligible,last,sessions,covered,eligible,orders,latest,ret:eligible?equity/capital-1:null,drawdown:eligible?drawdown:null,cash,shares,dividends};
}
