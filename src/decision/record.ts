import type {Analysis,Settings,Ticket} from '../model';
import {fullBuyGates,ticketEntry,type BuyGate,type DecisionCode} from '../execution';
import type {TplusExecution} from '../recommend/engine';
import type {FocusRead} from '../focus';
import {distinctGates,stageTrace,traceGate,type GateTrace} from './trace';
import {POLICY_VERSION,type ScanSnapshot} from './snapshot';

export type FinalStatus=TplusExecution['status']|'UNKNOWN';
export type OpportunityGroup='READY'|'PROBE'|'PRICE'|'TRIGGER'|'POLICY'|'ECONOMICS'|'MULTIPLE'|'NO_PLAN'|'DATA';
export interface Candidate {
 id:string;setupId:string;source:'SCANNER'|'STRUCTURE';rawDecision:string;
 name:string;trigger:string;triggerOk:boolean;signalAt:string|null;confirmedAt:string|null;
 ticket:Ticket|null;conflicts:string[];
}
export interface DecisionRecord {
 id:string;runId:string;symbol:string;horizon:'TPLUS';policyVersion:string;
 rawStatus:DecisionCode|null;finalStatus:FinalStatus;source:'SCANNER'|'STRUCTURE'|null;
 selectedId:string|null;candidateIds:string[];candidates:Candidate[];
 rawTicket:Ticket|null;finalTicket:Ticket|null;price:number|null;reason:string;
 gates:GateTrace[];diagnosticGates:BuyGate[];fullBuyComplete:boolean;
 screened:boolean;setup:boolean;group:OpportunityGroup;nextCondition:string;
 heldContext:{action:FocusRead['held'];reason:string;conditional:true}|null;
 allocationStatus:'HYPOTHETICAL';validUntil:null;
}
export interface DecisionRun {
 id:string;observedAt:number;snapshot:ScanSnapshot;records:DecisionRecord[];
}
export function executableTicket(a:Analysis,x:TplusExecution):Ticket|null {
 return x.sized??(x.source==='STRUCTURE'?x.structure?.ticket??null:a.ticket);
}
export function classifyOpportunity(status:FinalStatus,ticket:Ticket|null,price:number|null,
 gates:readonly BuyGate[],complete:boolean,raw:DecisionCode|null,triggerOk:boolean):{group:OpportunityGroup;nextCondition:string} {
 if(status==='READY'||status==='PROBE')return {group:status,nextCondition:'Kiểm tra lại giá, khối lượng, chi phí và ticket trước khi giao dịch; số lượng chỉ là giả định.'};
 const groups=new Set(gates.map(g=>g.id));
 const zone=ticketEntry(ticket);
 if(status==='UNKNOWN'||groups.has('data'))return {group:'DATA',nextCondition:'Đồng bộ và kiểm tra giá, phiên, VNINDEX hoặc dữ liệu còn thiếu.'};
 // Full-buy diagnostics are not a counterfactual. A group may contain multiple rules.
 if(complete&&groups.size===1&&groups.has('policy'))return {group:'POLICY',nextCondition:'Theo dõi thay đổi chính sách/bối cảnh; chưa chứng minh bỏ luật sẽ cấp vé.'};
 if(complete&&zone&&price!=null&&price>zone.high&&raw!=='EXTENDED'&&triggerOk&&groups.size===1&&groups.has('price')){
  return {group:'PRICE',nextCondition:'Cần giá giảm '+((1-zone.high/price)*100).toFixed(2)+'% về trần vùng '+zone.high+' đ; xác nhận và tính lại R:R khi chạm.'};
 }
 if(complete&&zone&&groups.size>0&&[...groups].every(g=>g==='confirmation'||g==='volume'))return {group:'TRIGGER',nextCondition:gates.map(g=>g.detail).join(' · ')};
 if(complete&&groups.size>0&&[...groups].every(g=>g==='rr'||g==='reward'||g==='budget'))return {group:'ECONOMICS',nextCondition:'Chờ cấu trúc/giá hợp lệ và đủ ngân sách; không dời SL/TP chỉ để đạt R:R.'};
 if(groups.size>1)return {group:'MULTIPLE',nextCondition:'Cần kiểm tra lại tất cả trở ngại: '+gates.map(g=>g.detail).join(' · ')};
 return {group:'NO_PLAN',nextCondition:'Chờ setup mới hoặc đánh giá lại toàn bộ điều kiện. Chưa có vùng mua được xác nhận.'};
}
export function decisionRecord(snapshot:ScanSnapshot,symbol:string,a:Analysis|undefined,x:TplusExecution|undefined,
 settings:Settings,focus?:FocusRead,missingReason?:string):DecisionRecord {
 const id=snapshot.runId+'/'+symbol+'/TPLUS/'+POLICY_VERSION;
 const primary=a?.playbooks.find(p=>p.id===a.primaryId&&p.candidate);
 const candidates:Candidate[]=(a?.playbooks??[]).filter(p=>p.candidate).map((p,i)=>({
  id:'SCANNER:'+p.id+':'+i,setupId:p.ruleId??p.id,source:'SCANNER',rawDecision:p.decision,name:p.name,trigger:p.trigger,
  triggerOk:p.triggerOk,signalAt:p.signalSession??null,confirmedAt:null,ticket:p.ticket,conflicts:[...p.blockers,...p.evidence.filter(e=>e.role!=='context'&&!e.ok).map(e=>e.label)]
 }));
 const structureCandidates=(x?.structures??(x?.structure?[x.structure]:[])).map(row=>({
  id:'STRUCTURE:'+row.id,setupId:row.id,source:'STRUCTURE' as const,rawDecision:row.status,name:row.formation.name,
  trigger:row.trigger,triggerOk:row.triggerOk,signalAt:row.formation.knownAt,confirmedAt:row.formation.triggerAt,
  ticket:row.ticket,conflicts:row.gates.map(g=>g.detail)
 }));
 candidates.push(...structureCandidates);
 const selected=x?.source==='STRUCTURE'?structureCandidates.find(c=>c.setupId===x.structure?.id):
  primary?candidates[(a?.playbooks??[]).filter(p=>p.candidate).indexOf(primary)]:undefined;
 const rawStatus=a?.decision??null;
 const finalStatus=x?.status??'UNKNOWN';
 const finalTicket=a&&x?executableTicket(a,x):null;
 const preflight=a?.scanGates??[];
 const admission=x?.admissionGates??(x?.excluded?x.gates:[]);
 const screened=!!a&&!!x&&!preflight.length&&!x.excluded&&!x.gates.some(g=>g.id==='data');
 const setup=screened&&!!(primary||x?.source==='STRUCTURE'&&x.structure);
 const full=primary&&screened&&x?.source!=='STRUCTURE'?fullBuyGates(primary,a!.row.price,settings):undefined;
 const actionable=finalStatus==='READY'||finalStatus==='PROBE';
 // Full BUY checks are separate diagnostics; they must never call a valid PROBE a failed order.
 const diagnosticGates=actionable?[]:distinctGates(!a||!x?[{id:'data',ruleId:'RESULT_UNAVAILABLE',detail:missingReason??'Chưa có kết quả cuối.'}]:
  [...preflight,...admission,...(screened&&!setup?[{id:'setup' as const,detail:'Chưa có setup được chọn.'}]:[]),...(full?.gates??[]),...x.gates]);
 const gates:GateTrace[]=[
  ...(a?(preflight.length?preflight.map(g=>traceGate(g,'PREFLIGHT')):[stageTrace('PREFLIGHT',a.row.status==='OK'?'PASS':'UNKNOWN','Đọc kết quả bộ lọc Scanner.')]):[stageTrace('PREFLIGHT','UNKNOWN',missingReason??'Chưa phân tích')]),
  ...(x?(x.excluded?admission.map(g=>traceGate(g,'ADMISSION')):[stageTrace('ADMISSION','PASS','Đã qua admission hiện hành.')]):[stageTrace('ADMISSION','NOT_EVALUATED','Chưa có kết quả admission.')]),
  ...(full?.gates??[]).map(g=>traceGate(g,'PLAYBOOK','FULL_BUY')),
  ...(x?.focusGates??[]).map(g=>traceGate(g,'FOCUS',x?.source==='STRUCTURE'||actionable?'ALTERNATIVE':'FINAL')),
  ...(!x||x.excluded?[stageTrace('FOCUS','NOT_EVALUATED','Chưa qua admission.')]:[]),
  ...(x?.structure?.gates??[]).map(g=>traceGate(g,'STRUCTURE',x?.source==='STRUCTURE'&&!actionable?'FINAL':'ALTERNATIVE')),
  ...(x?.sizingGate?[traceGate(x.sizingGate,'EXPOSURE')]:[stageTrace('EXPOSURE',x?.exposure&&actionable?'PASS':'NOT_EVALUATED','Không có phép co lệnh thất bại được ghi nhận.')]),
 ];
 if(!screened||!setup)gates.push(stageTrace('PLAYBOOK','NOT_EVALUATED','Chưa đủ đầu vào hoặc setup được chọn.'));
 if(!x?.structures?.length&&!x?.structure)gates.push(stageTrace('STRUCTURE','NOT_EVALUATED','Không có ứng viên cấu trúc được trả về.'));
 const fullBuyComplete=Boolean(full?.complete||x?.source==='STRUCTURE'&&finalTicket);
 const price=a?.row.price??null;
 const opportunity=classifyOpportunity(finalStatus,finalTicket,price,diagnosticGates,fullBuyComplete,rawStatus,selected?.triggerOk??false);
 return {id,runId:snapshot.runId,symbol,horizon:'TPLUS',policyVersion:POLICY_VERSION,rawStatus,finalStatus,source:x?.source??null,
  selectedId:selected?.id??null,candidateIds:candidates.map(c=>c.id),candidates,rawTicket:a?.ticket??null,finalTicket,price,
  reason:x?.reason??a?.reason??missingReason??'Chưa có kết quả cuối.',gates,diagnosticGates,fullBuyComplete,screened,setup,...opportunity,
  heldContext:focus?{action:focus.held,reason:focus.heldText,conditional:true}:null,allocationStatus:'HYPOTHETICAL',validUntil:null};
}
export function buildDecisionRun(snapshot:ScanSnapshot,analyses:readonly Analysis[],execution:ReadonlyMap<string,TplusExecution>,
 settings:Settings,focus:ReadonlyMap<string,FocusRead>,errors:Record<string,string>={}):DecisionRun {
 const bySymbol=new Map(analyses.map(a=>[a.row.symbol,a]));
 return {id:snapshot.runId,observedAt:snapshot.observedAt,snapshot,records:snapshot.scope.map(s=>decisionRecord(snapshot,s,bySymbol.get(s),execution.get(s),settings,focus.get(s),errors[s]))};
}
export function decisionFunnel(records:readonly DecisionRecord[]){
 const unique=[...new Map(records.map(r=>[r.symbol,r])).values()];
 const first=new Map<string,number>(),all=new Map<string,number>();
 for(const r of unique){
  const groups=[...new Set(r.diagnosticGates.map(g=>g.id))];
  const firstReason=r.finalStatus==='READY'||r.finalStatus==='PROBE'?r.finalStatus:groups[0]??'UNEXPLAINED';
  first.set(firstReason,(first.get(firstReason)??0)+1);
  for(const g of groups)all.set(g,(all.get(g)??0)+1);
 }
 return {symbols:unique.length,candidates:unique.reduce((n,r)=>n+r.candidates.length,0),
  screened:unique.filter(r=>r.screened).length,setup:unique.filter(r=>r.setup).length,
  ready:unique.filter(r=>r.finalStatus==='READY').length,probe:unique.filter(r=>r.finalStatus==='PROBE').length,
  first:Object.fromEntries(first),all:Object.fromEntries(all)};
}
