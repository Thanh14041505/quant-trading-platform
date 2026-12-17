import {params,asOf} from './manage-params';
import type {PlanKind,Limits} from '../entry-pricing';

export const manageConfig={version:'MANAGE-1',minimum:100,percentile:.25,partialPct:40,minPct:20,maxPct:60,
 floor:.8,breakEvenAfterR:1,period:22,multiple:3} as const;
export function validatedRunner(sample?:{n:number;p25:number|null}){
 return sample&&sample.n>=manageConfig.minimum&&sample.p25!=null&&Number.isFinite(sample.p25)&&sample.p25>0?sample.p25:null;
}
export function blendedRR(rr:number,p:number,runner:number|null){
 return runner==null?rr:p*rr+(1-p)*runner;
}
export function effectiveRR(required:number,p:number,runner:number|null){
 if(runner==null||p>=1||p<=0)return required;
 return Math.max(manageConfig.floor,Math.min(required,(required-(1-p)*runner)/p));
}
export function managedPlan(kind:PlanKind,session:string,pct:number=manageConfig.partialPct){
 if(kind==='PROBE'||kind==='HOLD'||kind==='FAST'||pct<manageConfig.minPct||pct>manageConfig.maxPct)return;
 // Loại bảng ước lượng chưa tồn tại tại ngày phát tín hiệu để tránh nhìn trước.
 const sample=session>asOf?params[kind]:undefined;
 return {version:manageConfig.version,partialPct:pct,runnerR:validatedRunner(sample),
  runnerRSource:'EXIT-1 HYBRID · P25 · n='+(sample?.n??0)+' · '+asOf,
  trail:{mode:'CHANDELIER' as const,atrPeriod:manageConfig.period,atrMultiple:manageConfig.multiple,frame:'D' as const},
  breakEvenAfterR:manageConfig.breakEvenAfterR};
}
export type ManagedPlan=NonNullable<ReturnType<typeof managedPlan>>;
export function managedLimits(base:Limits,plan?:ManagedPlan){
 if(!plan||plan.runnerR==null||plan.runnerR<=base.rr)return base;
 return {...base,rr:effectiveRR(base.rr,plan.partialPct/100,plan.runnerR),tp1Pct:plan.partialPct,tp2Pct:0};
}
