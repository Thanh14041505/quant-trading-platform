import {vnDateFromUnix} from '../quant/dates';
import {fingerprint} from './snapshot';

type Missing='MISSING'|'STALE'|'PENDING'|'CONFLICT'|'ERROR'|'NA';
type Metadata={source:string;unit:'VND'|'%'|'CP';session?:string|null;observedAt?:number|null;
 publishedAt?:number|null;covered?:number|null;expected?:number|null};
export type Fact<T>=Required<Metadata>&{observedDay:string|null}&(
 {state:'OK';value:T}|{state:Missing;value:null;reason:string});

function epoch(t:number|null|undefined){
 if(!t||!Number.isFinite(t)||t<0)return null;
 const ms=t<1e11?t*1000:t;
 return Number.isFinite(new Date(ms).getTime())?ms:null;
}
export function numericFact(value:number|null|undefined,m:Metadata,state?:Missing,reason?:string):Fact<number>{
 const observedAt=epoch(m.observedAt);
 const meta={source:m.source,unit:m.unit,observedAt,observedDay:observedAt?vnDateFromUnix(observedAt/1000):null,
  session:m.session??null,publishedAt:epoch(m.publishedAt),covered:m.covered??null,expected:m.expected??null};
 if(state||value==null||!Number.isFinite(value))return {...meta,state:state??'MISSING',value:null,reason:reason??state??'Thiếu số liệu'};
 return {...meta,state:'OK',value};
}

// Chỉ định danh báo cáo con, không đổi khóa lịch sử của phiếu.
export function reportRevision(parent:string,version:string|null,facts:readonly Fact<number>[]){
 const strict=!!version?.trim()&&version!=='UNKNOWN'&&facts.length>0&&facts.every(x=>x.state==='OK'&&
  !!x.session&&!!x.source&&!!x.observedAt&&!!x.publishedAt&&x.publishedAt<=x.observedAt);
 return {parent,version,strict,id:fingerprint([parent,version,facts])};
}
