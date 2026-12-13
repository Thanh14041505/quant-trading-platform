import type {Analysis,Settings} from './model';
import {EXACT_SMART_PRESETS} from './smart-filters';import type {SmartId} from './smart-filters';
import {SMART_FAMILIES,familyIsLead,playbookIsLead,playbookFamilies} from './strategy-profile';import type {StrategyFamily} from './strategy-profile';
import {closedDaily} from './money-flow/pack';
export interface ConfluenceItem {id:string;name:string;family:StrategyFamily;families:readonly StrategyFamily[];frame:string;kind:'TRIGGER'|'PREPARE'|'RISK'|'CONTEXT';date:string|null;age:number|null;lead:boolean;reason:string}
export function confluenceRead(a:Analysis,s:Settings){
 const items:ConfluenceItem[]=[],seen=new Set<string>();let unready=0;
 const add=(r:ConfluenceItem)=>{const key=[r.id,r.frame,r.kind].join(':');if(!seen.has(key)){seen.add(key);items.push(r);}};
 for(const frame of ['D','W'] as const)for(const p of EXACT_SMART_PRESETS){
  const r=a.smartSnapshot?.reads[frame]?.[p.id];if(!r?.ready){unready++;continue;}const families=SMART_FAMILIES[p.id],family=families[0],lead=familyIsLead(families,s),date=r.timing?.signalDate??null,age=r.timing?.signalAge??null;
  if(r.buy||r.trigger)add({id:p.id,name:p.name,family,families,frame,kind:r.trigger?'TRIGGER':'PREPARE',date:r.trigger?date:null,age:r.trigger?age:null,lead,reason:r.reason});
  if(r.sell)add({id:p.id,name:p.name+' · điều kiện thoát',family,families,frame,kind:'RISK',date:r.asOf??null,age:null,lead,reason:r.reason+' Đây là điều kiện thoát theo rule nếu có vị thế, không phải lệnh short.'});
 }
 // Advanced live labels are admitted only when the final daily input was closed.
 const closed=closedDaily(a.feed.candles,a.feed.fetchedAt).length===a.feed.candles.length;
 if(closed){
  const push=(id:string,name:string,family:StrategyFamily,frame:string,reason:string,kind:ConfluenceItem['kind']='RISK')=>add({id,name,family,families:[family],frame,kind,date:a.feed.sessionDate,age:null,lead:familyIsLead([family],s),reason});
  if(a.technical.bands.D.maLoss)push('MA_LOSS','Hai close mất MA9','MA','D','Cảnh báo MA ngắn; đối chiếu họ chủ đạo và SL gốc, không tự phủ quyết mọi setup khung lớn.');
  for(const tf of a.technical.dgBroken)push('DG_BREAK','Mất DG quá dung sai','ICHIMOKU',tf,'Đường DG ở khung này đang bị vi phạm; một khung không đại diện tất cả khung. DG W/M có thể đang hình thành; chỉ tham khảo.',tf==='D'?'RISK':'CONTEXT');
  for(const tf of ['D','W','M'] as const)for(const d of a.research.frames[tf].divergences.filter(d=>d.kind.startsWith('bear')))push('DIV_'+d.indicator,'PK âm '+d.indicator,'DIVERGENCE',tf,`Pivot xác nhận ${new Date(d.confirmationTime*1000).toISOString().slice(0,10)}; đối chiếu hiệu lực và cấu trúc.`);
 }
 // Advanced indicator states are context/preparation, never manufactured entry events.
 if(closed){
  const state=(id:string,name:string,family:StrategyFamily,frame:string,reason:string,kind:ConfluenceItem['kind']='PREPARE')=>add({id,name,family,families:[family],frame,kind,date:a.feed.sessionDate,age:null,lead:familyIsLead([family],s),reason});
  for(const tf of ['D','W','M'] as const){
   const b=a.technical.bands[tf],provisional=tf!=='D'&&b.provisional;
   if(b.squeeze)state('BB_SQUEEZE','BB nén','BB',tf,'Trạng thái co biến động hiện hành, chưa phải hướng breakout.'+(provisional?' Nến khung lớn đang hình thành; chỉ tham khảo.':''),provisional?'CONTEXT':'PREPARE');
   if(b.maBase)state('MA_BASE','Nền MA9','MA',tf,'Giá bám MA9 theo bộ nâng cao; cần trigger riêng.'+(provisional?' Nến khung lớn đang hình thành; chỉ tham khảo.':''),provisional?'CONTEXT':'PREPARE');
  }
  for(const l of a.technical.levels.filter(l=>l.tested&&['TENKAN','KIJUN','DG65','DG129'].includes(l.kind)))state('TEST_'+l.id,'Test '+l.label,'ICHIMOKU',l.frame,'Đang giữ/test mốc theo bộ nâng cao; đây là trạng thái tại phiên scan, chưa là ngày kích hoạt. DG W/M có thể đang hình thành.',l.frame==='D'?'PREPARE':'CONTEXT');
  for(const tf of ['D','W','M'] as const)for(const d of a.research.frames[tf].divergences.filter(d=>d.kind.startsWith('bull')))state('DIV_'+d.indicator,'PK dương '+d.indicator,'DIVERGENCE',tf,`Pivot xác nhận ${new Date(d.confirmationTime*1000).toISOString().slice(0,10)}; đang có bằng chứng theo bộ nâng cao, chưa tự là entry.`);
 }
 for(const p of a.playbooks.filter(p=>p.candidate&&p.blockers.length)){
  const families=playbookFamilies(p);add({id:p.id,name:p.name+' · điều kiện chặn',family:families[0],families,frame:'Scanner',kind:'CONTEXT',date:a.feed.sessionDate,age:null,lead:playbookIsLead(p,s),reason:p.blockers.join('; ')});
 }
 const groups=(kind:ConfluenceItem['kind'])=>[...new Set(items.filter(i=>i.kind===kind).map(i=>i.family))];
 const positive=groups('TRIGGER'),prepare=groups('PREPARE'),negative=groups('RISK'),leadHits=items.filter(i=>i.lead&&['TRIGGER','PREPARE'].includes(i.kind)),newTriggers=items.filter(i=>i.kind==='TRIGGER'&&i.age!=null&&i.age<=3),mixed=positive.length>0&&negative.length>0;
 return {symbol:a.row.symbol,items,positive,prepare,negative,leadHits,newTriggers,mixed,unready,rawHits:items.filter(i=>i.kind!=='CONTEXT').length};
}

export const evidenceLabels={
  lead:'Có thiết lập của họ chủ đạo',multi:'≥ 2 họ kích hoạt',mixed:'Có cả kích hoạt và cảnh báo',
  risk:'Có rủi ro hoặc điều kiện thoát',new:'Kích hoạt mới ≤ 3 phiên ngày',
};
export function matchesEvidence(c:ReturnType<typeof confluenceRead>,filter:string){
  switch(filter){
    case 'lead':return c.leadHits.length>0;
    case 'multi':return c.positive.length>=2;
    case 'mixed':return c.mixed;
    case 'risk':return c.negative.length>0;
    case 'new':return c.newTriggers.length>0;
    default:return !filter||filter==='all';
  }
}
