// Daily-bar research convention: purchase session = index 0; the first full
// daily sell candle is T+3. Actual after-hours/T+2 broker eligibility is not inferred.
export const MIN_SELL_SESSIONS=3;
export interface AccountLot {
 id:string;symbol:string;sector:string;shares:number;entry:number;mark:number;originalStop:number;stop:number;
 boughtOn:string;confirmedSellable:number;
}
export interface PendingCash {id:string;amount:number;availableOn:string|null}
export function earliestSellSession(boughtOn:string,calendar:readonly string[],min=MIN_SELL_SESSIONS){
 const at=calendar.indexOf(boughtOn);
 return at>=0&&Number.isInteger(min)&&min>=MIN_SELL_SESSIONS?calendar[at+min]??null:null;
}
export function sellableShares(lot:AccountLot,calendar:readonly string[],asOf:string){
 const earliest=earliestSellSession(lot.boughtOn,calendar);
 if(!earliest||calendar.indexOf(asOf)<calendar.indexOf(earliest))return 0;
 // User-confirmed broker quantity further restricts (never expands) daily-bar capacity.
 return Math.max(0,Math.floor(Math.min(lot.shares,lot.confirmedSellable)/100)*100);
}
export function settledOn(pending:readonly PendingCash[],asOf:string,calendar:readonly string[]){
 const at=calendar.indexOf(asOf);
 return pending.filter(p=>at>=0&&p.availableOn!==null&&calendar.indexOf(p.availableOn)>=0&&calendar.indexOf(p.availableOn)<=at);
}
