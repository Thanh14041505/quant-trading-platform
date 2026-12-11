import {price} from '../model';
import {formatVnSession} from '../quant/dates';
import {VSA_BASE_SESSIONS} from './vsa-bar';
import {VSA_UNRATED_VOLUME_COLOR,VSA_VOLUME,VSA_VOLUME_COLORS,type VsaVolumeTier,type readVsaCandle} from './vsa-context';

type CandleRead = ReturnType<typeof readVsaCandle>;
export const VSA_VOLUME_LABELS: Record<VsaVolumeTier,string> = {
  LOW:'Thấp', NORMAL:'Bình thường', HIGH:'Cao', ULTRA:'Rất cao',
};

const decimal=(n:number,digits=2)=>n.toLocaleString('vi-VN',{minimumFractionDigits:digits,maximumFractionDigits:digits});
const multiple=(n:number,digits=2)=>`${decimal(n,digits)}×`;
const {low,high,ultra}=VSA_VOLUME;
function volumeMultiple(n:number){
  const boundary=[low,high,ultra].find(level=>n!==level&&n.toFixed(3)===level.toFixed(3));
  return boundary==null?multiple(n,3):`${n<boundary?'<':'>'} ${multiple(boundary,3)}`;
}
const legend=[
  {tier:'LOW',color:'Xanh lam',range:`≤ ${multiple(low)}`},
  {tier:'NORMAL',color:'Xám sáng',range:`trên ${multiple(low)} đến dưới ${multiple(high)}`},
  {tier:'HIGH',color:'Vàng',range:`${multiple(high)} đến dưới ${multiple(ultra)}`},
  {tier:'ULTRA',color:'Hồng',range:`≥ ${multiple(ultra)}`},
] as const;

function candleClue({stats,tier,reaction}:CandleRead) {
  if(!stats)return 'Đọc được mức khối lượng. Cần biên độ có ý nghĩa để đọc phản ứng giá.';
  if(reaction){
    const support=reaction.side==='SUPPORT';
    const direction=support?'trên':'dưới';
    const invalidate=support?'dưới':'trên';
    const event=reaction.kind==='RECLAIM'
      ? (support?'Thủng rồi lấy lại hỗ trợ':'Vượt rồi đóng lại dưới cản')
      : (support?'Giá dịch chuyển ít gần hỗ trợ, dù khớp nhiều':'Giá dịch chuyển ít gần cản, dù khớp nhiều');
    return `${event} ${price(reaction.level)}. Tại phiên này, chờ đóng ${direction} ${price(reaction.breakLevel)} để kiểm tra tiếp. Hủy nếu đóng ${invalidate} ${price(reaction.invalidation)}.`;
  }
  if(tier==='LOW')return 'Khớp ít hơn nền. Khi giá thử lại một vùng, cần xem giá có giữ vùng và phản ứng ở nến sau.';
  if(tier==='NORMAL')return 'Mức khớp quanh nền. Xem vị trí đóng cửa và vùng giá đang kiểm tra.';
  if(stats.spreadRatio<1.25)return 'Khớp nhiều, biên độ xấp xỉ nền hoặc hẹp hơn. Đối chiếu vùng hỗ trợ/cản và nến tiếp theo.';
  if(stats.closeLocation>=.65)return 'Khớp nhiều, biên rộng và đóng gần đỉnh. Kiểm tra giá có giữ được phần tăng ở phiên sau.';
  if(stats.closeLocation<=.35)return 'Khớp nhiều, biên rộng và đóng gần đáy. Kiểm tra vùng hỗ trợ và phản ứng hồi ở phiên sau.';
  return 'Khớp nhiều, biên rộng và đóng giữa nến. Chờ giá đi tiếp khỏi vùng hiện tại.';
}

export function VsaVolumeGuide({time,read}:{time:number;read:CandleRead|null}) {
  return <section className="price-chart-vsa-guide" aria-label="Đọc màu khối lượng VSA">
    <ul className="price-chart-vsa-key" aria-label="Chú giải màu khối lượng VSA">
      {legend.map(({tier,color,range})=><li key={tier}>
        <i aria-hidden="true" style={{backgroundColor:VSA_VOLUME_COLORS[tier]}}/>
        <b>{color}</b> {VSA_VOLUME_LABELS[tier].toLowerCase()} · {range}
      </li>)}
      <li><i aria-hidden="true" style={{backgroundColor:VSA_UNRATED_VOLUME_COLOR}}/><b>Xám mờ</b> chưa xếp mức</li>
    </ul>
    <p className="price-chart-vsa-reference">So với trung vị {VSA_BASE_SESSIONS} nến D đã chốt trước đó. Màu thân nến theo chiều mở–đóng cửa. Rê hoặc chạm biểu đồ để đọc từng phiên.</p>
    <div className="price-chart-vsa-read" data-vsa-tier={read?.tier??'UNRATED'}>
      <strong>VSA · {formatVnSession(time)}</strong>
      {read?.tier&&read.rvol!=null?<><span className="price-chart-vsa-current" style={{color:VSA_VOLUME_COLORS[read.tier]}}>
        {VSA_VOLUME_LABELS[read.tier]} · {volumeMultiple(read.rvol)} KL nền
      </span>
      {read.stats&&<span>Biên {multiple(read.stats.spreadRatio)} · đóng {decimal(read.stats.closeLocation*100,0)}% từ đáy</span>}
      <p>{candleClue(read)}</p></>:
        <p>{read?'Cần 20 nến liền trước và nến đang đọc có giá, khối lượng hợp lệ.':'Phiên này chưa có nến D đã chốt tại mốc tải.'}</p>}
    </div>
  </section>;
}
