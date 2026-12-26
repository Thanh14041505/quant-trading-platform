import {fillPrice,firstTouch,lockedSide,type Exchange} from '../quant/fills';
import type {Candle} from '../quant/types';
import {vnDateFromUnix as date} from '../quant/dates';
export interface FrozenLot{
 id:string;entry:number;day:string;shares:number;stop:number;buyFee:number;sellFee:number;slip:number;
 legs:{price:number;shares:number}[];
}
export type ExitBar={bar:Candle;board:Exchange;reference:number;sellable:boolean;nextStop?:number};
// Công cụ đối chứng cho lô đã khớp. Đầu vào cần lịch bán, giá tham chiếu và sàn từng ngày.
// Sau một lần chạm SL lúc bị khóa, yêu cầu thoát vẫn còn hiệu lực khi hàng về.
export function replayExit(lot:FrozenLot,history:ExitBar[],sellDays:ReadonlySet<string>=new Set()){
 const {entry,shares,legs}=lot;
 if(!lot.id||!/^\d{4}-\d{2}-\d{2}$/.test(lot.day)||!Number.isFinite(Date.parse(lot.day))||
  new Date(lot.day).toISOString().slice(0,10)!==lot.day||!Number.isSafeInteger(shares)||shares<=0||![entry,lot.stop].every(n=>Number.isFinite(n)&&n>0)||
  entry<=lot.stop||![lot.buyFee,lot.sellFee,lot.slip].every(n=>n>=0&&n<1&&Number.isFinite(n))||
  legs.some((l,i)=>!Number.isFinite(l.price)||l.price<=(legs[i-1]?.price??entry)||!Number.isSafeInteger(l.shares)||l.shares<=0)||
  legs.reduce((n,l)=>n+l.shares,0)>shares)throw Error('Sai cấu hình lô đóng băng');
 let remaining=shares,stop=lot.stop,prior=lot.day,next=0,pending:string|null=null;
 let signal:string|null=sellDays.has(lot.day)?lot.day:null;
 const trace=[];
 for(const {bar,board,reference,sellable,nextStop} of history){
  if(!remaining)break;
  const day=date(bar.time),before=stop;
  if(!day||day<=prior||!Number.isFinite(reference)||reference<=0||!['HOSE','HNX','UPCOM'].includes(board)||
   ![bar.high,bar.low,bar.close,bar.open].every(n=>Number.isFinite(n)&&n>0)||bar.low>Math.min(bar.open,bar.close)||
   bar.high<Math.max(bar.open,bar.close)||!Number.isFinite(bar.volume)||bar.volume<0||typeof sellable!=='boolean'||
   (nextStop!=null&&(!Number.isFinite(nextStop)||nextStop<=0)))throw Error('Sai phiên hoặc giá tham chiếu');
  prior=day;
  const leg=legs[next],hit=firstTouch(bar,stop,leg?.price??null);
  // Ý định chỉ được biết sau chốt phiên. Mở cửa kế tiếp mới có thể khớp.
  const deferred=pending!=null||signal!=null;
  if(hit?.barrier==='SL'&&!pending&&!signal)pending=day;
  const possible=sellable&&!lockedSide(bar,reference,board,'SELL');
  const reason=signal?'INTENT':pending?'SL':hit?'TP'+(next+1):null;
  const qty=possible&&reason?(signal||pending?remaining:leg.shares):0;
  const raw=deferred?bar.open:hit?.price;
  const fill=qty&&raw!=null?fillPrice(raw,'SELL',lot.slip,board):null;
  if(qty){remaining-=qty;if(!pending&&!signal)next++;}
  // Không dùng đỉnh trong phiên để nâng stop rồi xét ngược trên chính nến đó.
  if(!pending&&!signal&&remaining&&nextStop!=null)stop=Math.max(stop,nextStop);
  const detected=signal??pending??(hit?day:null);
  const sellAfterClose=sellDays.has(day);
  if(sellAfterClose&&remaining&&!signal&&!pending)signal=day;
  const blockedBy=!reason||possible?null:!sellable?'NOT_SELLABLE':bar.volume===0?'NO_VOLUME':'LOCKED_FLOOR';
  trace.push({day,before,reason,touchedOn:reason==='INTENT'?null:detected,detected,filledOn:qty?day:null,
   sellAfterClose,blockedBy,possible,qty,fill,remaining,stop,
   pnl:fill==null?null:qty*(fill*(1-lot.sellFee)-entry*(1+lot.buyFee))});
 }
 return {id:lot.id,remaining,pendingSince:remaining?signal??pending:null,trace,realized:trace.some(r=>r.qty)?trace.reduce((n,r)=>n+(r.pnl??0),0):null};
}
export function compareExit(lot:FrozenLot,bars:ExitBar[],sells:ReadonlySet<string>=new Set()){
 const half=Math.floor(lot.shares/200)*100;
 return {frozen:replayExit(lot,bars,sells),preset2R:replayExit({...lot,legs:half?[{shares:half,price:lot.entry+2*(lot.entry-lot.stop)}]:[]},bars,sells)};
}

// Cùng lô đầu kỳ, cùng lịch và chi phí. Không biến ngày thiếu quyết định thành ngày giữ.
export interface OpeningLot extends FrozenLot {symbol:string}
type Intent={symbol:string;variant:string;day:string;sell:boolean};
export function compareHeld(lot:OpeningLot,bars:ExitBar[],calendar:string[],trace:Intent[]){
 const dates=bars.map(b=>date(b.bar.time));
 if(!dates.length||calendar.some((d,i)=>i>0&&calendar[i-1]>=d)||
   !calendar.includes(dates.at(-1)!)||dates.join()!==calendar.filter(d=>d>lot.day&&d<=dates.at(-1)!).join())
   throw Error('Thiếu phiên theo lịch đối chiếu');
 const expected=new Set([...(calendar.includes(lot.day)?[lot.day]:[]),...dates]);
 return ['A0','A1','A2','A3'].map(variant=>{
  const rows=trace.filter(t=>t.variant===variant&&t.symbol===lot.symbol&&expected.has(t.day));
  if(rows.length!==expected.size||new Set(rows.map(t=>t.day)).size!==expected.size||rows.some(t=>typeof t.sell!=='boolean'))
   throw Error('Thiếu hoặc trùng ý định của '+variant+' · '+lot.symbol);
  const sells=new Set(rows.filter(t=>t.sell).map(t=>t.day));
  return {variant,...compareExit(lot,bars,sells)};
 });
}
