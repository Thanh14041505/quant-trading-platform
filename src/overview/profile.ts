import {scannerPlan,type CandidatePlan} from './candidate-plan';
import type {DecisionRecord} from '../decision/record';
// Hồ sơ mã: gom kết quả ĐÃ TÍNH SẴN của các workspace về một mẫu tín hiệu chung.
// Không tính lại, không đổi cổng mua. Thiếu dữ liệu là 'missing', không coi là xấu.
import {billions} from '../institutional/display';
import type {HorizonRecord} from '../decision/horizons';

export type Verdict='support'|'against'|'neutral'|'missing';
export interface Signal{source:string;verdict:Verdict;headline:string;note?:string;plan?:CandidatePlan;detail?:readonly string[];asOf?:string;href?:string}
export interface ProfileInput{
  horizons:number[];sectorLead:boolean;actionable:boolean;stance:string;
  fit?:{strategy:string;n:number}|null; // undefined: chưa chạy backtest
  flow?:{foreign:number|null;prop:number|null;period?:number;covered?:{foreign:number;prop:number}};records:readonly HorizonRecord[];
}

type CandidateProfile=Omit<ProfileInput,'records'>&{records:readonly (DecisionRecord|HorizonRecord)[]};
type Side={net:number|null;covered:number};
// Lấy đúng số ròng mà workspace dùng: chỉ có giá trị khi đủ toàn bộ phiên.
export const flowOf=(w:{foreign:Side;proprietary:Side},period=5)=>({foreign:w.foreign.net,prop:w.proprietary.net,period,
  covered:{foreign:w.foreign.covered,prop:w.proprietary.covered}});

const bil=(v:number)=>billions(v)+' tỷ';

function participants(flow:ProfileInput['flow']):Signal{
  const source='Ngoại và tự doanh';
  const {foreign=null,prop=null,period=5}=flow??{};
  if(foreign===null||prop===null){
    const c=flow?.covered;
    return {source,verdict:'missing',headline:c?`Kỳ ${period} phiên: ngoại ${foreign===null?`thiếu (${c.foreign}/${period})`:bil(foreign)}, tự doanh ${prop===null?`thiếu (${c.prop}/${period})`:bil(prop)}`:'Chưa tải dữ liệu',
      note:c?`${c.foreign}/${period} · ${c.prop}/${period}`:undefined};
  }
  const verdict=foreign>0&&prop>0?'support':foreign<0&&prop<0?'against':'neutral';
  return {source,verdict,note:`${period}/${period} · ${period}/${period}`,headline:`${period} phiên: ngoại ${bil(foreign)}, tự doanh ${bil(prop)}`};
}
function research(records:CandidateProfile['records'],horizon:HorizonRecord['horizon'],source:string):Signal{
  const r=records.find((x):x is HorizonRecord=>x.horizon===horizon);
  if(!r||r.status==='UNKNOWN')return {source,verdict:'missing',headline:'Chưa có dữ liệu'};
  return {source,verdict:r.status==='IN_RANGE'?'support':'neutral',headline:r.reason,asOf:r.evidence.session??undefined,detail:[r.source]};
}

export function buildSignals(x:CandidateProfile):Signal[]{
  const decision=x.records.find((record):record is DecisionRecord=>record.horizon==='TPLUS');
  return [
    {source:'Giá',verdict:'support',headline:`Mạnh hơn VNINDEX ở khung ${x.horizons.join(', ')} phiên`},
    {source:'Ngành',verdict:x.sectorLead?'support':'neutral',headline:x.sectorLead?'Ngành đang tăng và hút tiền':'Ngành chưa nổi bật'},
    participants(x.flow),
    research(x.records,'HOLD_VALUE','Cơ bản và định giá'),
    research(x.records,'INCOME','Cổ tức'),
    {source:'Backtest',verdict:x.fit===undefined?'missing':x.fit?'support':'neutral',
      headline:x.fit===undefined?'Chưa chạy backtest theo thị trường':x.fit?`Từng có lãi với ${x.fit.strategy} trong trạng thái này (${x.fit.n} lệnh, mẫu nhỏ)`:'Chưa đủ bằng chứng trong trạng thái này'},
    {source:'Scanner',verdict:x.actionable?'support':'neutral',headline:x.actionable?'Có thể hành động':'Chưa có điểm mua',plan:decision?scannerPlan(decision):undefined},
  ];
}
// Đếm, không cộng thành một điểm: chưa có số liệu để đặt trọng số.
export const countSignals=(s:Signal[])=>({support:s.filter(v=>v.verdict==='support').length,
  against:s.filter(v=>v.verdict==='against').length,missing:s.filter(v=>v.verdict==='missing').length});

// Đọc bằng chứng đã có từ ba workspace theo đúng phiên của từng nguồn.
export function workspaceSignals(input:{
  asOf:string;
  sector?:import('../recommend/engine').SectorFlow;
  analysis?:import('../model').Analysis;
  structure?:import('../recommend/structure-confluence').StructureConfluenceRow;
  decision?:DecisionRecord;
  decisionAsOf?:string|null;
}):Signal[]{
  const {asOf,sector,analysis,decision,decisionAsOf}=input;
  const current=analysis?.feed.sessionDate===asOf&&!analysis.priceBasis?.provisional&&!analysis.priceBasis?.needsRefresh;
  const levels=current?analysis.technical:undefined;
  const structure=input.structure;
  const formation=structure?.asOf===asOf&&structure.formation.kind!=='PATTERN'?structure.formation:undefined;
  const hasStructure=!!(formation||levels?.nearestSupport||levels?.nearestResistance);
  const held=decisionAsOf===asOf?decision?.heldContext:null;
  const signed=(value:number|null,label:string)=>value==null?label+' thiếu':label+' '+value.toFixed(2);
  const formatLevel=(value:number|undefined|null)=>value==null?'Thiếu':value.toLocaleString('vi-VN')+' đ';
  return [
    {source:'Money Flow',href:'#money-flow',asOf:sector?asOf:undefined,
      verdict:sector?.flow==null?'missing':sector.inflow?'support':sector.flow<0?'against':'neutral',
      headline:sector?.note||'Chưa có dòng tiền ngành cùng phiên',
      detail:sector?[sector.name,signed(sector.flow,'CMF ngành'),signed(sector.rs,'RS ngành'),signed(sector.momentum,'Đà RS')]:[]},
    {source:'Hộp / Kênh',href:'#structure',asOf:hasStructure?asOf:undefined,
      verdict:hasStructure?'neutral':'missing',
      headline:formation?.name??(hasStructure?'Các mốc kỹ thuật gần giá':'Chưa có cấu trúc cùng phiên'),
      detail:[
        ...(formation?['Ghi nhận '+formation.knownAt,'Mốc xác nhận '+formatLevel(formation.trigger)]:[]),
        ...(levels?['Hỗ trợ '+formatLevel(levels.nearestSupport?.value),'Kháng cự '+formatLevel(levels.nearestResistance?.value)]:[]),
      ]},
    {source:'Bàn giao dịch',href:'#desk',asOf:held?asOf:undefined,
      verdict:held?'neutral':'missing',headline:held?held.action:'Chưa có nhận định vị thế cùng phiên',detail:held?[held.reason]:[]},
  ];
}
