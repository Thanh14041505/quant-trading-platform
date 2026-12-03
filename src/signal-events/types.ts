import type {SmartId,SmartFrame} from '../smart-filters';
import type {Frame} from '../technical';
export const SIGNAL_EVENTS_VERSION='EVENTS-3';
export type EventStage='TRIGGER'|'PREPARE'|'RISK'|'CONTEXT';
export type EventState='ACTIVE'|'INVALIDATED'|'ENDED'|'TRIGGERED';
export interface QualityTerm {label:string;value:number|null;unit:string;points:number;max:number;formula:string}
export interface SignalQuality {version:string;profile:string;score:number|null;coverage:number;terms:QualityTerm[];deductions:{points:number;reason:string}[];limits:string[]}
export interface TechnicalEvent {
 id:string;symbol:string;origin:'SMART'|'ADVANCED';ruleId:string;name:string;frame:Frame;levelFrame?:Frame;
 stage:EventStage;side:'BULL'|'BEAR'|'NEUTRAL';confirmedDate:string;barDate:string;age:number;frameAge:number;
 confirmationClose:number;currentClose:number;changePct:number;anchor:number|null;stop:number|null;state:EventState;
 stateDate:string|null;stateReason:string;reason:string;eligibleAtConfirmation:boolean;quality:SignalQuality;
 backtest?:{id:SmartId;frame:SmartFrame};
}
export interface SignalEventPack {version:string;smcSwingPct?:number;symbol:string;session:string;provisional:boolean;source:string;fetchedAt:number;events:TechnicalEvent[];ms:number;notes:string[]}
