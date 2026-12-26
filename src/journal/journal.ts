import type {Feed} from '../model';
import type {Conclusion} from '../decision/daily-conclusion';
import {closedDaily} from '../money-flow/pack';
import {sessionIndex,vnDateFromUnix} from '../quant/dates';

/**
 * Sổ theo dõi tín hiệu: lưu cả mã MUA, CHỜ và BỊ KHOÁ để sau vài phiên biết cổng nào đang chặn đúng hay chặn nhầm.
 * Khác sổ Forward (chỉ lưu vé đã phát): ở đây lưu cả thứ KHÔNG được mua.
 * Kết quả là biến động giá đóng so với VNINDEX, KHÔNG phải lãi lỗ lệnh (không xét khớp, SL, phí).
 */
export const JOURNAL='tplus-signal-journal-v1';
export const HORIZONS=[3,5,10,15] as const;
export const GROUP_NAMES={buy:'Có thể mua',pending:'Canh phiên sau',locked:'Bị khoá'} as const;
export type Group=keyof typeof GROUP_NAMES;
export type Entry={scope?:readonly string[];id:string;symbol:string;session:string;observedAt:number;group:Group;setup:string;why:string;close:number};

const bars=(f?:Feed)=>f?closedDaily(f.candles,f.fetchedAt):[];

/** Chỉ ghi khi giá là của đúng phiên và đã chốt (tải từ 16:00), để không ghi giá giữa phiên. */
export function captureEntries(c:Conclusion,feeds:Record<string,Feed>,session:string,now:number):Entry[]{
 const closedAt=Date.parse(session+'T16:00:00+07:00');
 return (Object.keys(GROUP_NAMES) as Group[]).flatMap(group=>c[group].flatMap(r=>{
  const f=feeds[r.symbol];
  if(!f||f.sessionDate!==session||f.fetchedAt<closedAt||/demo/i.test(f.source))return [];
  const b=bars(f),i=sessionIndex(b,session);
  // id theo mã + phiên: lần quan sát đầu tiên được giữ, quét lại không ghi đè.
  return i<0?[]:[{id:r.symbol+'|'+session,symbol:r.symbol,session,observedAt:now,group,setup:r.setup,why:r.why,close:b[i].close}];
 }));
}

export type Score={group:Group;setup:string;total:number;scored:number;avg:number|null;excess:number|null;beat:number|null};
export function scoreJournal(entries:readonly Entry[],feeds:Record<string,Feed>,horizon:number):Score[]{
 const index=bars(feeds.VNINDEX),cache=new Map<string,ReturnType<typeof bars>>();
 const groups=new Map<string,{group:Group;setup:string;total:number;moves:number[];excess:number[]}>();
 for(const e of entries){
  const key=e.group+'|'+e.setup;
  const g=groups.get(key)??{group:e.group,setup:e.setup,total:0,moves:[],excess:[]};
  groups.set(key,g);g.total++;
  const b=cache.get(e.symbol)??bars(feeds[e.symbol]);cache.set(e.symbol,b);
  const i=sessionIndex(b,e.session),j=sessionIndex(index,e.session);
  if(i<0||j<0||!Number.isInteger(horizon)||horizon<1)continue;
  const indexExit=index[j+horizon];
  if(!indexExit)continue;
  const exit=b[sessionIndex(b,vnDateFromUnix(indexExit.time))];
  if(!exit||![exit.close,b[i].close,indexExit.close,index[j].close].every(x=>Number.isFinite(x)&&x>0))continue;
  // Lấy giá vào từ cùng chuỗi giá hiện tại để điều chỉnh cổ tức không làm lệch tỷ suất.
  const move=(exit.close/b[i].close-1)*100;
  g.moves.push(move);g.excess.push(move-(indexExit.close/index[j].close-1)*100);
 }
 const mean=(v:number[])=>v.length?v.reduce((a,x)=>a+x,0)/v.length:null;
 return [...groups.values()].map(g=>({group:g.group,setup:g.setup,total:g.total,scored:g.moves.length,
  avg:mean(g.moves),excess:mean(g.excess),beat:g.excess.length?100*g.excess.filter(x=>x>0).length/g.excess.length:null}))
  .sort((a,b)=>a.group.localeCompare(b.group)||b.total-a.total||a.setup.localeCompare(b.setup));
}
