import type {ParticipantActorWindow, ParticipantGroup, ParticipantSubjectWindow} from './participant-history';

export const PARTICIPANT_GROUPS:Record<ParticipantGroup,string> = {
  BOTH_BUY:'Cùng mua ròng',
  BOTH_SELL:'Cùng bán ròng',
  FOREIGN_BUY_PROPRIETARY_SELL:'Ngoại mua · tự doanh bán',
  FOREIGN_SELL_PROPRIETARY_BUY:'Ngoại bán · tự doanh mua',
  ZERO_AXIS:'Có bên cân bằng',
  UNKNOWN:'Chưa đủ dữ liệu',
};

const format = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3,signDisplay:'exceptZero'});
export function actorNet(value:number){
  if(value!==0&&Math.abs(value)<500000)return (value>0?'+':'−')+'<0,001 tỷ';
  return format.format(value/1e9)+' tỷ';
}
export function actorCoverage(actor:ParticipantActorWindow) {
  return actor.net!=null?actorNet(actor.net)
    :actor.observedNet!=null?'Phần có số '+actorNet(actor.observedNet):'Chưa có số';
}

export function ParticipantSummary({read,period,day}: {
  read:ParticipantSubjectWindow;period:number;day:string|null;
}) {
  const {foreign,proprietary,group}=read;
  return <p className="session-plan-muted">
    Ngoại VNDirect · tự doanh CafeF + CRQuant · {period} phiên {day&&<>đến <time dateTime={day}>{day}</time></>}
    {' '}· {PARTICIPANT_GROUPS[group]} · Ngoại {actorCoverage(foreign)} ({foreign.covered}/{foreign.expected})
    {' '}· Tự doanh {actorCoverage(proprietary)} ({proprietary.covered}/{proprietary.expected})
  </p>;
}
