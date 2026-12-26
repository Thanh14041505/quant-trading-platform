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
export function replayExit(lot:FrozenLot,history:ExitBar[]){
 const {entry,shares,legs}=lot;
 if(!lot.id||!Number.isSafeInteger(shares)||shares<=0||![entry,lot.stop].every(n=>Number.isFinite(n)&&n>0)||
  entry<=lot.stop||![lot.buyFee,lot.sellFee,lot.slip].every(n=>n>=0&&n<1&&Number.isFinite(n))||
  legs.some((l,i)=>!Number.isFinite(l.price)||l.price<=(legs[i-1]?.price??entry)||!Number.isSafeInteger(l.shares)||l.shares<=0)||
  legs.reduce((n,l)=>n+l.shares,0)>shares)throw Error('Sai cấu hình lô đóng băng');
 let remaining=shares,stop=lot.stop,prior=lot.day,next=0,pending:string|null=null;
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
  const deferred=pending!=null;
  if(hit?.barrier==='SL'&&!pending)pending=day;
  const possible=sellable&&!lockedSide(bar,reference,board,'SELL');
  const reason=pending?'SL':hit?'TP'+(next+1):null;
  const qty=possible&&reason?(pending?remaining:leg.shares):0;
  const raw=deferred?bar.open:hit?.price;
  const fill=qty&&raw!=null?fillPrice(raw,'SELL',lot.slip,board):null;
  if(qty){remaining-=qty;if(!pending)next++;}
  // Không dùng đỉnh trong phiên để nâng stop rồi xét ngược trên chính nến đó.
  if(!pending&&remaining&&nextStop!=null)stop=Math.max(stop,nextStop);
  trace.push({day,before,reason,touchedOn:pending??(hit?day:null),possible,qty,fill,remaining,stop,
   pnl:fill==null?null:qty*(fill*(1-lot.sellFee)-entry*(1+lot.buyFee))});
 }
 return {id:lot.id,remaining,trace,realized:trace.some(r=>r.qty)?trace.reduce((n,r)=>n+(r.pnl??0),0):null};
}
export function compareExit(lot:FrozenLot,bars:ExitBar[]){
 const half=Math.floor(lot.shares/200)*100;
 return {frozen:replayExit(lot,bars),preset2R:replayExit({...lot,legs:half?[{shares:half,price:lot.entry+2*(lot.entry-lot.stop)}]:[]},bars)};
}
