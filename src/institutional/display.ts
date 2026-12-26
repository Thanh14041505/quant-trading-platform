import {participantHistory,type ParticipantHistoryInput,type ParticipantPeriod} from './participant-history';

// Same closed-session calendar and observation merge as the matrix. The execution
// engine deliberately keeps its own point-in-time cut-off.
export function displayHistory(input:ParticipantHistoryInput){
 const {calendar,asOf}=input;
 return participantHistory({...input,asOf:asOf&&calendar.includes(asOf)?asOf:calendar.at(-1)});
}
const signed=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3,signDisplay:'exceptZero'});
export function billions(value:number|null){
 if(value==null||!Number.isFinite(value))return '—';
 const n=value/1e9;
 return n!==0&&Math.abs(n)<.001?(n>0?'+':'−')+'<0,001':signed.format(n);
}
export type DisplayWindow={period:ParticipantPeriod;setPeriod:(n:ParticipantPeriod)=>void;day:string;setDay:(day:string)=>void};
export function displayRows(history:ReturnType<typeof displayHistory>,period:ParticipantPeriod){
 return Object.values(history.bySymbol).map(({symbol,windows})=>{
  const {foreign:f,proprietary:p,group}=windows[period];
  return {symbol,group,f,p,total:f.net==null||p.net==null?null:f.net+p.net};
 });
}
