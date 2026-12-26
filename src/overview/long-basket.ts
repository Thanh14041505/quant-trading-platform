import type {Income} from '../recommend/income';
import type {HorizonRecord} from '../decision/horizons';
import type {HoldEvidence} from '../recommend/engine';

const finite=(value:number|null|undefined):value is number=>value!=null&&Number.isFinite(value);

export function longBasket(records:readonly HorizonRecord[],financials:Readonly<Record<string,HoldEvidence>>,incomes:Readonly<Record<string,Income>>,day:string){
  const candidates=records.filter(row=>row.horizon==='INCOME'&&row.evidence.session===day&&
    (row.status==='WATCH'||row.status==='IN_RANGE'));
  const ranks=candidates.flatMap(row=>{
    const fund=financials[row.symbol];
    const yieldPct=row.evidence.yieldPct;
    if(!fund||fund.day!==day||!fund.quality||!row.evidence.incomeRegular||!finite(yieldPct)||
      yieldPct<4||yieldPct>=10||!finite(fund.roe)||!finite(fund.ratio)||fund.ratio<=0||fund.ratio>1||
      !fund.balance||!incomes[row.symbol]||incomes[row.symbol].warning)return [];
    const {bank,debtEquity,npl,llr}=fund.balance;
    // Ngân hàng đánh giá chất lượng tín dụng theo cùng ngưỡng của hồ sơ ngành.
    // Doanh nghiệp khác cần số nợ vay để xếp, cùng các điều kiện chất lượng đã tính.
    if(bank?fund.roe<.12||fund.metric!=='pb'||!finite(npl)||!finite(llr)||npl>=.03||npl<0||llr<.60:
      fund.roe<.15||!finite(debtEquity)||debtEquity<0)return [];
    return [{symbol:row.symbol,roe:fund.roe*100,yieldPct,ratio:fund.ratio,metric:fund.metric,
      bank,risk:bank?npl!:debtEquity!,coverage:bank?llr!:null}];
  });
  ranks.sort((a,b)=>a.ratio-b.ratio||b.yieldPct-a.yieldPct||b.roe-a.roe||
    (a.bank===b.bank?(a.risk-b.risk||((b.coverage??0)-(a.coverage??0))):0)||a.symbol.localeCompare(b.symbol));
  return {rows:ranks.slice(0,10),passed:ranks.length,checked:candidates.length};
}
