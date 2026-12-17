export const SIZING_VERSION='SIZE-1';
type Inputs={capital:number;riskPct:number;riskMultiplier:number;maxPositionPct:number;unitLoss:number;unitBuyCost:number};

// Hai ngân sách độc lập. Làm tròn xuống sau khi lấy mức thấp hơn để không vượt trần.
export function sizeShares({capital,riskPct,riskMultiplier,maxPositionPct,unitLoss,unitBuyCost}:Inputs){
 if(![capital,riskPct,riskMultiplier,maxPositionPct,unitLoss,unitBuyCost].every(x=>Number.isFinite(x)&&x>0))return 0;
 return 100*Math.floor(Math.min(capital*riskPct/100*riskMultiplier/unitLoss,capital*maxPositionPct/100/unitBuyCost)/100);
}
