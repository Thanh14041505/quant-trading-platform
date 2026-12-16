import {FlowPanel} from '../research/FlowPanel.jsx';
import {useMemo} from 'react';
import type {Feed,Settings} from '../model';
import {fmt,parseWatchlist} from '../model';
import type {TradingMembership} from '../workspace/industries';
import {marketInternals} from './market-health';
import {transitions,signalChangeSummary,settingsKey,type LedgerRun} from './engine';
import {overviewMarket} from '../overview/market';
import {marketLiquidity} from '../overview/impact';
import {HealthRead} from './HealthRead';

export function MarketHealthPanel({feeds,settings,runs,mode,membership}:{
  feeds:Record<string,Feed>;settings:Settings;runs:LedgerRun[];mode:string;membership:TradingMembership;
}){
  const demo=mode==='demo';
  const scope=useMemo(()=>parseWatchlist(settings.watchlist).slice(0,demo?30:undefined),[settings.watchlist,demo]);
  const m=useMemo(()=>marketInternals(feeds,scope,membership,demo),[feeds,scope,membership,demo]);
  const market=useMemo(()=>overviewMarket(feeds,scope,membership,demo),[feeds,scope,membership,demo]);
  const liquidity=useMemo(()=>marketLiquidity(market,feeds,demo),[market,feeds,demo]);
  const changes=useMemo(()=>transitions(runs,mode).filter(e=>e.at>=Date.now()-7*86400000),[runs,mode]);
  const signalChanges=useMemo(()=>signalChangeSummary(runs,mode,settingsKey(settings)),[runs,mode,settings]);
  return <section className="panel desk-panel">
    <h3>{m.regime} · Sức khỏe bên trong mẫu đang theo dõi</h3>
    <FlowPanel market={market} liquidity={liquidity}/>
    <HealthRead feeds={feeds} scope={scope} key={m.session} m={m} bars={market.benchmark} liquidity={liquidity} demo={demo}/>
    <h3>Mức tham gia ngành</h3>
    <p>{m.classified}/{m.scope} mã có phân ngành. Nhóm dưới 3 mã hoặc phủ dưới 70% chỉ hiển thị số liệu.</p>
    <div className="table-scroll"><table><thead><tr><th>Ngành trong mẫu</th><th>Đủ phiên / theo dõi</th>
      <th>Trên MA50</th><th>So VNINDEX 20 phiên</th><th>Phạm vi</th></tr></thead>
      <tbody>{m.sectors.map(g=><tr key={g.name}><td>{g.name}</td><td>{g.n}/{g.scope} · {fmt(g.coverage,1)}%</td>
        <td>{g.pct===null?'—':fmt(g.pct,1)+'%'}</td><td>{g.rs20===null?'—':fmt(g.rs20,1)+' đ.%'}</td>
        <td>{g.n>=3&&g.coverage>=70?'Đủ mẫu tối thiểu của danh sách này':'Mẫu nhỏ / thiếu phiên'}</td></tr>)}</tbody>
    </table></div>
    <h3>Thay đổi tín hiệu 7 ngày lịch đã ghi nhận</h3>{signalChanges?<p>So {signalChanges.from}→{signalChanges.to}, {signalChanges.common} mã chung: {signalChanges.baseNew} mã mới ghi nhận nền, {signalChanges.baseHolding} mã tiếp tục giữ nền, {signalChanges.newSignals} mã có trigger mới, {signalChanges.cancelled} mã mất trigger, {signalChanges.persisting} mã còn giữ trigger, {signalChanges.dataLoss} mã thiếu dữ liệu/kết quả, {signalChanges.liquidityLoss} mã dưới ngưỡng thanh khoản, {signalChanges.priceLoss} mã dưới ngưỡng giá cơ bản. Các nhóm có thể giao nhau.</p>:<p>Chưa đủ 2 quan sát cùng engine/cấu hình để đếm thay đổi.</p>}<p>{changes.length} thay đổi từ nhật ký; chỉ so cùng engine/cấu hình và có quan sát trước. Thời gian không chạy app không có quan sát, không xem là không có sự kiện.</p><p>Hiệu quả từng chiến thuật theo regime: xem phần mổ xẻ tại Strategy Lab. Đây là phân tổ từ lệnh backtest thực sự, không suy ra chỉ từ số lượng breakout.</p></section>;
}
