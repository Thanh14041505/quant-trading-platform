import type {Candle} from '../quant/types';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex,vnDateFromUnix} from '../quant/dates';
import {chandelierStop} from '../alpha/chandelier';
import {manageConfig} from '../alpha/manage';
import {boardFor,limitsFor,presets,type PlanKind} from '../entry-pricing';
import {nextLeg} from '../position-policy';
import {price,type Settings,type Feed} from '../model';

export type Holding={symbol:string;opened:string;qty:number;sold:number;basis:number;adjusted?:boolean;verified:boolean};
export type HoldingAction='BÁN'|'CHỐT MỘT PHẦN'|'GIỮ'|'CẦN KHAI SL'|'KIỂM TRA DỮ LIỆU';
export type Verdict={symbol:string;action:HoldingAction;detail:string;close:number|null;pnlPct:number|null;stop:number|null};
const order:HoldingAction[]=['BÁN','CHỐT MỘT PHẦN','CẦN KHAI SL','KIỂM TRA DỮ LIỆU','GIỮ'];
export const sortVerdicts=(v:Verdict[])=>[...v].sort((a,b)=>order.indexOf(a.action)-order.indexOf(b.action)||a.symbol.localeCompare(b.symbol));

/**
 * Việc cần làm cho MỘT vị thế đang giữ, xét trên nến ngày đã chốt, để hành động ở phiên kế tiếp.
 * Dùng đúng mốc SL/TP người dùng đã lưu và cùng công thức trailing với PositionGuide,
 * để bảng tổng và phần chi tiết không bao giờ nói ngược nhau.
 * Thứ tự ưu tiên: cắt lỗ trước, chốt lãi sau, cuối cùng mới là giữ.
 */
export function holdingVerdict(p:Holding,form:Record<string,string>,feed:Feed|undefined,s:Settings):Verdict{
 const cost=p.basis/p.qty;
 const bars:Candle[]=feed?closedDaily(feed.candles,feed.fetchedAt):[];
 const last=bars.at(-1);
 const close=last?.close??null,pnlPct=close!=null?(close/cost-1)*100:null;
 const out=(action:HoldingAction,detail:string,stop:number|null=null):Verdict=>({symbol:p.symbol,action,detail,close,pnlPct,stop});
 if(!feed||!last||!p.verified||p.adjusted)return out('KIỂM TRA DỮ LIỆU','Thiếu giá, chưa xác minh hoặc giá vốn đã điều chỉnh do cổ phiếu thưởng.');
 const sl=+(form.sl??0),tp1=+(form.tp1??0),tp2=+(form.tp2??0);
 if(!(sl>0&&sl<cost))return out('CẦN KHAI SL','Mở mục theo dõi của mã này, nhập SL gốc (dưới giá vốn) rồi bấm Lưu mốc.');
 const kind=Object.hasOwn(presets,form.kind??'')?form.kind as PlanKind:'SWING';
 const board=boardFor(s,p.symbol,vnDateFromUnix(last.time)),rules=limitsFor(kind,s,board);
 const entry=sessionIndex(bars,p.opened);
 const trail=chandelierStop(feed.candles,entry,sl,manageConfig.period,rules.trailAtr??manageConfig.multiple,feed.fetchedAt,{cost,board,settings:s});
 if(!trail)return out('KIỂM TRA DỮ LIỆU','Chưa có nến đã chốt từ ngày mua.');
 // T+2,5: mua ngày D thì sớm nhất bán được chiều D+2, tức cần ít nhất 1 nến sau ngày mua.
 const locked=bars.length-1-entry<1?' Hàng chưa về: chưa bán được ở phiên kế tiếp.':'';
 const asOf=' (theo nến '+trail.knownOn+')';
 if(trail.hit||last.close<=trail.stop)return out('BÁN',(trail.hit?'Đã chạm SL ngày '+trail.hit:'Giá đóng dưới SL '+price(trail.stop))+asOf+'. Đối chiếu sổ lệnh.'+locked,trail.stop);
 const leg=tp1>cost?nextLeg(p.qty+p.sold,p.sold,tp1,tp2,rules):null;
 if(leg&&last.close>=leg.target)return out('CHỐT MỘT PHẦN','Đạt '+leg.label+': bán '+leg.quantity+' CP quanh '+price(leg.target)+asOf+'.'+locked,trail.stop);
 return out('GIỮ','SL hiện tại '+price(trail.stop)+(leg?', mốc chốt kế tiếp '+price(leg.target):'')+asOf+'.',trail.stop);
}
