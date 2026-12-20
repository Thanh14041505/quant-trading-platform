import type {BuyGate,BuyGateId} from '../execution';
export type GateStage='PREFLIGHT'|'ADMISSION'|'PLAYBOOK'|'FOCUS'|'STRUCTURE'|'EXPOSURE';
export type GateResult='PASS'|'FAIL'|'UNKNOWN'|'NOT_EVALUATED';
export interface GateTrace {
 ruleId:string;stage:GateStage;scope:'FINAL'|'FULL_BUY'|'ALTERNATIVE';
 severity:'BLOCKER'|'DIAGNOSTIC';result:GateResult;group?:BuyGateId;
 actual?:number;threshold?:number;unit?:string;
 reason:string;nextCondition?:string;
}
const codes:Record<BuyGateId,string>={data:'DATA_VALIDITY',liquidity:'LIQUIDITY',priceFloor:'PRICE_FLOOR',setup:'SETUP_REQUIRED',
 policy:'POLICY',veto:'TECHNICAL_VETO',plan:'VALID_TICKET',price:'ENTRY_ZONE',volume:'VOLUME_CONFIRMATION',
 confirmation:'TRIGGER_CONFIRMATION',reward:'NET_REWARD',rr:'RR_NET',budget:'LOT_SIZE',focus:'FOCUS_REQUIREMENTS'};

export function traceGate(gate:BuyGate,stage:GateStage,scope:GateTrace['scope']='FINAL'):GateTrace {
 return {ruleId:gate.ruleId??codes[gate.id],stage,scope,severity:scope==='FINAL'?'BLOCKER':'DIAGNOSTIC',
  result:'FAIL',group:gate.id,actual:gate.actual,threshold:gate.threshold,unit:gate.unit,reason:gate.detail};
}
export function stageTrace(stage:GateStage,result:GateResult,reason:string):GateTrace {
 return {ruleId:stage+'_STAGE',stage,scope:'FINAL',severity:'DIAGNOSTIC',result,reason};
}
export function distinctGates(gates:readonly BuyGate[]):BuyGate[]{
 return [...new Map(gates.map(g=>[g.id+':'+g.detail,g])).values()];
}
