import type {Settings} from '../model';

// Đầu ra worker gồm cả dữ liệu hiển thị, còn nhật ký chỉ phân biệt luật giao dịch.
export function analysisKey(s:Settings){const {watchlist,...rules}=s;return JSON.stringify(rules);}
export const settingsKey=analysisKey;
export function strategyKey(s:Settings){
  const {watchlist,alphaTrend,...rules}=s;
  return JSON.stringify(rules);
}

// Đọc khóa 1.127.1 tại chỗ, không sửa bản ghi đã đóng hay gom các cờ tác động giao dịch.
export function historyKey(key:string){
  if(!key?.includes('"alphaTrend"'))return key;
  try{
    const obj=JSON.parse(key);
    if(typeof obj.alphaTrend==='boolean'){delete obj.alphaTrend;return JSON.stringify(obj);}
  }catch{/* Khóa định danh cũ có thể không phải JSON. */}
  return key;
}
export function sameStrategy(a:string,b:string){return a===b||historyKey(a)===historyKey(b);}

// IndexedDB tra theo chuỗi tuyệt đối. Vị trí alphaTrend trong khóa cũ phụ thuộc
// thứ tự mặc định (trước pricingProfiles) hoặc thứ tự từ điển của kế hoạch phiên.
export function keyVariants(key:string,sorted=false):string[]{
  try{
    const base=historyKey(key),obj=JSON.parse(base);
    if(!obj||Array.isArray(obj)||typeof obj!=='object')return [key];
    const variants=new Set([key,base]);
    for(const flag of [false,true]){
      const entries=Object.entries(obj);
      const i=entries.findIndex(([k])=>k==='pricingProfiles');
      entries.splice(i<0?entries.length:i,0,['alphaTrend',flag]);
      if(sorted)entries.sort(([a],[b])=>a<b?-1:a>b?1:0);
      variants.add(JSON.stringify(Object.fromEntries(entries)));
    }
    return [...variants];
  }catch{return [key];}
}

export function recordVariants(id:string,at:number,sorted=false){
  try{
    const parts=JSON.parse(id);
    if(!Array.isArray(parts)||typeof parts[at]!=='string')return [id];
    return keyVariants(parts[at],sorted).map(key=>{parts[at]=key;return JSON.stringify(parts);});
  }catch{return [id];}
}
