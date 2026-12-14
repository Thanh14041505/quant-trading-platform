import {released} from './publication.mjs';
// Live screening only. Historical sector simulations keep their own point-in-time rules.
import {fields,passesRule,policies,resolveSector,ruleText,sectorSignal,snapshotInputs} from '../cycle/sector.mjs';

const policy=id=>policies.find(p=>p.id===id);
const materials={
  ...policy('steel'),id:'materials',name:'Nguyên liệu chu kỳ',
  note:'Đối chiếu biên lợi nhuận, tồn kho, dòng tiền và chu kỳ giá đầu vào / đầu ra.'
};
export const livePolicies=[...policies,materials];
const aliases=new Map([
  ['Công nghệ','tech'],['BĐS thương mại / nhà ở','housing'],
  ['Sản xuất thực phẩm','consumer'],['Sản xuất bia','consumer'],['Sữa','consumer'],
  ['Khí & LPG','oil'],['Lọc và phân phối xăng dầu','oil'],['Điện & năng lượng','utilities'],
  ['Cấp thoát nước','utilities'],['Nông sản','export'],['Đá xây dựng','quarry']
]);
const commodities=new Set(['Than đá','Khai khoáng','Kim loại màu','Xi măng','Giấy','Mía đường','Săm lốp']);
export function livePolicy(symbol,industry,form){
  if(['BANK','SECURITIES','INSURANCE'].includes(form))return resolveSector(symbol,industry,form);
  if(commodities.has(industry))return materials;
  if(aliases.has(industry))return policy(aliases.get(industry));
  return resolveSector(symbol,industry,form);
}
export const cyclical=p=>['steel','oil','chem','materials','rubber','shipping','export','air'].includes(p?.id);

// Overlapping trailing margins are a proxy for an issuer's cycle, not independent
// samples, a forecast or a claim about the entire commodity market.
export function cycleAssessment(profile,bundle,asOf){
  if(!cyclical(profile))return null;
  const f=bundle?.fiscalDetails,age=(Date.parse(asOf)-Date.parse(f?.date))/864e5;
  const missing={ready:false,label:'Chưa đủ lịch sử biên và tăng trưởng để xác nhận chu kỳ'};
  if(!released(f,asOf)||f.date!==bundle.fiscalDate||!(age>=0&&age<=200))return missing;
  const v=f.values,baseline=new Map();
  for(const r of bundle.fiscalPeriods??[]){
    const distance=(Date.parse(f.date)-Date.parse(r.date))/864e5;
    if(released(r,asOf)&&distance>0&&distance<=730&&Number.isFinite(r.values?.margin)&&!r.conflicts?.includes('margin'))
      baseline.set(r.date,r.values);
  }
  const prior=[...baseline].sort(([a],[b])=>b.localeCompare(a)).map(([,v])=>v);
  if(prior.length<4||![v.margin,v.profitGrowth,v.ebitdaGrowth].every(Number.isFinite))return missing;
  const rank=prior.filter(p=>p.margin<=v.margin).length/prior.length;
  const info={rank,quarters:prior.length,ready:false};
  if(v.margin<=0||v.profitGrowth<=0||v.ebitdaGrowth<=0||v.margin<prior[0].margin)
    return {...info,label:'Biên suy yếu hoặc lợi nhuận / EBITDA chưa tăng cùng kỳ'};
  if(rank>=.8)return {...info,label:'Biên gần đỉnh gần đây · cảnh giác bẫy P/E thấp'};
  if(Number.isFinite(v.cfoTTM)&&v.cfoTTM<=0)return {...info,label:'Dòng tiền kinh doanh TTM chưa dương'};
  if(v.inventoryTurnover>0&&v.inventoryTurnover<prior[0].inventoryTurnover&&v.debtEquity>prior[0].debtEquity)
    return {...info,label:'Vòng quay tồn kho giảm cùng lúc đòn bẩy tăng'};
  return {...info,ready:true,label:'Biên phục hồi, lợi nhuận và EBITDA cùng tăng'};
}

// A missing return metric may use independently reported sector evidence. A
// failed or contradictory observation is never replaced by a more flattering one.
export function sectorEvidence(profile,row,day,percentile){
  const {bundle,val}=row,inputs=snapshotInputs(row,day);
  for(const field of ['roe','roa']){
    const ratio=bundle.ratios?.[field];
    if(ratio&&ratio.date!==bundle.fiscalDate)inputs[field]=null;
  }
  const cycle=cycleAssessment(profile,bundle,day);
  const failures=[],alternatives=[];
  const conflict=bundle.fiscalDetails?.conflicts??[];
  const rules=profile.rules.filter(r=>{
    if(!['roe','roa'].includes(r.field)||Number.isFinite(inputs[r.field])||conflict.includes(r.field))return true;
    if(profile.id==='bank'){
      alternatives.push('NIM, nợ xấu và bao phủ nợ');
      return false;
    }
    if(!['insurance','broker'].includes(profile.id)&&inputs.roic>=.08&&inputs.cfoTTM>0&&inputs.margin>0){
      alternatives.push('ROIC ≥ 8%, biên ròng và CFO/DT TTM dương');
      return false;
    }
    return true;
  });
  const signal=sectorSignal({...profile,rules},percentile,inputs);
  if(bundle.partial)failures.push('Đồng bộ chưa đầy đủ');
  if(val.eps!=null&&val.eps<=0)failures.push('EPS không dương');
  if(val.bvps!=null&&val.bvps<=0)failures.push('BVPS không dương');
  if(signal.quality!==true)failures.push(signal.detail);
  if(signal.m!=null&&signal.m<=0)failures.push('Động lượng kinh doanh chưa dương');
  if(cycle&&!cycle.ready)failures.push(cycle.label);
  if(cycle&&!(percentile>=10))failures.push(percentile==null?'Thiếu lịch sử P/B':'P/B dưới P10 · cần kiểm tra rủi ro bất thường');
  const basis=rules.map(ruleText).concat([...new Set(alternatives)],profile.momentum.map(k=>fields[k])).join(' · ');
  return {inputs,rules,signal,cycle,basis,failures,quality:!failures.length,
    items:rules.map(r=>[ruleText(r),passesRule(r,inputs[r.field]),50/rules.length])};
}
