// So giá đánh dấu với SL đã nhập. Không lấy stop nâng cuối ngày để kiểm low trong phiên.
export function reviewLot(l:{stop:number;mark:number;shares:number;sellable:number;earliestSellOn:string|null},
 asOf:string,unverified=false){
 const intent=!(l.stop>0&&l.mark>0)?'CHECK':l.mark<=l.stop?'STOP':'MONITOR';
 const qty=unverified||!l.earliestSellOn||!Number.isSafeInteger(l.sellable)||l.sellable<0||
  l.sellable>l.shares?null:asOf<l.earliestSellOn?0:l.sellable;
 return {intent,qty};
}
