/**
 * Kế hoạch hành động: GHÉP kết quả đã có thành "mã nào, mua vùng nào, còn chờ gì".
 *
 * Vì sao không cộng điểm VSA + MA + Ichimoku + SMC...: phần lớn cùng đọc từ một chuỗi giá nên cộng lại
 * là đếm một bằng chứng nhiều lần, và chưa có dữ liệu thật để đặt trọng số. Nên:
 *  1. Quyết định của engine (mua / chờ) là thứ DUY NHẤT xếp nhóm. File này không đổi luật mua/bán.
 *  2. Chỉ báo chỉ giải thích, gom theo các họ tương đối độc lập: xu hướng, dòng tiền, khối ngoại/tự doanh.
 */
import {intersectZone} from '../hold/position-plan.mjs';
import {higherFrame} from '../recommend/pattern-history';
import {ticketEntry} from '../execution';
import type {Analysis} from '../model';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import type {DecisionRecord} from './record';
import type {HorizonRecord} from './horizons';

export interface Evidence{label:'Xu hướng'|'Dòng tiền'|'Ngoại'|'Tự doanh';tone:'mint'|'red'|'gold';text:string}
const read=(label:Evidence['label'],value:number|null,up:string,down:string):Evidence=>
  ({label,tone:value==null?'gold':value>0?'mint':'red',text:value==null?'thiếu':value>0?up:down});

/** Mua ròng 5 phiên gần nhất tới đúng phiên đang xem; thiếu phiên nào thì coi là thiếu, không cộng 0. */
function net5(rows:readonly ParticipantHistoryRow[],symbol:string,asOf:string,key:'f'|'p',days:readonly string[]):number|null{
  if(days.length!==5||days.at(-1)!==asOf)return null;
  const own=rows.filter(r=>r.symbol===symbol&&days.includes(r.date));
  return own.length===5&&new Set(own.map(r=>r.date)).size===5&&own.every(r=>Number.isFinite(r[key]))?own.reduce((sum,r)=>sum+r[key]!,0):null;
}

export function evidence(a:Analysis|undefined,rows:readonly ParticipantHistoryRow[],symbol:string,asOf:string,days:readonly string[]=[]):Evidence[]{
  const current=a?.feed.sessionDate===asOf?a:undefined;
  const ma20=current?.technical.bands.D.ma20,price=current?.row.price;
  const closed=current?higherFrame(current.feed,'W').bars.slice(-20):[];
  const weekly=closed.length===20?closed.reduce((sum,b)=>sum+b.close,0)/20:null;
  const above=(ma:number|null|undefined)=>price==null||ma==null?null:price>ma?1:-1;
  const d=above(ma20),w=above(weekly);
  const trend:Evidence=d==null||w==null?{label:'Xu hướng',tone:'gold',text:'thiếu'}
    :d>0&&w>0?{label:'Xu hướng',tone:'mint',text:'trên MA20 ngày và tuần'}
    :d<0&&w<0?{label:'Xu hướng',tone:'red',text:'dưới MA20 ngày và tuần'}
    :{label:'Xu hướng',tone:'gold',text:d>0?'hồi ngắn hạn, tuần còn yếu':'chỉnh ngắn hạn, tuần còn giữ'};
  return [trend,read('Dòng tiền',current?.cmf??null,'CMF dương','CMF âm'),
    read('Ngoại',net5(rows,symbol,asOf,'f',days),'mua ròng 5 phiên','bán/không mua ròng 5 phiên'),
    read('Tự doanh',net5(rows,symbol,asOf,'p',days),'mua ròng 5 phiên','bán/không mua ròng 5 phiên')];
}

export type TplusTier='BUY'|'PRICE'|'TRIGGER'|'BLOCKED';
export interface TplusPlan{symbol:string;tier:TplusTier;zone:{low:number;high:number};price:number;gap:number;stop:number;target:number;rr:number;next:string;distanceSL:number;obstacles:string[];frozen:boolean}
const TIER:Partial<Record<DecisionRecord['group'],TplusTier>>={READY:'BUY',PROBE:'BUY',PRICE:'PRICE',TRIGGER:'TRIGGER',POLICY:'BLOCKED',ECONOMICS:'BLOCKED',MULTIPLE:'BLOCKED'};
const ORDER:TplusTier[]=['BUY','PRICE','TRIGGER','BLOCKED'];

/** Mọi mã có kế hoạch giá hợp lệ, kể cả khi chưa được mua: ngày cổng đóng vẫn biết cần canh gì. */
export function tplusPlans(records:Iterable<DecisionRecord>):TplusPlan[]{
  const out:TplusPlan[]=[];
  for(const r of records){
    const tier=TIER[r.group],ticket=r.finalTicket??r.rawTicket,zone=ticketEntry(ticket);
    if(!tier||!ticket||!zone||r.price==null||!(r.price>0))continue;
    if(tier==='BUY'&&(!r.finalTicket||!['READY','PROBE'].includes(r.finalStatus)))continue;
    const obstacles=r.diagnosticGates??[];
    const frozen=obstacles.some(g=>g.ruleId==='MARKET_FREEZE');
    const specific=obstacles.filter(g=>g.ruleId!=='MARKET_FREEZE').map(g=>g.detail);
    const distanceSL=(1-ticket.sl/r.price)*100;
    // Khoảng cách tới vùng mua: dương = giá đang trên vùng (chờ chỉnh), âm = dưới vùng (chờ vượt lên).
    const gap=r.price>zone.high?(r.price/zone.high-1)*100:r.price<zone.low?(r.price/zone.low-1)*100:0;
    out.push({symbol:r.symbol,tier,zone,price:r.price,gap,stop:ticket.sl,target:ticket.tp1,rr:ticket.netRR,next:r.nextCondition||r.reason,distanceSL,frozen,obstacles:[...new Set(specific)]});
  }
  return out.sort((a,b)=>ORDER.indexOf(a.tier)-ORDER.indexOf(b.tier)||Math.abs(a.gap)-Math.abs(b.gap)||b.rr-a.rr||a.symbol.localeCompare(b.symbol));
}

export const longLabels={
  GOM:'Cân nhắc từng phần',CHO_GIA:'Chờ về vùng',CHO:'Chờ xác nhận',
  YEU:'Chờ phục hồi',RA_SOAT:'Rà soát cổ tức',
};
export type LongTier=keyof typeof longLabels;
export interface LongPlan {
  symbol:string;tier:LongTier;styles:string[];price:number;zone:[number,number]|null;
  reference:[number,number]|null;zoneFrom:string;yieldPct:number|null;ratio:number|null;
  reason:string;stop:number|null;study:NonNullable<HorizonRecord['study']>;
}

const order=Object.keys(longLabels) as LongTier[];
const money=(v:number)=>Math.round(v).toLocaleString('vi-VN');

// MA20 của kỳ đã đóng giữ nguyên khi chỉ giá D1 thay đổi. Vùng quan sát có thể
// tồn tại dù cản và R:R không cho phép vùng vào. Không tự cấp vùng vào thay engine.
export function accumulationPlan(r:HorizonRecord,asOf:string):LongPlan|null {
  const e=r.evidence,s=r.study,price=e.price;
  if(r.horizon!=='HOLD_VALUE'||e.session!==asOf||!e.quality||!s||price==null||!(price>0))return null;
  const highYield=e.yieldPct!=null&&e.yieldPct>=10;
  const income=e.incomeRegular&&e.yieldPct!=null&&e.yieldPct>=4&&!highYield&&!s.incomeWarning;
  const value=e.valuationRatio!=null&&e.valuationRatio>0&&e.valuationRatio<=1;
  if(!income&&!value&&!highYield)return null;
  const support=s.week&&s.month?Math.max(s.week,s.month):null;
  const band=support&&s.ceiling?intersectZone(support,s.ceiling):null;
  const reference:[number,number]|null=s.reference??(band?[band[0],band[1]]:null);
  const zone=r.zone;
  const zoneFrom=reference?'MA20 '+(s.week===support?'tuần':'tháng')+' + tối đa 2% · giới hạn theo định giá':'Chưa có vùng giao';
  const plan=(tier:LongTier,reason:string):LongPlan=>({
    symbol:r.symbol,tier,price,reference,zone,zoneFrom,reason,stop:r.stop,study:s,
    styles:[...(income?['Cổ tức']:[]),...(value?['Giá trị']:[])],
    yieldPct:e.yieldPct,ratio:e.valuationRatio,
  });
  if(highYield)return plan('RA_SOAT','Lợi suất ≥10% · kiểm tra cổ tức đặc biệt và nguồn chi trả.');
  if(s.incomeWarning)return plan('RA_SOAT','Kiểm tra lịch quyền và khả năng chi trả trước khi gom.');
  if(!value||!s.ceiling||price>s.ceiling)return plan('CHO','Chờ định giá trong ngưỡng và giá không vượt trần tham chiếu.');
  if(s.momentum==null||s.momentum<=0)return plan('CHO','Cần động lượng kinh doanh dương theo ngành.');
  if(!support)return plan('CHO','Cần tối thiểu 20 tuần và 20 tháng đã đóng.');
  if(!s.weekHeld||!s.monthHeld)return plan('YEU','Chờ giữ lại MA20 '+[!s.weekHeld?'tuần':'',!s.monthHeld?'tháng':''].filter(Boolean).join(' và ')+'.');
  if(s.holding===false)return plan('YEU','Đáy 20 phiên thấp hơn hoặc nền đã gãy. Chờ đáy ổn định.');
  if(s.holding==null||s.position==null)return plan('CHO','Cần 252 phiên để kiểm tra vị thế và đáy.');
  if(s.position>60)return plan('CHO','Giá ở '+s.position.toFixed(1)+'% biên 252 phiên. Chờ về 60% trở xuống và kiểm tra lại nền.');
  if(s.review)return plan('CHO',s.review);
  if(!reference)return plan('CHO','Trần định giá chưa tạo được dải giá trên hỗ trợ.');
  if(!zone)return plan('CHO',s.room==='THIN_REWARD'?'Cản gần, biên sau phí chưa đủ.':s.room==='TARGET_PASSED'?
    'Đã vượt cản, chờ cấu trúc mới.':'Chưa có vùng vào được Hold xác nhận. Kiểm tra cản và biên sau phí.');
  if(price>zone[1])return plan('CHO_GIA','Chờ giảm '+((1-zone[1]/price)*100).toFixed(1)+'% về '+money(zone[1])+' đ rồi kiểm tra lại.');
  if(price<zone[0]||r.status!=='IN_RANGE'||s.room!=='IN_RANGE')return plan('CHO','Chờ giá giữ vùng và xác nhận lại biên sau phí.');
  return plan('GOM','Giữ MA20 tuần và tháng, đáy ổn định và đủ biên sau phí. Chờ cầu xác nhận.');
}

export function longPlans(records:readonly HorizonRecord[],asOf:string){
  return records.flatMap(r=>accumulationPlan(r,asOf)??[]).sort((a,b)=>
    order.indexOf(a.tier)-order.indexOf(b.tier)||b.styles.length-a.styles.length||
    (a.ratio??Infinity)-(b.ratio??Infinity)||a.symbol.localeCompare(b.symbol));
}

export interface InvestmentProfile{
  symbol:string;day:string;decision:DecisionRecord;short?:TplusPlan;long?:LongPlan;why:string;yieldPct?:number|null;
}
export function investmentBook(run:import('./record').DecisionRun,horizons:import('./horizons').HorizonRun){
  const day=run.snapshot.asOf;
  if(!day||run.id!==horizons.parentRevision||run.snapshot.runId!==run.id)return;
  const records=run.records.filter(r=>r.runId===run.id);
  const short=tplusPlans(records);
  const scope=new Set(records.map(r=>r.symbol));
  const values=new Map(horizons.records.filter(r=>r.horizon==='HOLD_VALUE'&&scope.has(r.symbol)).map(r=>[r.symbol,r]));
  const long=longPlans([...values.values()],day);
  const byShort=new Map(short.map(p=>[p.symbol,p])),byLong=new Map(long.map(p=>[p.symbol,p]));
  const profiles=new Map<string,InvestmentProfile>();
  for(const decision of records){
    const symbol=decision.symbol,value=values.get(symbol);
    profiles.set(symbol,{symbol,day,decision,short:byShort.get(symbol),long:byLong.get(symbol),
      yieldPct:value?.evidence.session===day?value.evidence.yieldPct:null,
      why:value?.reason||'Thiếu hồ sơ dài hạn của phiên.'});
  }
  return {profiles,short,long,day,revision:horizons.id,parent:run.id};
}
export type InvestmentBook=NonNullable<ReturnType<typeof investmentBook>>;
