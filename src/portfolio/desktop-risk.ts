export const modelLimits={maxInvestedVnd:200_000_000,grossPct:100,symbolPct:15,sectorPct:25,totalRiskPct:3,drawdownAlertPct:7} as const;
export function drawdownAlert(nav:number,peak?:number|null,limit:number=7){
 if(!Number.isFinite(limit)||limit<=0||limit>100||peak!=null&&(!Number.isFinite(peak)||peak<=0))throw Error('Kiểm tra đỉnh NAV và ngưỡng sụt giảm.');
 if(peak==null||!Number.isFinite(nav)||nav<0)return null;
 const pct=100*Math.max(0,peak-nav)/peak;
 return {pct,alert:pct>=limit};
}
