import {transferBoard} from '../quant/hnx-transfer';
import type {DecisionRun} from '../decision/record';
import type {HorizonRun} from '../decision/horizons';
import type {Feed} from '../model';
import {ticketEntry} from '../execution';

export function dailyCoverage(scope:readonly string[],feeds:Record<string,Feed>,day:string,ready:ReadonlySet<string>,boards:Readonly<Record<string,string|undefined>>){
 const groups=new Map<string,{board:string;requested:number;received:number;sameDay:number;analyzed:number}>();
 const basis=new Map<string,number>();
 for(const symbol of new Set(scope)){
  if(symbol==='VNINDEX'||symbol==='VN30')continue;
  const feed=feeds[symbol],board=transferBoard(symbol,day)||boards[symbol]||'Chưa rõ sàn';
  const row=groups.get(board)??{board,requested:0,received:0,sameDay:0,analyzed:0};
  row.requested++;
  if(feed){
   row.received++;
   if(feed.sessionDate===day){
    row.sameDay++;
    if(ready.has(symbol))row.analyzed++;
    const key=feed.priceBasis??'Chưa rõ cơ sở giá';
    basis.set(key,(basis.get(key)??0)+1);
   }
  }
  groups.set(board,row);
 }
 return {boards:[...groups.values()].sort((a,b)=>a.board.localeCompare(b.board)),basis:[...basis]};
}

export function dailyReport(run:DecisionRun,horizons?:HorizonRun){
 return {schema:1,kind:'DAILY_INVESTMENT_REPORT',asOf:run.snapshot.asOf,decision:run,
  horizons:horizons?.parentRevision===run.id?horizons:null} as const;
}

export function dailyCsv({decision:run,horizons}:ReturnType<typeof dailyReport>){
 const header=['id','tplus_revision','horizon_revision','as_of_ict','observed_at_utc','mode','symbol','horizon','raw_status',
  'status','source','setup','group','allocation_status','price_vnd','entry_low_vnd','entry_high_vnd','sl_vnd',
  'tp1_vnd','tp2_vnd','net_rr','hypothetical_shares','valid_until','yield_pct','reason','next_condition'];
 const tplus=run.records.map(r=>{
  const zone=ticketEntry(r.finalTicket),t=r.finalTicket;
  const prefix=[r.id,run.id,null,run.snapshot.asOf,new Date(run.observedAt).toISOString(),run.snapshot.mode];
  return [...prefix,r.symbol,r.horizon,r.rawStatus,r.finalStatus,r.source,r.candidates.find(c=>c.id===r.selectedId)?.setupId,r.group,
   r.allocationStatus,r.price,zone?.low,zone?.high,t?.sl,t?.tp1,t?.tp2,t?.netRR,t?.shares,t?.validUntilSession,null,r.reason,r.nextCondition];
 });
 const research=horizons?.records.map(r=>[
  r.id,run.id,horizons.id,run.snapshot.asOf,new Date(horizons.observedAt).toISOString(),run.snapshot.mode,
  r.symbol,r.horizon,null,r.status,r.source,null,null,'RESEARCH',r.evidence.price,r.zone?.[0],r.zone?.[1],r.stop,
  null,null,null,null,null,r.evidence.yieldPct,r.reason,null,
 ])??[];
 // Preserve numerical negatives. Escape text that a spreadsheet could evaluate.
 const cell=(value:unknown)=>{
  const s=String(value??'');
  const safe=typeof value==='string'&&/^[\s\uFEFF]*[=+@-]/.test(s)?"'"+s:s;
  return '"'+safe.replaceAll('"','""')+'"';
 };
 return [header,...tplus,...research].map(row=>row.map(cell).join(',')).join('\r\n');
}
