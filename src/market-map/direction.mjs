/** Five observed trading intervals; no interpolation, probability or buy signal. */
export function supplyDirection(point){
 const unavailable={available:false,kind:'UNKNOWN',glyph:'?',color:'#a4adc3',dx:null,dy:null,first:null,last:null,label:'Chưa đủ 6 điểm cùng mẫu để đọc hướng 5 phiên'};
 const trail=point.trail;
 if(point.supplyTrendStable===false||!Array.isArray(trail)||trail.length<6)return unavailable;
 const recent=trail.slice(-6);
 if(recent.some(p=>!Number.isFinite(p.demand)||!Number.isFinite(p.stretch)||!p.date)||new Set(recent.map(p=>p.date)).size!==6||recent.some((p,i)=>i>0&&p.date<=recent[i-1].date))return unavailable;
 const first=recent[0],last=recent[5];
 if(!Number.isFinite(point.demand)||!Number.isFinite(point.stretch)||Math.abs(last.demand-point.demand)>1e-9||Math.abs(last.stretch-point.stretch)>1e-9)return unavailable;
 const dx=last.demand-first.demand,dy=last.stretch-first.stretch;
 // Deadbands describe small movement, separate from near-axis status (.03/.1).
 const sx=Math.abs(dx)<.005?0:Math.sign(dx),sy=Math.abs(dy)<.05?0:Math.sign(dy);
 const kind=!sx&&!sy?'FLAT':sx>=0&&sy>=0?'IMPROVING':sx<=0&&sy<=0?'WEAKENING':'MIXED';
 const glyph=sy>0?(sx>0?'↗':sx<0?'↖':'↑'):sy<0?(sx>0?'↘':sx<0?'↙':'↓'):sx>0?'→':sx<0?'←':'·';
 const label=kind==='FLAT'?'Gần như đi ngang':kind==='IMPROVING'?'Đang cải thiện theo hai trục':kind==='WEAKENING'?'Đang yếu đi theo hai trục':sx>0?'Cầu cải thiện · vị trí giá lùi':'Vị trí giá cải thiện · cầu giảm';
 return {available:true,kind,glyph,color:kind==='IMPROVING'?'#4dd6a6':kind==='WEAKENING'?'#ee8494':kind==='MIXED'?'#e3bd73':'#a4adc3',dx,dy,first:first.date,last:last.date,label};
}
