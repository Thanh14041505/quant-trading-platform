import {industryMembership} from '../hold/industry-catalog.mjs';
import {PROPERTY_CLASSIFICATIONS} from './property-classification';
import {refineTradingSector} from './sector-refinements';

export interface IndustryCatalogRow {
  industryLevel: string|number;
  industryCode: string|number;
  codeList?: string|null;
  vietnameseName?: string;
  englishName?: string;
}

export interface TradingIndustry {
  id:string;
  name:string;
  level:string;
  taxonomy:string;
  taxonomyVerified?:string;
  parentId?:string;
  source?:string;
}

export type TradingMembership = Record<string,TradingIndustry|null|undefined>;
const BANK='8300';
const BROKER='8777';
const PROPERTY='8600';
const BANK_BY_LEVEL:Record<string,string>={'2':BANK,'3':'8350','4':'8355'};
const PROPERTY_NAMES={commercial:'BĐS thương mại / nhà ở',industrial:'BĐS khu công nghiệp',mixed:'BĐS đa mảng',unclassified:'BĐS chưa phân loại'};
const BROKER_NAME='Chứng khoán';
const PCB_SOURCE='https://www.gov.hnx.vn/vi-vn/cophieu-etfs/chi-tiet-chung-khoan-uc-pcb.html';
const PROPERTY_SCOPE='Dự án và hoạt động vận hành đã đối chiếu hồ sơ công khai.';

/** Operating peer groups shared by all screens. The original VNDirect catalog remains available. */
export function tradingIndustryMembership(catalog:IndustryCatalogRow[],level='2') {
  const native=industryMembership(catalog,level);
  const map:TradingMembership={...native.map};
  if(level==='1')return {...native,map};
  const broad=(level==='2'?native.map:industryMembership(catalog,'2').map) as TradingMembership;
  const leaf=(level==='4'?native.map:industryMembership(catalog,'4').map) as TradingMembership;
  const names=new Set([...Object.keys(map),...Object.keys(broad)]);
  for(const symbol of names){
    const base=broad[symbol],raw=map[symbol],item=PROPERTY_CLASSIFICATIONS[symbol];
    if(base?.id===PROPERTY||raw?.id.startsWith('86')||item?.bucket==='industrial'&&(base||raw)){
      const bucket=item?.bucket??'unclassified';
      map[symbol]={id:`${PROPERTY}:${bucket}`,name:PROPERTY_NAMES[bucket],level,taxonomy:'QuantLens',
        taxonomyVerified:PROPERTY_SCOPE,parentId:PROPERTY,source:item?.source};
    } else if(base?.id==='8700'&&leaf[symbol]?.id===BROKER){
      map[symbol]={...leaf[symbol],id:BROKER,name:BROKER_NAME,level,taxonomy:'VNDIRECT'};
    } else if(base&&raw&&leaf[symbol]!==null){
      const refined=refineTradingSector(symbol,base.id,leaf[symbol]?.id);
      if(refined)map[symbol]={...refined,parentId:base.id,level,taxonomy:'QuantLens'};
    }
  }
  if(BANK_BY_LEVEL[level])map.PCB={id:BANK_BY_LEVEL[level],name:'Ngân hàng',level,taxonomy:'HNX',
    taxonomyVerified:'PVcomBank · hồ sơ chứng khoán HNX',source:PCB_SOURCE};
  return {map,ambiguous:native.ambiguous.filter(symbol=>map[symbol]===null)};
}
