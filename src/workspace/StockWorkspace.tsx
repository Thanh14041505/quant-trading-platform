import { lazy, type ComponentProps } from 'react';
import type Profile from './StockProfile';
import type Screen from './StockScreen';
import type StockDetail from '../StockDetail';

const StockProfile = lazy(() => import('./StockProfile'));
const StockScreen = lazy(() => import('./StockScreen'));
const Detail = lazy(() => import('../StockDetail'));
const DivergenceMonitor = lazy(() =>
  import('../DivergenceMonitor').then((module) => ({ default: module.DivergenceMonitor })),
);

type Props = Omit<ComponentProps<typeof Profile>, 'children' | 'decision'> &
  Omit<ComponentProps<typeof Screen>, 'active' | 'sectorContext'> &
  Pick<ComponentProps<typeof StockDetail>, 'decision' | 'cohort' | 'working' | 'asOf'>;

export default function StockWorkspace({
  active,
  decision,
  asOf,
  sectorContext,
  participants,
  financial,
  report,
  openBacktest,
  feeds,
  settings,
  mode,
  requestedChartSetup,
  scanStrength,
  profile,
  profileError,
  jumpToChart,
  cohort,
  working,
}: Props) {
  const symbol = active.row.symbol;
  // Hồ sơ chỉ dùng quyết định cùng phiên. Phần đối chiếu bên dưới nhận cả ngày của quyết định.
  const sameSessionDecision = asOf === active.feed.sessionDate ? decision : undefined;

  return (
    <StockProfile
      active={active}
      decision={sameSessionDecision}
      sectorContext={sectorContext}
      participants={participants}
      financial={financial}
      report={report}
      openBacktest={openBacktest}
    >
      <StockScreen
        active={active}
        feeds={feeds}
        settings={settings}
        mode={mode}
        requestedChartSetup={requestedChartSetup}
        scanStrength={scanStrength}
        profile={profile}
        profileError={profileError}
        sectorContext={sectorContext}
        jumpToChart={jumpToChart}
      />
      <details className="panel stock-study-diagnostics">
        <summary>Phân kỳ đã xác nhận và tín hiệu sớm</summary>
        <DivergenceMonitor a={active} />
      </details>
      <button className="button ghost detail-backtest" onClick={openBacktest}>
        Backtest riêng {symbol}
      </button>
      <Detail
        a={active}
        decision={decision}
        asOf={asOf}
        settings={settings}
        cohort={cohort}
        working={working}
      />
    </StockProfile>
  );
}
