// Deterministic teaching fixture. Never merge these observations into the live scanner.
export function examplePack(){
 const bars=[],reports=[];
 for(let t=Date.UTC(2015,0,1);t<=Date.UTC(2025,11,31);t+=864e5){
  const d=new Date(t),day=d.toISOString().slice(0,10),i=bars.length;
  if(d.getUTCDay()%6===0)continue;
  const cycle=Math.sin(i/69),close=Math.round(20000+4200*cycle+i);
  bars.push({date:day,open:close+80,close,rs:.02,rvol:1.1,breadth:.55+.04*Math.sin(i/4),supportHeld:i%3===0,higherHighLow:i%4===0});
  if(d.getUTCDate()<=3&&d.getUTCMonth()%3===0&&reports.at(-1)?.periodEnd.slice(0,7)!==day.slice(0,7))
   reports.push({periodEnd:day,availableOn:new Date(t+30*864e5).toISOString().slice(0,10),eps:2000,bvps:18000,roe:.14,roa:.014,nim:.035,npl:.014,llr:1.1,profitGrowth:.12,revenueGrowth:.07,epsGrowth:.10});
 }
 return {schema:1,symbol:'DEMO',sectorId:'bank',source:'Dữ liệu giả lập minh họa',actionsComplete:true,basis:'raw_vnd',bars,reports};
}
