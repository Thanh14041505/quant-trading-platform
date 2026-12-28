import { lazy, useSyncExternalStore, useState, useEffect } from 'react';
import { WorkspaceSlot } from '../workspace/WorkspaceSlot';
import type { Analysis, Feed, Settings } from '../model';
import type { StrategyLaunch } from '../strategy-lab/StrategyLab';
import type { Family } from '../research';
import type { SmartFrame } from '../smart-filters';
import type { TradingMembership } from '../workspace/sector-context';
import './lab.css';

const Study = lazy(() => import('../validation/StudyPanel').then((m) => ({ default: m.StudyPanel })));
const Exact = lazy(() => import('../strategy-lab/StrategyLab').then((m) => ({ default: m.StrategyLab })));
const Basic = lazy(() => import('../BacktestLab').then((m) => ({ default: m.BacktestLab })));
const Portfolio = lazy(() => import('../portfolio/PortfolioLab').then((m) => ({ default: m.PortfolioLab })));
const tabs = { single: 'Một mã', matrix: 'Ma trận', portfolio: 'Danh mục', study: 'Kiểm định' };
const descriptions:Record<string,string> = {
  single:'Xem từng lệnh và điểm vào',
  matrix:'So sánh mã và chiến thuật',
  portfolio:'Mô phỏng dùng chung vốn',
  study:'Đánh giá độ tin cậy',
};
function subscribe(fn: () => void) {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
}
type Props = {
  feeds: Record<string, Feed>;
  analyses: Analysis[];
  mode: string;
  settings: Settings;
  apiKey: string;
  initialSymbol: string;
  onOpen: (s: string) => void;
  membership: TradingMembership;
  scanning: boolean;
  launch: StrategyLaunch | null;
  family: { family: Family; frame: SmartFrame; at: number } | null;
};
export default function Workspace({ launch, family, scanning, ...props }: Props) {
  const [symbol, setSymbol] = useState(props.initialSymbol);
  useEffect(() => setSymbol(props.initialSymbol), [props.initialSymbol, launch, family]);
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => '#backtest',
  );
  const query = new URLSearchParams(hash.split('?')[1]);
  const tab = hash.startsWith('#strategy-lab')
    ? 'study'
    : Object.hasOwn(tabs, query.get('tab') ?? '')
      ? query.get('tab')
      : 'single';
  const basic = tab === 'single' && query.get('source') === 'family';
  const scanner = tab === 'portfolio' && query.get('source') === 'scanner';
  const { feeds, settings, mode, membership } = props;
  return (
    <div className="unified-lab">
      <nav className="lab-line lab-nav" aria-label="Chế độ backtest">
        {Object.entries(tabs).map(([id, label]) => (
          <a key={id} aria-label={label} href={'#backtest?tab=' + id} aria-current={tab === id ? 'page' : undefined}>
            <strong>{label}</strong><small>{descriptions[id]}</small>
          </a>
        ))}
      </nav>
      {tab === 'single' && (
        <div className="lab-line lab-modes">
          <a href="#backtest?tab=single" aria-current={!basic}>
            Đúng rule Scanner
          </a>
          <a href="#backtest?tab=single&source=family" aria-current={basic}>
            Đối chứng độc lập D/W/M
          </a>
        </div>
      )}
      {tab === 'portfolio' && (
        <div className="lab-line lab-modes">
          <a href="#backtest?tab=portfolio" aria-current={!scanner}>
            Một rule D · chung vốn
          </a>
          <a href="#backtest?tab=portfolio&source=scanner" aria-current={scanner}>
            Toàn bộ Scanner T+
          </a>
        </div>
      )}
      <WorkspaceSlot name="lab-single" active={tab === 'single' && !basic}>
        <Exact
          {...props}
          initialSymbol={symbol}
          onSymbol={setSymbol}
          launch={launch?.symbols.length === 1 ? launch : null}
        />
      </WorkspaceSlot>
      <WorkspaceSlot name="lab-basic" active={basic}>
        <Basic
          {...props}
          initialSymbol={symbol}
          onSymbol={setSymbol}
          initialFamily={family?.family}
          initialFrame={family?.frame}
          launchAt={family?.at}
        />
      </WorkspaceSlot>
      <WorkspaceSlot name="lab-matrix" active={tab === 'matrix'}>
        <Exact {...props} matrix launch={launch && launch.symbols.length !== 1 ? launch : null} />
      </WorkspaceSlot>
      <WorkspaceSlot name="lab-portfolio" active={tab === 'portfolio' && !scanner}>
        <Portfolio {...{ feeds, settings, mode }} />
      </WorkspaceSlot>
      <WorkspaceSlot name="lab-study" active={tab === 'study' || scanner}>
        <Study {...{ feeds, settings, mode, membership, scanning }} accountOnly={scanner} />
      </WorkspaceSlot>
    </div>
  );
}
