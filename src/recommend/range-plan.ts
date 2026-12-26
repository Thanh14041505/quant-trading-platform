import {weeklyAtr,holdConfig} from './hold-stage2';
import {estimate} from '../entry-pricing';
import {bufferedStop,boardFor,limitsFor} from '../entry-pricing';
import type {Feed,Settings} from '../model';
import {closedDaily} from '../money-flow/pack';
import {dailyAtr,heldRetest,supportStop} from '../risk-levels';
import {confirmedHighTargets} from '../trade-structure';
import {rangeEntry,type Resistance} from './range-entry';

type Zone=[number,number];
type PlanInput={
  stageStop?:number;kind?:'HOLD'|'BASE'|'PROBE';symbol?:string;
  reference:Zone|null;price:number;feed:Feed;settings:Settings;
  minimumNetPct?:number; barriers:Resistance[];confirmedReclaim?:number;projection?:number;
};

export function rangePlan({kind,stageStop,symbol,reference,price,feed,settings,barriers,confirmedReclaim,projection,minimumNetPct}:PlanInput) {
  const candles=closedDaily(feed.candles,feed.fetchedAt);
  const atr=dailyAtr(candles);
  let anchor=reference?.[0],reason='đáy vùng quan sát';
  if(reference&&confirmedReclaim&&atr){
    const test=heldRetest(candles,confirmedReclaim,atr);
    if(test&&test>reference[0]&&confirmedReclaim-reference[0]>atr){
      anchor=test;
      reference=[test,confirmedReclaim+.25*atr];
      reason='đáy kiểm định lại sau khi vượt mốc xác nhận';
    }
  }
  const policy=kind&&settings.planMode!=='CLASSIC'?limitsFor(kind,settings,boardFor(settings,symbol,feed.sessionDate)):undefined;
  const weekly=kind==='HOLD'&&settings.alphaHold&&policy;
  const atrW=weekly?weeklyAtr(candles):null;
  const baseStop=anchor?stageStop??(atrW?Math.floor(anchor-Math.max(holdConfig.stopFloor*anchor,holdConfig.atrStop*atrW)):supportStop(anchor,atr)):null;
  const stop=baseStop&&policy&&!stageStop?bufferedStop(baseStop,atrW??atr??0,price,policy):baseStop;
  const swings=atr?confirmedHighTargets(candles,atr)
    .filter(level=>level.major&&level.value>price)
    .map(level=>({price:level.value,source:level.label})):[];
  // Keep the nearest actual barrier even when the economics there are poor.
  const overhead=[...barriers,...swings];
  const read=rangeEntry(reference,stop,price,overhead,settings,atr,minimumNetPct,
    policy);
  read.stopBasis=atr?'Dưới '+reason+' · đệm lớn hơn giữa 0,5 ATR14 và 0,5%':'Chưa đủ ATR14 · đệm 3%';
  if(weekly){
   read.stopBasis=stageStop?'Stage 2 · dưới đỉnh nền 1,5 ATR tuần, giới hạn ở đáy nền':atrW?
    'Dưới hỗ trợ · đệm 1 ATR tuần hoặc ít nhất 1%':'Thiếu ATR tuần · '+read.stopBasis;
   const risk=anchor&&stop&&read.resistance?estimate(anchor,stop,read.resistance.price,settings,weekly.board):null;
   if(risk&&risk.netLossPct>weekly.maxLoss){
    read.constraint='Stop quá xa so với giới hạn lỗ '+weekly.maxLoss+'%';
    read.entry=null;
    if(read.state!=='INVALIDATED')read.state='THIN_REWARD';
   }
  }
  if(stop&&baseStop&&stop!==baseStop)read.stopBasis+=' · thêm đệm hồ sơ '+(baseStop-stop)+' đ';
  read.atr=atr;
  if(!reference||!read.resistance||['TARGET_PASSED','INVALIDATED','NO_LEVELS'].includes(read.state))return {stop,read};
  const top=read.resistance.price;
  const next=overhead.filter(x=>x.price>top+Math.max(top*.0075,(atr??0)*.5))
    .sort((a,b)=>a.price-b.price)[0];
  const projected=projection&&projection>top?projection:null;
  // An extension is a separate scenario. It cannot change today's admissible entry.
  if(next||projected){
    read.next=next&&(!projected||next.price<=projected)?next:{price:projected!,source:'Dự phóng theo chiều cao cấu trúc'};
  }
  return {stop,read};
}

// Use the closest active D1 swing or observed 52-week high. Never extrapolate
// a valuation multiple or add a future dividend to the price objective.
export function holdRoom(reference:Zone,feed:Feed,s:Settings,symbol?:string){
 const c=closedDaily(feed.candles,feed.fetchedAt);
 const price=c.at(-1)?.close??0;
 const high=Math.max(...c.slice(-253,-1).map(b=>b.high));
 const plan=rangePlan({kind:"HOLD",symbol,reference,price,feed,settings:{...s,minRR:Math.max(1.5,s.minRR)},minimumNetPct:5,
  barriers:c.length>=252&&high>price?[{price:high,source:'Đỉnh trước hôm nay · '+Math.min(252,c.length-1)+' phiên'}]:[]});
 if(plan.read.atr&&!s.alphaHold)plan.read.stopBasis='Dưới hỗ trợ · đệm lớn hơn giữa 0,5 ATR14 và 0,5%';
 return plan;
}
