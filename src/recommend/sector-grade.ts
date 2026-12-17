export const sectorConfig={version:'SECTOR-1',coverage:70,min:3,leader:80,bonus:5,penalty:10,limit:3};
type Evidence={quadrant:string|null;inflow:boolean;changePp:number|null;flow:number|null;n:number;coverage:number};
export function sectorGrade(s?:Evidence){
 const cfg=sectorConfig;
 if(!s||!s.quadrant||s.n<cfg.min||!(s.coverage>=cfg.coverage)||s.flow==null||s.changePp==null||
    !Number.isFinite(s.flow)||!Number.isFinite(s.changePp))return 'C';
 if(s.quadrant==='LEADING'&&s.inflow&&s.changePp>0)return 'A';
 if(s.quadrant==='IMPROVING'||s.quadrant==='LEADING'&&!s.inflow)return 'B';
 if(['WEAKENING','LAGGING'].includes(s.quadrant)&&(s.changePp<0||!s.inflow&&s.flow<0))return 'D';
 return 'C';
}
export type SectorRead={grade:ReturnType<typeof sectorGrade>;changePp:number|null;name:string;id:string};
export function sectorScore(score:number,grade:SectorRead['grade']){
 return Math.max(0,Math.min(100,score+(grade==='A'?sectorConfig.bonus:grade==='D'?-sectorConfig.penalty:0)));
}
