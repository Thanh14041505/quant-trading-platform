import {sessionClose} from '../session-clock.mjs';
import {LIQUIDITY,liquidity20} from '../liquidity';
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
export const HORIZONS=[3,5,10,15,20] as const;
export const GROUP_NAMES={buy:'Có thể mua',pending:'Canh phiên sau',locked:'Bị khoá'} as const;
export type Group=keyof typeof GROUP_NAMES;
export type Entry={scope?:readonly string[];id:string;symbol:string;session:string;observedAt:number;group:Group;setup:string;why:string;close:number};

const bars=(f?:Feed)=>f?closedDaily(f.candles,f.fetchedAt):[];

/** Chỉ ghi khi giá là của đúng phiên và đã chốt (tải từ 15:00), để không ghi giá giữa phiên. */
export function captureEntries(c:Conclusion,feeds:Record<string,Feed>,session:string,now:number):Entry[]{
 const closedAt=sessionClose(session);
 return (Object.keys(GROUP_NAMES) as Group[]).flatMap(group=>c[group].flatMap(r=>{
  const f=feeds[r.symbol];
  if(!f||f.sessionDate!==session||f.fetchedAt<closedAt||/demo/i.test(f.source))return [];
  const b=bars(f),i=sessionIndex(b,session);
  // id theo mã + phiên: lần quan sát đầu tiên được giữ, quét lại không ghi đè.
  return i<0?[]:[{id:r.symbol+'|'+session,symbol:r.symbol,session,observedAt:now,group,setup:r.setup,why:r.why,close:b[i].close}];
 }));
}

export type Score={vsPeers:number|null;peerSamples:number;crossed:number;group:Group;setup:string;total:number;scored:number;pending:number;missing:number;avg:number|null;excess:number|null;beat:number|null};
export function scoreJournal(entries:readonly Entry[],feeds:Record<string,Feed>,horizon:number):Score[]{
 const index=bars(feeds.VNINDEX),cache=new Map<string,ReturnType<typeof bars>>();
 const groups=new Map<string,{group:Group;setup:string;total:number;pending:number;missing:number;peers:number[];crossed:number;moves:number[];excess:number[]}>();
 const medians=new Map<string,number|null>();
 // Khóa rổ ở ngày ghi nhận. Không thay mã mất dữ liệu bằng mã còn lại.
 function peerMedian(e:Entry,j:number,end:string){
  if(!e.scope?.length||j<19)return null;
  const key=JSON.stringify([e.scope,e.session,end]);
  if(medians.has(key))return medians.get(key)!;
  const moves:number[]=[];
  for(const symbol of e.scope){
   const feed=feeds[symbol];
   if(!feed||/demo/i.test(feed.source))return null;
   const c=cache.get(symbol)??bars(feed);cache.set(symbol,c);
   const at=sessionIndex(c,e.session);
   if(at<19||c.slice(at-19,at+1).some((b,k)=>vnDateFromUnix(b.time)!==vnDateFromUnix(index[j-19+k].time)))return null;
   const {avgValue20}=liquidity20(feed,c.slice(at-19,at+1),e.observedAt);
   if(avgValue20==null)return null;
   if(avgValue20<LIQUIDITY.entry)continue;
   const exit=c[sessionIndex(c,end)];
   if(!exit||!(exit.close>0&&c[at].close>0))return null;
   moves.push(100*(exit.close/c[at].close-1));
  }
  moves.sort((a,b)=>a-b);
  const n=moves.length,median=n?(moves[Math.floor(n/2)]+moves[Math.floor((n-1)/2)])/2:null;
  medians.set(key,median);
  return median;
 }
 for(const e of entries){
  const key=e.group+'|'+e.setup;
  const g=groups.get(key)??{group:e.group,setup:e.setup,total:0,pending:0,missing:0,peers:[],crossed:0,moves:[],excess:[]};
  groups.set(key,g);g.total++;
  const b=cache.get(e.symbol)??bars(feeds[e.symbol]);cache.set(e.symbol,b);
  const i=sessionIndex(b,e.session),j=sessionIndex(index,e.session);
  if(i<0||j<0||!Number.isInteger(horizon)||horizon<1||
   [feeds[e.symbol],feeds.VNINDEX].some(feed=>/demo/i.test(feed?.source??''))){g.missing++;continue;}
  const indexExit=index[j+horizon];
  if(!indexExit){g.pending++;continue;}
  const exit=b[sessionIndex(b,vnDateFromUnix(indexExit.time))];
  if(!exit||![exit.close,b[i].close,indexExit.close,index[j].close].every(x=>Number.isFinite(x)&&x>0)){g.missing++;continue;}
  // Lấy giá vào từ cùng chuỗi giá hiện tại để điều chỉnh cổ tức không làm lệch tỷ suất.
  const move=(exit.close/b[i].close-1)*100;
  const end=vnDateFromUnix(indexExit.time),median=peerMedian(e,j,end);
  if(median!=null)g.peers.push(move-median);
  if(e.session<'2026-12-28'&&end>='2026-12-28')g.crossed++;
  g.moves.push(move);g.excess.push(move-(indexExit.close/index[j].close-1)*100);
 }
 const mean=(v:number[])=>v.length?v.reduce((a,x)=>a+x,0)/v.length:null;
 return [...groups.values()].map(g=>({group:g.group,setup:g.setup,total:g.total,scored:g.moves.length,pending:g.pending,missing:g.missing,
  vsPeers:mean(g.peers),peerSamples:g.peers.length,crossed:g.crossed,avg:mean(g.moves),excess:mean(g.excess),beat:g.excess.length?100*g.excess.filter(x=>x>0).length/g.excess.length:null}))
  .sort((a,b)=>a.group.localeCompare(b.group)||b.total-a.total||a.setup.localeCompare(b.setup));
}
