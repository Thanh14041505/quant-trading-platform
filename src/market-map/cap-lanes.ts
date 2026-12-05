import type {MarketCapTier,MarketCapTierRead} from '../workspace/market-caps';
import type {SectorContext} from '../workspace/sector-context';

const LABELS:Record<MarketCapTier,string>={large:'Vốn hóa lớn',small:'Vốn hóa nhỏ',unknown:'Chưa đủ vốn hóa'};

export function marketCapLanes<T>(stocks:readonly T[], symbol:(stock:T)=>string, asOf:string|null, caps?:Readonly<Record<string,MarketCapTierRead>>) {
  if(!asOf||!stocks.length||!caps)return [];
  const sector=caps[symbol(stocks[0])]?.sector;
  if(!sector||stocks.some(stock=>{
    const read=caps[symbol(stock)];
    return read?.sector!==sector||read.asOf!==asOf;
  }))return [];
  return (['large','small','unknown'] as const).flatMap(tier=>{
    const members=stocks.filter(stock=>caps[symbol(stock)].tier===tier);
    return members.length ? [{tier,label:LABELS[tier],stocks:members}] : [];
  });
}

export function marketCapLabel(cap:MarketCapTierRead|undefined,asOf:string|null) {
  return cap&&asOf&&cap.asOf===asOf ? LABELS[cap.tier] : null;
}

/** A map level can reuse evidence from another level only for the same cohort and closed session. */
export function waveForMembers(id:string,members:readonly string[],asOf:string|null,context?:SectorContext) {
  if(!asOf||!context||context.wave.asOf!==asOf||!members.length)return undefined;
  const primary=context.membership[members[0]]?.id;
  const wave=context.wave.byGroup[id]??(primary?context.wave.byGroup[primary]:undefined);
  if(!wave||wave.symbols.length!==members.length||new Set(members).size!==members.length)return undefined;
  const measured=new Set(wave.symbols);
  return members.every(symbol=>measured.has(symbol))?wave:undefined;
}
