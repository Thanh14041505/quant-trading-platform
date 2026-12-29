/**
 * Kế hoạch hành động: GHÉP kết quả đã có thành "mã nào, mua vùng nào, còn chờ gì".
 *
 * Vì sao không cộng điểm VSA + MA + Ichimoku + SMC...: phần lớn cùng đọc từ một chuỗi giá nên cộng lại
 * là đếm một bằng chứng nhiều lần, và chưa có dữ liệu thật để đặt trọng số. Nên:
 *  1. Quyết định của engine (mua / chờ) là thứ DUY NHẤT xếp nhóm. File này không đổi luật mua/bán.
 *  2. Chỉ báo chỉ giải thích, gom theo các họ tương đối độc lập: xu hướng, dòng tiền, khối ngoại/tự doanh.
 */
import {ticketEntry} from '../execution';
import type {Analysis} from '../model';
import type {ParticipantHistoryRow} from '../institutional/participant-history';
import type {DecisionRecord} from './record';
import type {HorizonRecord} from './horizons';

export interface Evidence{label:'Xu hướng'|'Dòng tiền'|'Ngoại'|'Tự doanh';tone:'mint'|'red'|'gold';text:string}
const read=(label:Evidence['label'],value:number|null,up:string,down:string):Evidence=>
  ({label,tone:value==null?'gold':value>0?'mint':'red',text:value==null?'thiếu':value>0?up:down});

/** Mua ròng 5 phiên gần nhất tới đúng phiên đang xem; thiếu phiên nào thì coi là thiếu, không cộng 0. */
function net5(rows:readonly ParticipantHistoryRow[],symbol:string,asOf:string,key:'f'|'p'):number|null{
  const own=rows.filter(r=>r.symbol===symbol&&r.date<=asOf).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  return own.length===5&&own[0].date===asOf&&own.every(r=>r[key]!=null)?own.reduce((sum,r)=>sum+r[key]!,0):null;
}

export function evidence(a:Analysis|undefined,rows:readonly ParticipantHistoryRow[],symbol:string,asOf:string):Evidence[]{
  const current=a?.feed.sessionDate===asOf?a:undefined;
  const ma20=current?.technical.bands.D.ma20,weekly=current?.technical.bands.W.ma20,price=current?.row.price;
  const above=(ma:number|null|undefined)=>price==null||ma==null?null:price>ma?1:-1;
  const d=above(ma20),w=above(weekly);
  const trend:Evidence=d==null||w==null?{label:'Xu hướng',tone:'gold',text:'thiếu'}
    :d>0&&w>0?{label:'Xu hướng',tone:'mint',text:'trên MA20 ngày và tuần'}
    :d<0&&w<0?{label:'Xu hướng',tone:'red',text:'dưới MA20 ngày và tuần'}
    :{label:'Xu hướng',tone:'gold',text:d>0?'hồi ngắn hạn, tuần còn yếu':'chỉnh ngắn hạn, tuần còn giữ'};
  return [trend,read('Dòng tiền',current?.cmf??null,'CMF dương','CMF âm'),
    read('Ngoại',net5(rows,symbol,asOf,'f'),'mua ròng 5 phiên','bán/không mua ròng 5 phiên'),
    read('Tự doanh',net5(rows,symbol,asOf,'p'),'mua ròng 5 phiên','bán/không mua ròng 5 phiên')];
}

export type TplusTier='BUY'|'PRICE'|'TRIGGER'|'BLOCKED';
export interface TplusPlan{symbol:string;tier:TplusTier;zone:{low:number;high:number};price:number;gap:number;stop:number;target:number;rr:number;next:string}
const TIER:Partial<Record<DecisionRecord['group'],TplusTier>>={READY:'BUY',PROBE:'BUY',PRICE:'PRICE',TRIGGER:'TRIGGER',POLICY:'BLOCKED',ECONOMICS:'BLOCKED',MULTIPLE:'BLOCKED'};
const ORDER:TplusTier[]=['BUY','PRICE','TRIGGER','BLOCKED'];

/** Mọi mã có kế hoạch giá hợp lệ, kể cả khi chưa được mua: ngày cổng đóng vẫn biết cần canh gì. */
export function tplusPlans(records:Iterable<DecisionRecord>):TplusPlan[]{
  const out:TplusPlan[]=[];
  for(const r of records){
    const tier=TIER[r.group],ticket=r.finalTicket??r.rawTicket,zone=ticketEntry(ticket);
    if(!tier||!ticket||!zone||r.price==null)continue;
    // Khoảng cách tới vùng mua: dương = giá đang trên vùng (chờ chỉnh), âm = dưới vùng (chờ vượt lên).
    const gap=r.price>zone.high?(r.price/zone.high-1)*100:r.price<zone.low?(r.price/zone.low-1)*100:0;
    out.push({symbol:r.symbol,tier,zone,price:r.price,gap,stop:ticket.sl,target:ticket.tp1,rr:ticket.netRR,next:r.nextCondition||r.reason});
  }
  return out.sort((a,b)=>ORDER.indexOf(a.tier)-ORDER.indexOf(b.tier)||Math.abs(a.gap)-Math.abs(b.gap)||b.rr-a.rr||a.symbol.localeCompare(b.symbol));
}

export type LongTier='GOM'|'CHO_GIA'|'YEU';
export interface LongPlan{symbol:string;tier:LongTier;styles:string[];price:number;zone:[number,number]|null;zoneFrom:string;yieldPct:number|null;ratio:number|null}
const LONG_ORDER:LongTier[]=['GOM','CHO_GIA','YEU'];

/**
 * Ứng viên nắm giữ: phải qua lọc chất lượng cơ bản, rồi có cổ tức đều (4–10%) hoặc định giá không quá tham chiếu.
 * Giá dưới MA20 tuần thì chỉ theo dõi, dù rẻ: đây là chỗ dễ gom phải bẫy giá trị.
 */
export function longPlans(records:readonly HorizonRecord[],analyses:ReadonlyMap<string,Analysis>,asOf:string):LongPlan[]{
  const bySymbol=new Map<string,HorizonRecord[]>();
  for(const r of records)if(r.evidence.session===asOf&&(r.horizon==='INCOME'||r.horizon==='HOLD_VALUE'))
    bySymbol.set(r.symbol,[...(bySymbol.get(r.symbol)??[]),r]);
  const out:LongPlan[]=[];
  for(const [symbol,rows] of bySymbol){
    const e=rows[0].evidence,a=analyses.get(symbol);
    if(!e.quality||e.price==null)continue;
    const income=!!e.incomeRegular&&e.yieldPct!=null&&e.yieldPct>=4&&e.yieldPct<10;
    const value=e.valuationRatio!=null&&e.valuationRatio>0&&e.valuationRatio<=1;
    if(!income&&!value)continue;
    const planned=rows.find(r=>r.zone);
    const support=a?.feed.sessionDate===asOf?a.technical.nearestSupport?.value:undefined;
    const zone:[number,number]|null=planned?.zone??(support!=null&&support<=e.price?[support,Math.min(e.price,support*1.03)]:null);
    const weekly=a?.feed.sessionDate===asOf?a.technical.bands.W.ma20:null;
    const tier:LongTier=weekly==null||e.price<weekly?'YEU':zone&&e.price>=zone[0]&&e.price<=zone[1]?'GOM':'CHO_GIA';
    out.push({symbol,tier,styles:[...(income?['Cổ tức']:[]),...(value?['Giá trị']:[])],price:e.price,zone,
      zoneFrom:planned?'engine':zone?'hỗ trợ gần + 3%':'chưa có',yieldPct:e.yieldPct,ratio:e.valuationRatio});
  }
  return out.sort((a,b)=>LONG_ORDER.indexOf(a.tier)-LONG_ORDER.indexOf(b.tier)||b.styles.length-a.styles.length||
    (a.ratio??9)-(b.ratio??9)||a.symbol.localeCompare(b.symbol));
}
