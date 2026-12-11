import {fmt, price} from '../model';
import type {RangeEntry} from './range-entry';

const money = new Intl.NumberFormat('vi-VN');

export function RangeEntryDetails({read, stop, projectedTarget}: {read:RangeEntry; stop:number|null; projectedTarget?:number}) {
  return <div className="rc-entry-details">
    <div className="rc-entry-levels">
      {read.reference && <span>Vùng quan sát <b>{read.reference.map(price).join(' – ')}</b></span>}
      {stop != null && <span>Mốc vô hiệu <b>{price(stop)}</b></span>}
      {read.resistance && <span>Cản gần <b>{price(read.resistance.price)}</b> · {read.resistance.source}</span>}
      {read.entry && <span>Vùng giá đủ biên <b>{read.entry.map(money.format).join(' – ')} đ</b></span>}
    </div>
    {read.economics && <p>Tại giá phiên sau chi phí · tới cản <b>{fmt(read.economics.netGainPct,2)}%</b> · tại mốc vô hiệu <b>−{fmt(read.economics.netLossPct,2)}%</b> · R:R <b>{fmt(read.economics.netRR,2)}×</b> / cần {fmt(read.minimumRR,2)}×</p>}
    {read.state === 'THIN_REWARD' && read.maxEntry != null && read.reference &&
      <p>Để đạt cả R:R và dư địa gộp {fmt(read.minimumMovePct,1)}%, giá cần ≤ {money.format(Math.floor(read.maxEntry))} đ, dưới vùng quan sát. Chờ cấu trúc mới.</p>}
    {read.state === 'WAIT_PULLBACK' && <p>Canh nhịp lùi về vùng đủ biên và kiểm tra phản ứng cầu.</p>}
    {read.state === 'WAIT_RECLAIM' && <p>Chờ giá lấy lại vùng quan sát rồi đánh giá lại cầu và đáy.</p>}
    {read.state === 'NO_LEVELS' && <p>Cần vùng quan sát, mốc vô hiệu và cản đã xác định.</p>}
    {projectedTarget != null && <p>Dự phóng mẫu hình <b>{price(projectedTarget)}</b> · {read.resistance ? 'xem lại sau khi vượt cản' : 'cần xác định cản trước'}.</p>}
  </div>;
}
