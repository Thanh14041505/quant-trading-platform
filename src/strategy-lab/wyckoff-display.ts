import type {WyckoffPhaseRead} from './wyckoff-phase';

export const WYCKOFF_PHASES=['A','B','C','D','E'] as const;
export type DisplayPhase=typeof WYCKOFF_PHASES[number];

export const WYCKOFF_PHASE_LABELS:Record<DisplayPhase,string>={
  A:'Chặn xu hướng',B:'Hình thành nền',C:'Kiểm thử biên',D:'Xác nhận hướng',E:'Rời nền',
};

export const WYCKOFF_PHASE_COLORS:Record<DisplayPhase,string>={
  A:'#bdafe8',B:'#a7b9cd',C:'#f0bd6e',D:'#80ddba',E:'#78b7f0',
};

export function wyckoffBiasLabel(bias:WyckoffPhaseRead['bias']){
  return bias==='ACCUMULATION'?'Tích lũy':bias==='DISTRIBUTION'?'Phân phối':'Chưa rõ hướng';
}

export function wyckoffPhaseStarts(read:WyckoffPhaseRead){
  const starts=new Map<DisplayPhase,number>();
  for(const event of read.events){
    if(event.phase&&!starts.has(event.phase))starts.set(event.phase,event.knownAt);
  }
  if(read.phase&&read.phaseAt!=null&&!starts.has(read.phase))starts.set(read.phase,read.phaseAt);
  return [...starts].map(([phase,from])=>({phase,from})).sort((a,b)=>a.from-b.from);
}

export const WYCKOFF_SCANNER_CHIPS=[
  {id:'wyckoff:acc-c',label:'Tích lũy C'},
  {id:'wyckoff:acc-d',label:'Tích lũy D'},
  {id:'wyckoff:risk',label:'Rủi ro phân phối'},
] as const;

export const isWyckoffView=(id:string)=>id.startsWith('wyckoff:');

export function matchesWyckoffView(read:WyckoffPhaseRead|undefined,id:string){
  if(read?.status!=='ACTIVE'||!read.phase)return false;
  switch(id){
    case 'wyckoff:acc-c':return read.bias==='ACCUMULATION'&&read.phase==='C';
    case 'wyckoff:acc-d':return read.bias==='ACCUMULATION'&&read.phase==='D';
    case 'wyckoff:risk':return read.bias==='DISTRIBUTION'&&['C','D','E'].includes(read.phase);
    default:return id===`wyckoff:${read.phase}`;
  }
}
