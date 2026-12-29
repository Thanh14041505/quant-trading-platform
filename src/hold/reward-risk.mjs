import {boardFor,estimate} from '../entry-pricing';
import {netRewardRisk} from '../trading-costs';

export function holdRewardRisk(tech,plan,feed,settings,symbol=undefined) {
 if(feed?.priceBasis!=='ADJUSTED_OHLC'||feed.unit!=='VND')return {reason:'Tải OHLCV Hold để có cùng cơ sở giá điều chỉnh VNĐ cho giá và các mốc W/M.'};
 const current=tech?.price,last=feed.candles?.at(-1);
 if(!Number.isFinite(current)||current<=0||last?.close!==current||!tech.asOf)return {reason:'Chưa có giá D1 hợp lệ từ cùng chuỗi OHLCV Hold.'};
 if(!plan?.support)return {reason:'Chưa có hỗ trợ từ nến W/M đã đóng trong phạm vi 2% giá D1.'};
 const target=plan.resistance?.value,stop=plan.invalidation;
 if(!Number.isFinite(target)||target<=current)return {reason:'Chưa có cản kỹ thuật W/M trên giá D1.'};
 if(!Number.isFinite(stop)||!(stop>0&&stop<current))return {reason:'Mốc vô hiệu của kịch bản pullback chưa hợp lệ.'};
 const {buyFee,sellFee,sellTax,slippage}=settings||{};
 if(![buyFee,sellFee,sellTax,slippage].every(n=>Number.isFinite(n)&&n>=0)||sellFee+sellTax+slippage>=100)return {reason:'Chưa có cấu hình chi phí hợp lệ.'};
 // Legacy export only. The workspace displays the configured net result.
 const gross=netRewardRisk(current,stop,target,{buyFee:0,sellFee:0,sellTax:0,slippage:0});
 const net=tech.atr&&settings.planMode!=='CLASSIC'?estimate(current,stop,target,settings,boardFor(settings,symbol,tech.asOf))?.netRR:netRewardRisk(current,stop,target,settings);
 if(![gross,net].every(Number.isFinite))return {reason:'Biên lợi nhuận hoặc rủi ro chưa tính được.'};
 return {current,stop,target,support:plan.support,resistance:plan.resistance,session:tech.asOf,
  gross,net,abovePullback:current>plan.support.value*1.015};
}
