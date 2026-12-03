export const PRESET_VERSION='MAP-1';
export const GROUPS={
  LEADER:'Leader đồng thuận', REST:'Leader đang nghỉ', EARLY:'Luân chuyển sớm',
  EXIT:'Áp lực rút tiền', MIXED:'Chưa đồng thuận', UNKNOWN:'Thiếu dữ liệu'
};
export const AXES={rs:'RS (%)',momentum:'ΔRS5 (điểm %)',flow:'CMF20',demand:'Cầu tổng hợp',stretch:'Vị trí so MA20 (TR14)',rvol:'RVOL20'};
const ready=p=>p && ['rs','momentum','flow','demand','stretch'].every(k=>Number.isFinite(p[k]));
const leader=p=>ready(p) && p.rs>0 && p.momentum>0 && p.flow>0 && p.demand>0 && p.stretch>0;

export const RECIPES={
  LEADER:'RS > 0, ΔRS5 > 0, CMF20 > 0, cầu > 0 và giá trên MA20.',
  REST:'Đã là leader trong 3 phiên trước, RS và CMF20 còn dương, ΔRS5 ≤ 0, cầu ≥ 0, giá cách MA20 từ −0,5 đến +1 TR14 và RVOL20 ≤ 1.',
  EARLY:'RS ≤ 0 nhưng ΔRS5 > 0, CMF20 và cầu cùng dương, giá đã đứng trên MA20.',
  EXIT:'ΔRS5 < 0, CMF20 < 0, cầu < 0 và giá dưới MA20. RS có thể còn dương.'
};

export function classifyPreset(p,history) {
  if(!ready(p)) return 'UNKNOWN';
  if(leader(p)) return 'LEADER';
  if(p.rs<=0 && p.momentum>0 && p.flow>0 && p.demand>0 && p.stretch>0) return 'EARLY';
  if(p.momentum<0 && p.flow<0 && p.demand<0 && p.stretch<0) return 'EXIT';
  const nearSupport=p.rs>0 && p.momentum<=0 && p.flow>0 && p.demand>=0 && p.stretch>=-.5 && p.stretch<=1;
  if(nearSupport && history.some(leader)) {
    if(!Number.isFinite(p.rvol)) return 'UNKNOWN';
    if(p.rvol<=1) return 'REST';
  }
  if(nearSupport && (!Number.isFinite(p.rvol)||p.rvol<=1) && !history.some(leader) &&
     (history.length<3 || !history.every(ready))) return 'UNKNOWN';
  return 'MIXED';
}

/** Both dates get the same three-session lookback. Every input belongs to the prefix ending on that date. */
export function presetPair(trail,candles) {
  function snapshot(offset) {
    const index=trail.length-1-offset, point=trail[index];
    if(!point) return null;
    const end=candles.length-offset,window=candles.slice(Math.max(0,end-20),end);
    const total=window.reduce((sum,b)=>sum+b.volume,0);
    const rvol=window.length===20 && total>0 ? window[19].volume/(total/20) : null;
    const history=trail.slice(Math.max(0,index-3),index);
    const read={...point,rvol};
    return {...read,priorLeaderDates:history.filter(leader).map(v=>v.date),group:classifyPreset(read,history)};
  }
  const current=snapshot(0),previous=snapshot(1);
  const comparable=current && previous && current.group!=='UNKNOWN' && previous.group!=='UNKNOWN';
  return {version:PRESET_VERSION,current,previous,changed:Boolean(comparable && current.group!==previous.group)};
}
export function groupBreadth(members, unobserved=0) {
  const counts=Object.fromEntries(Object.keys(GROUPS).map(key=>[key,0]));
  counts.UNKNOWN=unobserved;
  const changes={incoming:0,outgoing:0,comparable:0,newExit:0,leftExit:0,provisional:0};
  for(const stock of members) {
    const {current,previous,changed}=stock.preset;
    counts[current.group]++;
    if(stock.provisional) changes.provisional++;
    if(!previous || previous.group==='UNKNOWN' || current.group==='UNKNOWN') continue;
    changes.comparable++;
    if(changed && current.group==='EXIT') changes.newExit++;
    if(changed && previous.group==='EXIT') changes.leftExit++;
    if(changed && current.group==='LEADER') changes.incoming++;
    if(changed && previous.group==='LEADER') changes.outgoing++;
  }
  return {counts,...changes};
}
