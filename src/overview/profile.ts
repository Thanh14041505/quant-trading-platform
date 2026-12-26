import {scannerPlan,type CandidatePlan} from './candidate-plan';
import type {DecisionRecord} from '../decision/record';
// Hồ sơ mã: gom kết quả ĐÃ TÍNH SẴN của các workspace về một mẫu tín hiệu chung.
// Không tính lại, không đổi cổng mua. Thiếu dữ liệu là 'missing', không coi là xấu.
import {billions} from '../institutional/display';
import type {HorizonRecord} from '../decision/horizons';

export type Verdict='support'|'against'|'neutral'|'missing';
export interface Signal{source:string;verdict:Verdict;headline:string;note?:string;plan?:CandidatePlan}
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
  return {source,verdict:r.status==='IN_RANGE'?'support':'neutral',headline:r.reason};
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
