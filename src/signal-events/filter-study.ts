export const FILTERS={foreign:'Khối ngoại ròng dương (10 phiên)',volume:'RVOL từ 1×',sector:'Ngành có CMF dương và hút tiền'} as const;
export type Filter=keyof typeof FILTERS;
export type FilterFacts=Record<Filter,boolean|null>;

export function freezeFilters(input:{foreign?:{net:number|null;availableForResearch:boolean};rvol:number|null;
 sector?:{flow:number|null;inflow:boolean}}):FilterFacts{
 const {foreign,rvol,sector}=input;
 return {
  foreign:foreign?.availableForResearch&&foreign.net!=null?foreign.net>0:null,
  volume:rvol!=null&&Number.isFinite(rvol)?rvol>=1:null,
  sector:sector?.flow!=null&&Number.isFinite(sector.flow)?sector.flow>0&&sector.inflow:null,
 };
}

export function filterStudy(rows:readonly {facts?:FilterFacts;net:number}[]){
 const complete=rows.filter(row=>Number.isFinite(row.net)&&row.facts&&Object.values(row.facts).every(value=>value!==null));
 const keys=Object.keys(FILTERS) as Filter[];
 const mean=(sample:typeof complete)=>sample.length?sample.reduce((sum,row)=>sum+row.net,0)/sample.length:null;
 const on=complete.filter(row=>keys.every(key=>row.facts?.[key]===true));
 const baseline=mean(on);
 return {known:complete.length,missing:rows.length-complete.length,on:on.length,baseline,rows:keys.map(key=>{
  const onlyOthers=complete.filter(row=>keys.every(other=>other===key||row.facts?.[other]===true));
  const off=mean(onlyOthers);
  return {key,removed:onlyOthers.length-on.length,offCount:onlyOthers.length,off,
   delta:baseline!=null&&off!=null?baseline-off:null};
 })};
}
