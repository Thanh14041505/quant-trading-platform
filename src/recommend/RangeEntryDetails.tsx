import {InfoKind} from './InfoKind';
import {fmt, price} from '../model';
import type {RangeEntry} from './range-entry';

const money = new Intl.NumberFormat('vi-VN');

export function RangeEntryDetails({read, stop, projectedTarget}: {read:RangeEntry; stop:number|null; projectedTarget?:number}) {
  return <div className="rc-entry-details">
    <div className="rc-entry-levels"><InfoKind of="levels"/>
      {read.reference && <span>Vùng quan sát <b>{read.reference.map(price).join(' – ')}</b></span>}
      {stop != null && <span>Mốc vô hiệu <b>{price(stop)}</b></span>}
      {read.resistance && <span>Cản gần · TP1 <b>{price(read.resistance.price)}</b> · {read.resistance.source}</span>}
      {read.entry && <span>Vùng giá đủ biên <b>{read.entry.map(money.format).join(' – ')} đ</b></span>}
    </div>
    {read.stopBasis&&stop!=null&&<p><InfoKind of="indicator"/>{read.stopBasis}{read.atr!=null?' · ATR14 '+price(read.atr):''}</p>}
    {!!read.minimumNetPct&&<p>Yêu cầu tối thiểu {read.minimumNetPct}% ròng và R:R {fmt(read.minimumRR,2)}× đến cản gần.</p>}
    {read.next&&read.resistance&&<p><InfoKind of="levels"/>TP2 tham khảo <b>{price(read.next.price)}</b> · {read.next.source}. Chỉ xét khi vượt và giữ được {price(read.resistance.price)}.</p>}
    {read.atEntry&&read.entry&&<p className="rc-at-entry"><InfoKind of="levels"/>Tại giá vào tối đa <b>{money.format(read.entry[1])} đ</b> · <InfoKind of="economics"/>R:R ròng tới TP1 <b>{fmt(read.atEntry.netRR,2)}×</b> · lãi {fmt(read.atEntry.netGainPct,2)}% / lỗ {fmt(read.atEntry.netLossPct,2)}%</p>}
    {read.economics && <p><InfoKind of="economics"/>Tại giá phiên sau chi phí · tới cản <b>{fmt(read.economics.netGainPct,2)}%</b> · tại mốc vô hiệu <b>−{fmt(read.economics.netLossPct,2)}%</b> · R:R <b>{fmt(read.economics.netRR,2)}×</b> / cần {fmt(read.minimumRR,2)}×</p>}
    {read.state === 'THIN_REWARD' && read.maxEntry != null && read.reference &&
      <p><InfoKind of="economics"/>{read.constraint&&<b>{read.constraint} · </b>}Để đạt R:R{read.minimumNetPct?', lãi ròng '+read.minimumNetPct+'%':''} và dư địa gộp {fmt(read.minimumMovePct,1)}%{read.atr?' cùng biên tối thiểu 1 ATR':''}, giá cần ≤ {money.format(Math.floor(read.maxEntry))} đ{read.maxEntry<read.reference[0]?', dưới vùng quan sát':'. Chưa có giá khả thi trong vùng quan sát'}. Chờ cấu trúc mới.</p>}
    {read.state === 'WAIT_PULLBACK' && <p>Canh nhịp lùi về vùng đủ biên và kiểm tra phản ứng cầu.</p>}
    {read.state === 'WAIT_RECLAIM' && <p>Chờ giá lấy lại vùng quan sát rồi đánh giá lại cầu và đáy.</p>}
    {read.state === 'NO_LEVELS' && <p>Cần vùng quan sát, mốc vô hiệu và cản đã xác định.</p>}
    {projectedTarget != null && <p><InfoKind of="levels"/>Dự phóng mẫu hình <b>{price(projectedTarget)}</b> · {read.resistance ? 'xem lại sau khi vượt cản' : 'cần xác định cản trước'}.</p>}
  </div>;
}
