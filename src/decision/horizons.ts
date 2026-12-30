import {higherFrame} from '../recommend/pattern-history';
export {investmentBook} from './action-plan';
import type {Analysis, Feed} from '../model';
import type {HoldEvidence,Pick} from '../recommend/engine';
import type {Income} from '../recommend/income';
import {holdStructure} from '../recommend/income';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix as day} from '../quant/dates';
import {fingerprint,type ScanSnapshot} from './snapshot';

export type Horizon='ACCUMULATION'|'HOLD_TECHNICAL'|'HOLD_VALUE'|'INCOME';
export type ResearchStatus='IN_RANGE'|'WATCH'|'NO_SETUP'|'UNKNOWN';
export interface HorizonRecord {
 symbol:string;horizon:Horizon;status:ResearchStatus;source:string;reason:string;
 zone:[number,number]|null;stop:number|null;score:number|null;
 evidence:{session:string|null;price:number|null;valuationRatio:number|null;quality:boolean|null;yieldPct:number|null;
  incomeRegular:boolean|null;financialObservedAt:number|null;incomeObservedAt:number|null};
 strictIncome:boolean;
 // Chỉ lưu một lần trên dòng HOLD_VALUE. Các lần đọc lại dùng đúng căn cứ của revision.
 study?:{
  week:number|null;month:number|null;weekHeld:boolean;monthHeld:boolean;
  position:number|null;holding:boolean|null;reference:[number,number]|null;
  ceiling:number|null;resistance:number|null;room:string|null;
  valuation:string;ratioDate:string;momentum:number|null;incomeWarning:boolean;
  sector:string;qualityText:string;review?:string;
 };
}
export interface HorizonRun {id:string;parentRevision:string;schema:1;records:(HorizonRecord&{id:string})[];observedAt:number}
export interface HorizonInput {
 analyses:Analysis[];scope:readonly string[];feeds:Record<string,Feed>;day:string;clock:number;mode:'live'|'demo';
 technical:readonly Pick[];combined:readonly Pick[];nearValue:readonly Pick[];bases:readonly Pick[];
 missing?:Record<string,string>;review?:ReadonlyMap<string,string>;
 financials:Record<string,HoldEvidence>;incomes?:Record<string,Income>;incomeObservedAt?:Record<string,number>;
}
// Every symbol has one observation per horizon, including missing data. Research
// does not imply T+ authorization, actual positions, allocation or a sell signal.
export function horizonResearch(input:HorizonInput):HorizonRecord[]{
 const {analyses,feeds,scope,day:session,clock,mode,financials,incomes}=input;
 const bySymbol=new Map(analyses.map(a=>[a.row.symbol,a]));
 const maps=[input.bases,input.technical,[...input.combined,...input.nearValue]].map(rows=>new Map(rows.map(p=>[p.symbol,p])));
 return [...new Set(scope)].filter(s=>s!=='VNINDEX').sort().flatMap(symbol=>{
  const a=bySymbol.get(symbol),f=feeds[symbol];
  const bars=f&&f.fetchedAt<=clock?closedDaily(f.candles,Math.min(clock,f.fetchedAt)):[];
  const valid=!!a&&!!f&&f.sessionDate===session&&bars.length>=20&&day(bars.at(-1)!.time)===session&&
   !a.priceBasis?.provisional&&!a.priceBasis?.needsRefresh;
  const e=mode==='live'&&financials[symbol]?.day===session?financials[symbol]:undefined;
  const income=mode==='live'?incomes?.[symbol]??e?.income:undefined;
  const evidence={session:valid?session:null,price:valid?a!.row.price:null,valuationRatio:e?.ratio??null,quality:e?.quality??null,
   yieldPct:income?.yieldPct??null,incomeRegular:income?.regular??null,financialObservedAt:e?.receivedAt??null,
   incomeObservedAt:input.incomeObservedAt?.[symbol]??null};
  const make=(horizon:Horizon,status:ResearchStatus,source:string,reason:string,p?:Pick,strictIncome=false):HorizonRecord=>
   ({symbol,horizon,status,source,reason,zone:p?.buyZone??null,stop:p?.stop??null,score:p?.score??null,evidence,strictIncome});
  const fromPick=(h:Horizon,p:Pick|undefined,source:string):HorizonRecord=>
   !valid?make(h,'UNKNOWN',source,'Thiếu giá đóng cửa cùng phiên.'):
   p?make(h,p.rangeEntry?.state==='IN_RANGE'?'IN_RANGE':'WATCH',source,[p.strategy,p.label,p.thesis].filter(Boolean).join(' · '),p):
   make(h,'NO_SETUP',source,'Chưa đạt điều kiện của engine hiện hành.');
  const acc=fromPick('ACCUMULATION',maps[0].get(symbol),'Accumulation / nền giá');
  const tech=fromPick('HOLD_TECHNICAL',maps[1].get(symbol),'W/M, Stage 2');
  const combined=maps[2].get(symbol);
  const value=!e?make('HOLD_VALUE','UNKNOWN','Fundamental & Hold',mode==='demo'?'Demo chỉ có giá và khối lượng.':
     input.missing?.[symbol]||'Chưa có định giá hợp lệ. Kiểm tra đồng bộ cơ bản.'):
   !valid?make('HOLD_VALUE','UNKNOWN','Fundamental & Hold','Thiếu cấu trúc giá cùng phiên.'):
   combined?{...fromPick('HOLD_VALUE',combined,'PTKT + cơ bản'),...(input.nearValue.some(p=>p.symbol===symbol)?{status:'WATCH' as const}:{} )}:
   e.quality&&e.ratio>0&&e.ratio<=1?make('HOLD_VALUE','WATCH','Fundamental & Hold','Định giá hấp dẫn, chờ ổn định / đủ vùng theo engine; không phải vé mua.'):
   make('HOLD_VALUE','NO_SETUP','Fundamental & Hold',e.quality?'Multiple chưa đạt tham chiếu.':e.qualityFailures?.join(' · ')||'Chưa đạt chất lượng.');
  // Yield and cash recurrence remain visible even if no W/M/MA20 technical pick exists.
  // Only the original strict incomePlan can confer the strict badge.
  const structure=valid?holdStructure(bars,a?.accumulation?.state==='BROKEN'):undefined;
  const strict=valid&&!!combined?.incomePlan?.eligible&&!!income;
  const incomeRow=!income?make('INCOME','UNKNOWN','Cổ tức tiền mặt','Thiếu cổ tức hoặc giá gốc cùng phiên.'):
   make('INCOME',strict?'IN_RANGE':income.yieldPct>0?'WATCH':'NO_SETUP','Cổ tức tiền mặt',
    [income.regular?'Tiền mặt đều 3 năm':'Chưa đều 3 năm',income.yieldPct.toFixed(2)+'% quá khứ',
     income.yieldPct>=10||income.warning?'Cần rà soát quyền bất thường':income.yieldPct<4?'Chưa đạt ngưỡng yield nghiêm ngặt':'Yield trong ngưỡng nghiên cứu',
     !valid?'Thiếu cấu trúc giá cùng phiên':!structure?'Thiếu biên 252 phiên':structure.holding?'Giữ đáy 20 phiên':'Chờ ổn định đáy',
     !e?'Thiếu chất lượng/định giá':!e.quality?'Chưa đạt chất lượng':null,strict?'Đạt incomePlan hiện hành':'Chưa đủ toàn bộ điều kiện incomePlan',income.coverage].filter(Boolean).join(' · '),
    strict?combined:undefined,strict);
  if(valid&&e){
   const frame=(key:'W'|'M')=>{
    const closed=higherFrame(f,key).bars.slice(-20);
    const ma=closed.length===20?closed.reduce((sum,b)=>sum+b.close,0)/20:null;
    return {ma,held:ma!=null&&closed.at(-1)!.close>=ma&&a!.row.price>=ma};
   };
   const w=frame('W'),m=frame('M'),read=combined?.rangeEntry;
   value.study={week:w.ma,month:m.ma,weekHeld:w.held,monthHeld:m.held,position:structure?.position??null,
    holding:structure?.holding??null,reference:read?.reference??null,ceiling:e.valueCeiling,
    resistance:read?.resistance?.price??null,room:read?.state??null,
    review:!combined?input.review?.get(symbol):undefined,
    valuation:(e.metric==='pe'?'P/E':'P/B')+' '+e.multiple.toFixed(2)+' / '+e.reference.toFixed(2)+' · '+e.basis,
    ratioDate:e.ratioDate??session,momentum:e.momentum??null,incomeWarning:!!income?.warning,
    sector:e.sectorName??'',qualityText:e.qualityText??''};
  }
  return [acc,tech,value,incomeRow];
 });
}
export function horizonRevision(snapshot:ScanSnapshot,records:readonly HorizonRecord[],observedAt:number):HorizonRun{
 const sorted=[...records].sort((a,b)=>a.symbol.localeCompare(b.symbol)||a.horizon.localeCompare(b.horizon));
 const id=fingerprint(['HORIZON-1',snapshot.runId,sorted]);
 return {id,parentRevision:snapshot.runId,schema:1,observedAt,records:sorted.map(r=>({...r,id:id+'/'+r.symbol+'/'+r.horizon}))};
}
