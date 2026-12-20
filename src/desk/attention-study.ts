import {sameStrategy} from './settings-key';
import type {Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix} from '../quant/dates';
import {attentionLiquidityBand} from '../recommend/attention-news';
import type {EditorialRead} from '../recommend/attention-news';
import type {AttentionRadarRead} from '../recommend/attention-radar';
import type {FrozenSessionPlan} from './session-plan';
import {reviewSessionPlan,SESSION_PLAN_HORIZON} from './session-plan-review';

export const ATTENTION_STUDY_RULE='ATTENTION-1';
export const ATTENTION_STUDY_CHANGE='tplus-attention-study-change';
const STORE='whole-universe';

export interface AttentionEventSource {
  label:string;url:string;page:number|null;evidence:string;standingSession:string|null;
}

export interface AttentionContext {
  technical:AttentionRadarRead;
  news:EditorialRead;
  originRadar:string|null;
  disclosureIds:string[];
  resilientEvent:string|null;
  eventKnownAt:number|null;
  eventSource:AttentionEventSource|null;
  adverseEvent:boolean;
  disclosureCoverage:boolean;
  sector:string|null;
  exchange:string|null;
}

export interface AttentionStudyRow {
  symbol:string;
  baseline:boolean;
  demand:boolean;
  quiet:boolean;
  news:EditorialRead['status'];
  newsCovered:number;
  newsCount:number|null;
  event:string|null;
  adverseEvent:boolean;
  disclosureCoverage:boolean;
  sector:string|null;
  exchange:string|null;
  liquidity:ReturnType<typeof attentionLiquidityBand>;
  liquidityBasis:AttentionRadarRead['liquidityBasis'];
  demandDay:string|null;
  zone:AttentionRadarRead['zone'];
  canAct:boolean;
  originRadar:string|null;
  priceCovered:boolean;
}

export interface AttentionStudy {
  id:string;
  version:typeof ATTENTION_STUDY_RULE;
  day:string;
  recordedAt:number;
  regime:'WEAK'|'OTHER'|'MISSING';
  newsSource:string|null;
  plan:FrozenSessionPlan;
  rows:AttentionStudyRow[];
}

export function attentionStudy(plan:FrozenSessionPlan,context:ReadonlyMap<string,AttentionContext>,regime:AttentionStudy['regime']):AttentionStudy {
  return {id:JSON.stringify([ATTENTION_STUDY_RULE, plan.id]),version:ATTENTION_STUDY_RULE,day:plan.day,
    recordedAt:plan.recordedAt,regime,newsSource:[...context.values()].find(value=>value.news.source)?.news.source??null,plan,
    rows:plan.scope.map(symbol=>{
      const row=context.get(symbol),technical=row?.technical;
      return {symbol,baseline:row?.originRadar==='PREPARING'||row?.originRadar==='HEATING',
        demand:technical?.demand==='FRESH',quiet:technical?.quiet==='QUIET',news:row?.news.status??'MISSING',
        newsCovered:row?.news.covered??0,newsCount:row?.news.count??null,event:row?.resilientEvent??null,
        adverseEvent:row?.adverseEvent??false,disclosureCoverage:row?.disclosureCoverage??false,
        sector:row?.sector??null,exchange:row?.exchange??null,
        liquidity:attentionLiquidityBand(technical?.avgValue20??null),liquidityBasis:technical?.liquidityBasis??null,
        demandDay:technical?.signalDay??null,zone:technical?.zone??'NO_TICKET',
        canAct:technical?.zone==='IN_ZONE'&&(technical.executionStatus==='READY'||technical.executionStatus==='PROBE'),
        originRadar:row?.originRadar??null,priceCovered:technical?.price!=null};
    })};
}

function openStudyDB():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('tplus-attention-research',1);
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error??Error('Không mở được kho nghiên cứu.'));
    request.onblocked=()=>reject(Error('Kho nghiên cứu đang bị khóa.'));
  });
}

export async function saveAttentionStudy(record:AttentionStudy):Promise<boolean> {
  const db=await openStudyDB();
  try {
    const inserted=await new Promise<boolean>((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),now=store.getKey(record.id);
      let created=false;
      now.onsuccess=()=>{if(now.result===undefined){store.add(record);created=true;}};
      tx.oncomplete=()=>resolve(created);
      tx.onabort=()=>reject(tx.error??Error('Lưu mẫu nghiên cứu bị hủy.'));
    });
    if(inserted)window.dispatchEvent(new Event(ATTENTION_STUDY_CHANGE));
    return inserted;
  } finally {db.close();}
}

export async function loadAttentionStudies():Promise<AttentionStudy[]> {
  const db=await openStudyDB();
  try {
    return await new Promise((resolve,reject)=>{
      const request=db.transaction(STORE).objectStore(STORE).getAll();
      request.onsuccess=()=>resolve((request.result as AttentionStudy[]).filter(item=>item.version===ATTENTION_STUDY_RULE)
        .sort((a,b)=>a.day.localeCompare(b.day)||a.recordedAt-b.recordedAt));
      request.onerror=()=>reject(request.error??Error('Chưa đọc được kho nghiên cứu.'));
    });
  } finally {db.close();}
}

const sameCohort=(a:FrozenSessionPlan,b:FrozenSessionPlan)=>sameStrategy(a.settingsKey,b.settingsKey)&&a.ruleVersion===b.ruleVersion&&
  a.mode===b.mode&&a.scope.join(',')===b.scope.join(',');
const resolvedOpen=new Set(['OPEN_IN_ZONE','OPEN_ABOVE_CAP','OPEN_BELOW_ZONE','NOT_TRIGGERED','EXPIRED','HALTED']);

function execution(record:AttentionStudy,row:AttentionStudyRow,related:AttentionStudy[],feeds:Record<string,Feed>,days:string[]) {
  const i=days.indexOf(record.day);
  if(i<0)return {known:false,hit:false,net:null};
  const subsequent=days.slice(i+1,i+SESSION_PLAN_HORIZON+1);
  const tracked=[record,...related.filter(other=>subsequent.includes(other.day))];
  const first=tracked.map(item=>({item,ticket:item.plan.rows.find(t=>t.symbol===row.symbol&&(t.priority==='BUY'||t.priority==='PROBE'))}))
    .find(x=>x.ticket);
  if(first?.ticket) {
    // Require observations on intervening sessions before claiming to know the first actionable date.
    const before=subsequent.filter(day=>day<first.item.day);
    if(before.some(day=>!tracked.some(item=>item.day===day&&item.rows.some(value=>value.symbol===row.symbol&&value.priceCovered))))
      return {known:false,hit:false,net:null};
    const result=reviewSessionPlan(first.item.plan,first.ticket,feeds);
    return {known:resolvedOpen.has(result.entry.state),hit:result.entry.state==='OPEN_IN_ZONE',net:result.trade.netPct};
  }
  const covered=subsequent.length===SESSION_PLAN_HORIZON&&subsequent.every(day=>tracked.some(item=>item.day===day&&
    item.rows.some(value=>value.symbol===row.symbol&&value.priceCovered)));
  return {known:covered,hit:false,net:null};
}

/** Same day, venue/sector and liquidity. Covers the whole archived cohort, including quiet misses. */
export function compareAttentionStudy(record:AttentionStudy,history:readonly AttentionStudy[],feeds:Record<string,Feed>) {
  const bm=feeds.VNINDEX;
  const days=bm&&!/DEMO/i.test(bm.source)?closedDaily(bm.candles,bm.fetchedAt).map(bar=>vnDateFromUnix(bar.time)):[];
  const related=history.filter(item=>item.day>record.day&&sameCohort(record.plan,item.plan));
  const rows=record.rows;
  const evaluations=new Map<string,ReturnType<typeof execution>>();
  function summarize(symbols:readonly AttentionStudyRow[]) {
    const values=symbols.map(row=>{
      const cached=evaluations.get(row.symbol);
      if(cached)return cached;
      const result=execution(record,row,related,feeds,days);
      evaluations.set(row.symbol,result);
      return result;
    });
    return {total:symbols.length,inZone:symbols.filter(row=>row.zone==='IN_ZONE').length,
      ready:symbols.filter(row=>row.canAct).length,known:values.filter(value=>value.known).length,
      eligible:values.filter(value=>value.hit).length,net:values.flatMap(value=>value.net==null?[]:[value.net])};
  }
  const baseline=rows.filter(row=>row.baseline);
  const comparisons=[
    {id:'quiet-demand',label:'Giao dịch trầm + cầu mới',include:(row:AttentionStudyRow)=>row.quiet&&row.demand,available:(row:AttentionStudyRow)=>row.priceCovered},
    {id:'editorial-demand',label:'Ít tin + cầu mới',include:(row:AttentionStudyRow)=>row.news==='LOW'&&row.demand,
      available:(row:AttentionStudyRow)=>row.news==='LOW'||row.news==='NORMAL'},
    {id:'editorial-only',label:'Ít tin, chưa có cầu mới',include:(row:AttentionStudyRow)=>row.news==='LOW'&&!row.demand,
      available:(row:AttentionStudyRow)=>row.news==='LOW'||row.news==='NORMAL'},
    {id:'disclosure',label:'Đứng vững sau sự kiện xác nhận',include:(row:AttentionStudyRow)=>!!row.event,
      available:(row:AttentionStudyRow)=>row.priceCovered&&row.disclosureCoverage},
    {id:'disclosure-only',label:'Có sự kiện bất lợi, chưa xác nhận đứng vững',include:(row:AttentionStudyRow)=>row.adverseEvent&&!row.event,
      available:(row:AttentionStudyRow)=>row.priceCovered&&row.disclosureCoverage},
  ].map(group=>{
    const candidates=rows.filter(group.include),controls=new Map<string,AttentionStudyRow>();
    const matched=candidates.filter(row=>{
      if(!row.sector||!row.exchange||!row.liquidity||!row.liquidityBasis)return false;
      const peers=baseline.filter(peer=>!group.include(peer)&&group.available(peer)&&peer.sector===row.sector&&peer.exchange===row.exchange&&
        peer.liquidity===row.liquidity&&peer.liquidityBasis===row.liquidityBasis);
      for(const peer of peers)controls.set(peer.symbol,peer);
      return peers.length>0;
    });
    return {id:group.id,label:group.label,all:summarize(candidates),matched:summarize(matched),controls:summarize([...controls.values()]),
      missing:rows.filter(row=>!group.available(row)).length};
  });
  return {baseline:summarize(baseline),fresh:summarize(rows.filter(row=>row.demand)),comparisons,scope:rows.length,quiet:rows.filter(row=>row.quiet).length,
    quietWithoutDemand:rows.filter(row=>row.quiet&&!row.demand).length,withoutNews:rows.filter(row=>row.newsCovered<20||row.newsCount==null).length};
}
