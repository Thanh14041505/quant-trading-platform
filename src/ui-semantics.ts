export type UITone='positive'|'watch'|'risk'|'neutral';
export function viewTone(id:string):UITone{return ['buy','smc','smcdiv','turnLow','turnLowToday'].includes(id)?'positive':['rr','extended','blocked','dgRisk','maLoss','turnHigh','turnHighToday','baseFailed'].includes(id)?'risk':['all','setup','discount','focus'].includes(id)?'neutral':'watch';}
export function performanceTone(net:number|null|undefined,enough:boolean):UITone{return !enough||net==null?'neutral':net>0?'positive':'risk';}

// Labels attach to the number or the entire adjacent group sharing its origin.
export const informationKinds={
  price:'Quan sát', matched:'Quan sát',
  score:'Suy ra', evidence:'Suy ra', indicator:'Suy ra',
  economics:'Ước lượng', valuation:'Ước lượng', turnover:'Ước lượng',
  levels:'Giả thuyết', horizon:'Giả thuyết',
} as const;
