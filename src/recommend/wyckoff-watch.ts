import {validLongLevels} from '../execution';
import type {Analysis,Ticket} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import {matchesWyckoffView as matchesPhaseView} from '../strategy-lab/wyckoff-display';
import type {WyckoffPhaseRead} from '../strategy-lab/wyckoff-phase';
import {recommendationTicket,type RecommendReport,type TplusExecution} from './engine';
import {sessionEntry} from './session-opportunities';

export type WyckoffWatchView = 'watch'|'risk'|'all';
export const WYCKOFF_FOCUS_LIMIT = 5;

type WatchAnalysis = Pick<Analysis,'row'|'feed'|'decision'|'ticket'|'reason'|'priceBasis'|'wyckoffPhase'>;
type WatchReport = Pick<RecommendReport,'asOf'|'provisional'|'tplusExecution'>;

type PlanState = 'READY'|'PROBE'|'WAIT_PRICE'|'WAIT_CONFIRM'|'WAIT_TICKET'|'THIN_REWARD'|'STALE'|'OBSERVE'|'RISK'|'CLOSED';
export const WYCKOFF_PLAN_LABELS: Record<PlanState,string> = {
  READY:'T+ hiện đủ điều kiện',
  PROBE:'T+ hiện ở mức thăm dò',
  WAIT_PRICE:'Chờ giá về vùng',
  WAIT_CONFIRM:'Chờ xác nhận',
  WAIT_TICKET:'Chờ kế hoạch T+',
  THIN_REWARD:'Chưa đủ biên ròng',
  STALE:'Chờ dữ liệu cùng phiên',
  OBSERVE:'Quan sát cấu trúc',
  RISK:'Cảnh giác áp lực cung',
  CLOSED:'Pha đã kết thúc',
};

export interface WyckoffWatchRow {
  symbol:string;
  read:WyckoffPhaseRead;
  day:string;
  focus:boolean;
  risk:boolean;
  quote:number|null;
  execution:TplusExecution|undefined;
  ticket:Ticket|null;
  entry:ReturnType<typeof sessionEntry>;
  state:PlanState;
  reason:string;
}

const PLAN_RANK: Record<PlanState,number> = {
  READY:0, PROBE:1, WAIT_PRICE:2, WAIT_CONFIRM:3, WAIT_TICKET:4,
  THIN_REWARD:5, RISK:6, OBSERVE:7, STALE:8, CLOSED:9,
};

export function matchesWyckoffView(row:WyckoffWatchRow, view:WyckoffWatchView) {
  return view==='watch' ? row.focus : view==='risk' ? row.risk : true;
}

function phaseMatchesSession(a:WatchAnalysis, day:string, report:WatchReport) {
  return day===report.asOf&&day===a.feed.sessionDate&&!report.provisional&&
    !a.priceBasis?.provisional&&!a.priceBasis?.needsRefresh&&!a.priceBasis?.benchmarkNeedsRefresh;
}

function planning(a:WatchAnalysis, read:WyckoffPhaseRead, sameSession:boolean, report:WatchReport, mode:'live'|'demo', minRR:number) {
  const base: Pick<WyckoffWatchRow,'execution'|'ticket'|'entry'> = {execution:undefined,ticket:null,entry:null};
  const observation = (state:PlanState,reason:string) => ({...base,state,reason});
  if (read.status!=='ACTIVE') return observation('CLOSED',read.summary);
  if (!sameSession) return observation('STALE','Đối chiếu nến D1 đã chốt của mã và thị trường trước khi đọc ticket.');
  if (read.bias==='DISTRIBUTION') return observation('RISK','Kiểm tra rủi ro vị thế khi giá kiểm tra lại hỗ trợ hoặc bật yếu về vùng cung.');
  if (read.bias!=='ACCUMULATION'||(read.phase!=='C'&&read.phase!=='D')) return observation('OBSERVE',read.next);
  if (mode==='demo') return observation('OBSERVE','Dữ liệu demo dùng để xem cách đọc pha và cấu trúc.');
  const execution=report.tplusExecution.get(a.row.symbol);
  const reason=execution?.gates[0]?.detail || a.reason;
  if (!execution||execution.excluded) return observation('WAIT_TICKET',reason || 'Chưa có kết quả xét mua cùng phiên.');
  const ticket=recommendationTicket(a,execution);
  if (!ticket||ticket.state==='INVALIDATED'||ticket.state==='TARGET_PASSED'||
      !validLongLevels(ticket.low,ticket.high,ticket.sl,ticket.tp1,ticket.tp2)||
      !(a.row.price>ticket.sl&&a.row.price<ticket.tp1)) {
    return observation('WAIT_TICKET',reason || 'Chưa có ticket T+ còn hiệu lực cho giá hiện tại.');
  }
  const entry=sessionEntry(ticket);
  const plan = (state:PlanState, reasonText:string) => ({execution,ticket,entry,state,reason:reasonText});
  if (!entry) return plan('THIN_REWARD','Trần mua sau chi phí nằm dưới vùng vào của ticket.');
  if (a.row.price>entry.high||a.row.price<entry.low) {
    return plan('WAIT_PRICE',a.row.price>entry.high?'Giá phiên vượt mép trên vùng vào khả thi.':'Giá phiên đang dưới vùng vào của ticket.');
  }
  if (read.phase==='C') {
    const tested=read.events.some(event=>event.kind==='TEST'&&event.phase==='C');
    return plan('WAIT_CONFIRM',tested
      ? 'Đã có kiểm thử pha C, chờ xác nhận hướng thoát nền.'
      : 'Chờ kiểm thử lại sau nhịp xuyên biên của pha C.');
  }
  if (ticket.state!=='IN_ZONE') return plan('WAIT_CONFIRM',reason || 'Chờ trạng thái ticket xác nhận giá trong vùng.');
  if (ticket.netRRNow==null||!Number.isFinite(ticket.netRRNow)||(ticket.netRRNow<(ticket.requiredRR??minRR))) {
    return plan('THIN_REWARD','R:R ròng tại giá phiên chưa đạt ngưỡng của ticket.');
  }
  if (execution.status==='READY') return plan('READY','Kết quả xét mua T+ hiện hành đã qua các điều kiện.');
  if (execution.status==='PROBE') return plan('PROBE','Kết quả xét mua T+ hiện hành đang cho phép thăm dò.');
  return plan('WAIT_CONFIRM',reason || 'Chờ điều kiện xác nhận của Scanner và Khuyến nghị.');
}

export function buildWyckoffWatch(analyses:readonly WatchAnalysis[],report:WatchReport,mode:'live'|'demo',minRR:number) {
  const rows = new Map<string,WyckoffWatchRow>();
  for (const a of analyses) {
    const read=a.wyckoffPhase, symbol=a.row.symbol;
    if (!read?.phase||!read.asOf||rows.has(symbol)) continue;
    const day=vnDateFromUnix(read.asOf);
    const sameSession=phaseMatchesSession(a,day,report);
    rows.set(symbol,{
      symbol,read,day,quote:day===a.feed.sessionDate ? a.row.price : null,
      focus:sameSession&&(matchesPhaseView(read,'wyckoff:acc-c')||matchesPhaseView(read,'wyckoff:acc-d')),
      risk:sameSession&&matchesPhaseView(read,'wyckoff:risk'),
      ...planning(a,read,sameSession,report,mode,minRR),
    });
  }
  return [...rows.values()].sort((a,b)=>
    PLAN_RANK[a.state]-PLAN_RANK[b.state] || b.day.localeCompare(a.day) ||
    Number(b.read.phase==='D')-Number(a.read.phase==='D') ||
    (b.read.phaseAt??0)-(a.read.phaseAt??0) || a.symbol.localeCompare(b.symbol));
}
