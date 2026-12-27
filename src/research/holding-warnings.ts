// Cảnh báo sớm cho mã đang giữ, nối giá, VNINDEX và giao dịch tổ chức.
// Chỉ để rà lại: KHÔNG đổi hành động BÁN/GIỮ vốn dựa trên mốc người dùng đã lưu.
import type {Candle} from '../quant/types';

export function holdingWarnings(bars:Candle[],index:Candle[],flow?:{foreign:number|null;prop:number|null}):string[]{
  const out:string[]=[];
  if(bars.length>20){
    const close=bars.at(-1)!.close,ma20=bars.slice(-20).reduce((a,b)=>a+b.close,0)/20;
    if(close<ma20)out.push('Giá dưới MA20');
    // So cùng mốc ngày với VNINDEX, không so theo số thứ tự nến.
    const from=bars.at(-21)!.time,a=index.find(b=>b.time===from),b=index.find(x=>x.time===bars.at(-1)!.time);
    if(a&&b){
      const gap=(close/bars.at(-21)!.close-b.close/a.close)*100;
      if(gap<=-5)out.push(`Yếu hơn VNINDEX ${Math.abs(gap).toFixed(1)}% trong 20 phiên`);
    }
  }
  if(flow&&flow.foreign!==null&&flow.prop!==null&&flow.foreign<0&&flow.prop<0)out.push('Ngoại và tự doanh cùng bán ròng 5 phiên');
  return out;
}

export function holdingContext(sector:{name:string;flow:number|null;momentum:number|null}|undefined,dates:readonly string[]|undefined){
  return [
    sector?.flow!=null&&sector.momentum!=null&&sector.flow<0&&sector.momentum<0?`Ngành ${sector.name} đang suy yếu, CMF và đà RS âm`:null,
    dates?.length?`Cổ tức trong 5 ngày làm việc tới (ước tính) · Ngày GDKHQ ${dates.join(', ')}`:null,
  ].filter((text):text is string=>text!==null);
}
