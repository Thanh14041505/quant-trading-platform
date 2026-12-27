import type {DecisionRecord} from './record';

export const funnelStages=[
 {id:'data',label:'Đủ dữ liệu'},
 {id:'liquidity',label:'Qua thanh khoản và ngưỡng giá'},
 {id:'context',label:'Qua bối cảnh và veto kỹ thuật'},
 {id:'setup',label:'Có setup'},
 {id:'entry',label:'Có thể mua hoặc thăm dò'},
] as const;

function whereStops(row:DecisionRecord){
 if(row.finalStatus==='READY'||row.finalStatus==='PROBE')return -1;
 const blocked=(...ids:string[])=>row.diagnosticGates.some(gate=>ids.includes(gate.id));
 if(row.finalStatus==='UNKNOWN'||blocked('data'))return 0;
 if(blocked('liquidity','priceFloor'))return 1;
 if(blocked('policy','veto','focus'))return 2;
 if(!row.setup||blocked('setup'))return 3;
 return 4;
}

export function closeFunnel(records:readonly DecisionRecord[]){
 const codes=[...new Map(records.map(row=>[row.symbol,row])).values()];
 return funnelStages.map((stage,index)=>{
  const stopped=codes.filter(row=>whereStops(row)===index);
  return {...stage,entered:codes.length-codes.filter(row=>{
   const stop=whereStops(row);
   return stop>=0&&stop<index;
  }).length,stopped,passed:codes.filter(row=>{
   const stop=whereStops(row);
   return stop<0||stop>index;
  }).length};
 });
}
