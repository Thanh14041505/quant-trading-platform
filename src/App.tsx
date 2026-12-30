import { demoSession } from './demo-session';
import { scanSnapshot } from './decision/snapshot';
import { buildDecisionRun } from './decision/record';
import { useDecisionLedger } from './decision/use-ledger';
import { PlanCells, PlaybookPrice } from './PlanPrice';
import { evidenceChecklist, ticketEntry } from './execution';
import { prepareSignals, scannerSignal, scannerDecision } from './recommend/engine';
import { legacyApiHint } from './market-feed';
import { useReport } from './recommend/use-report';
import './validation/study.css';
import './recommend/decision-trace.css';
import { sessionKey } from './session-clock.mjs';
import { version as appVersion } from '../package.json';
import { participantRetryAt, useParticipantHistory } from './institutional/client';
import type { StructureConfluenceRow } from './recommend/structure-confluence';
import { settingsKey } from './desk/settings-key';
import { profileMatch, profileKey } from './strategy-lab/profiles';
import { useProfiles } from './strategy-lab/profile-storage';
import { SCENARIOS } from './market-context';
import {
  STRATEGY_FAMILIES,
  FAMILY_LABELS,
  leadFamilies,
  allLeading,
  profileLabel,
  playbookIsLead,
} from './strategy-profile';
import './resistance.css';
import './market-map/map-research.css';
import './market-map/research-ticket.css';
import './market-map/research-methods.css';
import { smcSwingPercent, SMC_SWING_MIN, SMC_SWING_MAX } from './quant/smc-config';
import { ScreenBoundary, WorkspaceSlot } from './workspace/WorkspaceSlot';
import { screenFromHash, savedScreen, savedScannerTab, writeUi } from './workspace/ui-state';
import './signal-events/signal-events.css';
import './strength.css';
import { strengthMatches } from './strength';
import type { StrengthBand } from './strength';
import './workspace/workspace.css';
import { scanRelative } from './workspace/scan-relative';
import { createScanPeerGroups } from './workspace/scan-peer-groups';
import type { ScanRelativePeriod } from './workspace/scan-relative';
import { useSectorContext, type SectorContext } from './workspace/sector-context';
import { turnover20, sortAnalyses } from './scanner-sort';
import './desk/desk.css';
import './desk/health-read.css';
import { useLedger } from './desk/useLedger';
import { viewTone } from './ui-semantics';
import './strategy-lab/strategy-lab.css';
import type { StrategyLaunch } from './strategy-lab/StrategyLab';
import './money-flow/money-flow.css';
import { smartMatches, smartRead } from './smart-filters';
import type { Family } from './research';
import type { SmartId, SmartFrame, SmartTiming } from './smart-filters';
import { ACCUMULATION_NAMES } from './accumulation';
import { SHORT_BASE_NAMES } from './short-base';
import { analysisDiagnostics } from './diagnostics';
import { useAnalysis } from './use-analysis';
import { snapshotOf, validateSnapshot } from './snapshots';
import type { SnapshotMeta, SavedSnapshot } from './snapshots';

import { buildFocusReport } from './focus';
import type { MapOrigin, MapPending } from './market-map/MapResearch';
import { ResearchPanel, ResearchFilters, matchResearch, emptyResearchFilter } from './ResearchPanel';

import { parseConfirmedDivergenceView } from './divergence-filter';
import { isWyckoffView, wyckoffBiasLabel } from './strategy-lab/wyckoff-display';
import './divergence-monitor.css';
import { BASE_VIEWS, VIEWS, isBaseView, matchesView } from './views';
import { DECISIONS } from './execution';
import { lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  PanelsTopLeft,
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  ChevronRight,
  CircleHelp,
  Database,
  FlaskConical,
  LayoutDashboard,
  ListFilter,
  Play,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { defaults, fmt, parseWatchlist, price, SETUPS } from './model';
import type { Analysis, Feed, Settings } from './model';
import { FULL_WATCHLIST } from './quant/config';
import { Spark } from './Spark';
import { assertSnapshotBasis, fetchFeeds, restoreFeeds, restoreSavedSnapshot, saveFeeds } from './data';

const FunnelPanel = lazy(() =>
  import('./workspace/ScannerWidgets').then((m) => ({ default: m.FunnelPanel })),
);
const SymbolSectorWave = lazy(() =>
  import('./workspace/ScannerWidgets').then((m) => ({ default: m.SymbolSectorWave })),
);
const ScanRelativeCell = lazy(() =>
  import('./workspace/ScannerWidgets').then((m) => ({ default: m.ScanRelativeCell })),
);
const StrengthCell = lazy(() =>
  import('./workspace/ScannerWidgets').then((m) => ({ default: m.StrengthCell })),
);
const Overview = lazy(() => import('./overview/Overview').then((m) => ({ default: m.Overview })));
const FocusPanel = lazy(() => import('./FocusPanel').then((m) => ({ default: m.FocusPanel })));
const ConfirmedDivergenceCell = lazy(() =>
  import('./DivergenceMonitor').then((m) => ({ default: m.ConfirmedDivergenceCell })),
);
const DivergenceCell = lazy(() => import('./DivergenceMonitor').then((m) => ({ default: m.DivergenceCell })));
const BuyAudit = lazy(() => import('./recommend/BuyAudit').then((m) => ({ default: m.BuyAudit })));
const Institutional = lazy(() =>
  import('./institutional/Dashboard.jsx').then((m) => ({ default: m.Institutional })),
);
const StructureModule = lazy(() =>
  import('./structure/StructurePanel.jsx').then((m) => ({ default: m.StructureModule })),
);
const Recommend = lazy(() => import('./recommend/Recommend').then((m) => ({ default: m.Recommend })));
const ScanWorkspace = lazy(() =>
  import('./workspace/ScanWorkspace').then((m) => ({ default: m.ScanWorkspace })),
);
const Desk = lazy(() => import('./desk/Desk').then((m) => ({ default: m.Desk })));
const MoneyFlow = lazy(() => import('./money-flow/MoneyFlow').then((m) => ({ default: m.MoneyFlow })));
const MarketMap = lazy(() => import('./market-map/MarketMap.jsx'));
const MapResearch = lazy(() => import('./market-map/MapResearch').then((m) => ({ default: m.MapResearch })));
const HoldWorkspace = lazy(() => import('./hold/HoldWorkspace.jsx'));
const BacktestWorkspace = lazy(() => import('./lab/Workspace'));
const SmartFilters = lazy(() => import('./SmartFilters').then((m) => ({ default: m.SmartFilters })));

import { validateSettings } from './settings-validation';
const StockWorkspace = lazy(() => import('./workspace/StockWorkspace'));
const SettingsModal = lazy(() => import('./SettingsModal'));
function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem('tplus.settings') || 'null');
    if (!raw) return defaults;
    const next = { ...defaults };
    for (const key of Object.keys(defaults) as (keyof Settings)[])
      if (typeof raw[key] === typeof defaults[key]) Object.assign(next, { [key]: raw[key] });
    if (raw.setupPricing === 'SETUP-1') next.setupPricing = raw.setupPricing;
    validateSettings(next);
    return next;
  } catch {
    return defaults;
  }
}
function settingsCloudRequired(a: Analysis) {
  return a.technical.config.spanBPeriod + a.technical.config.displacement;
}
function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: string }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
function tone(a: string) {
  return /CÓ THỂ|THĂM DÒ|BULL|STRONG_BUY|^BUY$|Tích lũy/.test(a)
    ? 'up'
    : /BỎ QUA|EXIT|BEAR|SKIP|Phân phối|ERROR|HẾT HIỆU/.test(a)
      ? 'down'
      : /CHỜ|WATCH|WAIT/.test(a)
        ? 'amber'
        : 'neutral';
}
function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}
export function App() {
  const [settings, setSettings] = useState(loadSettings),
    [feeds, setFeeds] = useState<Record<string, Feed>>(restoreFeeds),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [mode, setMode] = useState<'live' | 'demo'>('live'),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState([0, 0]),
    [message, setMessage] = useState(''),
    [openSettings, setOpenSettings] = useState(false),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all'),
    [setupFilter, setSetupFilter] = useState('all'),
    [sort, setSort] = useState('default'),
    [expandedCards, setExpandedCards] = useState(false),
    [selected, setSelected] = useState<string | null>(() =>
      location.hash.startsWith('#stock-') ? decodeURIComponent(location.hash.slice(7)) : null,
    ),
    [key, setKey] = useState('');
  const [scenario, setScenario] = useState('all');
  const [strengthBand, setStrengthBand] = useState<StrengthBand>('all');
  const [strategyLaunch, setStrategyLaunch] = useState<StrategyLaunch | null>(null);
  const [btLaunch, setBtLaunch] = useState<{ family: Family; frame: SmartFrame; at: number } | null>(null);
  const [smartTiming, setSmartTiming] = useState<SmartTiming>('new');
  const [smartId, setSmartId] = useState<SmartId | ''>('');
  const [smartFrame, setSmartFrame] = useState<SmartFrame>('D');
  const [screen, setScreen] = useState(() => screenFromHash(location.hash, savedScreen())),
    [btSymbol, setBtSymbol] = useState('OCB'),
    [researchFilter, setResearchFilter] = useState(emptyResearchFilter),
    [focusView, setFocusView] = useState('watch'),
    [snapshotStatus, setSnapshotStatus] = useState('Đang khôi phục snapshot…'),
    [snapshotMeta, setSnapshotMeta] = useState<SnapshotMeta | null>(null);
  const [mapStudy, setMapStudy] = useState<{
    symbol: string;
    origin: MapOrigin;
    settings: Settings;
    sectorContext?: SectorContext;
  } | null>(null);
  const [mapStock, setMapStock] = useState<string | null>(null),
    [mapPending, setMapPending] = useState<MapPending | null>(null);
  const mapStudyOpen = screen === 'map' && mapStudy && mapStock === mapStudy.symbol ? mapStudy : null;
  const mapReturn = useRef<{
    top: number;
    anchor: HTMLElement | null;
    offset: number;
    restoreScroll: ScrollRestoration;
  } | null>(null);
  const pendingMapReturn = useRef(false);
  const openMapStock = (symbol: string, origin: MapOrigin) => {
    const anchor = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
    mapReturn.current = {
      top: window.scrollY,
      anchor,
      offset: anchor?.getBoundingClientRect().top ?? 0,
      restoreScroll: window.history.scrollRestoration,
    };
    window.history.scrollRestoration = 'manual';
    if (location.hash !== '#market-map') window.history.replaceState(window.history.state, '', '#market-map');
    setMapStudy({
      symbol,
      origin,
      settings,
      sectorContext: sectorContext.wave.asOf === origin.asOf ? sectorContext : undefined,
    });
    setMapStock(symbol);
    setSelected(null);
    location.hash = 'map-stock-' + symbol;
  };
  const backToMap = () => window.history.back();
  useLayoutEffect(() => {
    if (mapStudyOpen) {
      window.history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);
      return;
    }
    const saved = mapReturn.current;
    if (!saved) return;
    if (screen === 'map' && pendingMapReturn.current) {
      pendingMapReturn.current = false;
      const anchor = saved.anchor;
      window.scrollTo(
        0,
        anchor?.getClientRects().length
          ? window.scrollY + anchor.getBoundingClientRect().top - saved.offset
          : saved.top,
      );
    }
    window.history.scrollRestoration = saved.restoreScroll;
  }, [screen, mapStudyOpen]);
  const goLab = (target: string) => {
    setScreen('backtest');
    setSelected(null);
    location.hash = 'backtest' + target;
    window.scrollTo(0, 0);
  };
  const openBacktest = (symbol?: string) => {
    if (symbol) {
      setBtSymbol(symbol);
      setBtLaunch(null);
      setStrategyLaunch(null);
    }
    goLab('');
  };
  const exactBacktest = (id: SmartId, frame: SmartFrame, symbols: string[]) => {
    setStrategyLaunch({ id, frame, symbols, at: Date.now() });
    if (symbols.length === 1) setBtSymbol(symbols[0]);
    goLab('?tab=' + (symbols.length === 1 ? 'single' : 'matrix'));
  };
  const abort = useRef<AbortController | null>(null),
    feedsTouched = useRef(false),
    sourceGeneration = useRef(0);
  useEffect(() => {
    let alive = true;
    restoreSavedSnapshot()
      .then((saved) => {
        if (!alive || feedsTouched.current) return;
        if (saved) {
          setFeeds(saved.feeds);
          setMode('live');
          setErrors(saved.meta.errors || {});
          setSnapshotMeta(saved.meta);
          setSnapshotStatus('Đã khôi phục dữ liệu đã lưu, chưa gọi lại nguồn giá.');
        } else setSnapshotStatus('Chưa có snapshot đã lưu.');
      })
      .catch((e) => {
        if (alive && !feedsTouched.current) setSnapshotStatus('Không khôi phục được: ' + String(e.message));
      });
    return () => {
      alive = false;
    };
  }, []);
  const [extraScope, setExtraScope] = useState<{ list: string; codes: string[] }>();
  const symbols = useMemo(
    () => (extraScope?.list === settings.watchlist ? extraScope.codes : parseWatchlist(settings.watchlist)),
    [settings.watchlist, extraScope],
  );
  useEffect(() => {
    setExtraScope(undefined);
  }, [settings.watchlist]);
  const participants = useParticipantHistory(mode, key, mode === 'live' ? feeds.VNINDEX : undefined);
  const analysis = useAnalysis({ feeds, settings, symbols, mode }, screen === 'scanner' ? selected : null);
  useEffect(() => {
    writeUi('screen', screen);
  }, [screen]);
  const analyses = analysis.analyses,
    analysisErrors = analysis.errors;
  const analyzedInput = analysis.input;
  const awaitingInput =
    symbols.some((s) => feeds[s]) &&
    (analyzedInput?.feeds !== feeds ||
      analyzedInput.settings !== settings ||
      analyzedInput.symbols !== symbols ||
      analyzedInput.mode !== mode);
  const scanWorking =
    busy || (!analysis.paused && !analysis.failure && (awaitingInput || analysis.pending > 0));
  const scanIssue =
    analysis.failure ||
    (analysis.paused ? 'Đã tạm dừng phân tích.' : !Object.keys(feeds).length ? message : '');
  const scanScope = useMemo(() => (mode === 'demo' ? symbols.slice(0, 30) : symbols), [mode, symbols]);
  const sectorContext = useSectorContext({ feeds, symbols: scanScope, mode, apiKey: key, scanning: busy });
  const scanStrength = useMemo(() => scanRelative(busy ? {} : feeds, scanScope), [busy, feeds, scanScope]);
  const scanPeerGroups = useMemo(
    () => createScanPeerGroups(feeds, scanScope, scanStrength, sectorContext.membership),
    [feeds, scanScope, scanStrength, sectorContext.membership],
  );
  const [alphaModule, setAlphaModule] = useState<typeof import('./alpha/universe')>();
  useEffect(() => {
    void import('./alpha/universe')
      .then(setAlphaModule)
      .catch(() => setMessage('Thiếu bộ dữ liệu xếp hạng.'));
  }, []);
  const decisionClock = useMemo(
    () => Math.max(analysis.clock ?? 0, Date.now()),
    [analysis.clock, feeds, settings, mode, sectorContext.membership, participants.engineRows],
  );
  const universe = useMemo(
    () =>
      scanWorking || !analyses.length
        ? undefined
        : alphaModule?.universe(
            feeds,
            scanScope,
            sectorContext.membership,
            participants.engineRows,
            decisionClock,
            settings.alphaExposure,
          ),
    [
      alphaModule,
      analyses,
      feeds,
      scanScope,
      sectorContext.membership,
      participants.engineRows,
      scanWorking,
      settings.alphaExposure,
      decisionClock,
    ],
  );
  const canFinalize =
    !scanWorking &&
    !analysis.pending &&
    !analysis.failure &&
    !analysis.paused &&
    !!universe &&
    analyses.length > 0 &&
    analyses.every((a) => a.feed === feeds[a.row.symbol] && a.analysisSettingsKey === settingsKey(settings));
  const signals = useMemo(
    () =>
      !canFinalize ? undefined : prepareSignals(analyses, feeds, settings, mode, decisionClock, universe),
    [canFinalize, analyses, feeds, settings, mode, universe, decisionClock],
  );
  const decisionRun = useMemo(() => {
    if (
      !signals ||
      scanWorking ||
      analysis.pending ||
      analysis.failure ||
      analysis.paused ||
      !universe ||
      analyses.some((a) => a.feed !== feeds[a.row.symbol] || a.analysisSettingsKey !== settingsKey(settings))
    )
      return undefined;
    const snapshot = scanSnapshot(
      feeds,
      scanScope,
      settings,
      mode,
      signals.clock,
      sectorContext.membership,
      participants.engineRows,
      [
        analyses.map((a) => a.row.symbol).sort(),
        Object.entries({ ...errors, ...analysisErrors }).sort(),
        [...signals.tplusExecution]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([s, x]) => [s, x.status, x.source, x.reason, x.sized?.shares, x.structure?.id]),
      ],
    );
    return buildDecisionRun(snapshot, analyses, signals.tplusExecution, settings, signals.focusBySymbol, {
      ...errors,
      ...analysisErrors,
    });
  }, [
    signals,
    scanWorking,
    analysis.pending,
    analysis.failure,
    analysis.paused,
    universe,
    analyses,
    feeds,
    scanScope,
    settings,
    mode,
    sectorContext.membership,
    participants.engineRows,
    errors,
    analysisErrors,
  ]);
  const decisionBook = useDecisionLedger(decisionRun);
  const decisionBySymbol = useMemo(
    () => new Map(decisionRun?.records.map((r) => [r.symbol, r]) ?? []),
    [decisionRun],
  );
  const research = useReport(
    analyses,
    feeds,
    settings,
    mode,
    sectorContext.membership,
    signals,
    scanScope,
    scanWorking,
    screen === 'hold',
    decisionRun,
  );
  const scannerRows = useMemo(
    () => analyses.map((a) => scannerDecision(a, decisionBySymbol.get(a.row.symbol))),
    [analyses, decisionBySymbol],
  );
  const auditInput = useMemo(
    () => ({
      scope: scanScope,
      analyses,
      feeds,
      quoteErrors: errors,
      analysisErrors,
      settings,
      scanIssue,
      decisionRun,
    }),
    [scanScope, analyses, feeds, errors, analysisErrors, settings, scanIssue, decisionRun],
  );
  const auditAvailable = Boolean(
    analyses.length || scanIssue || Object.keys(errors).length || Object.keys(analysisErrors).length,
  );
  const active =
    screen === 'scanner' && analysis.detail?.row.symbol === selected && analysis.detail
      ? scannerDecision(analysis.detail, decisionBySymbol.get(analysis.detail.row.symbol))
      : undefined;
  const setupInChart = useRef<{
    row: StructureConfluenceRow;
    fetchedAt?: number;
    settingsKey: string;
  } | null>(null);
  const requestedSetup = setupInChart.current;
  const requestedChartSetup =
    active &&
    requestedSetup?.row.symbol === active.row.symbol &&
    requestedSetup.settingsKey === settingsKey(settings) &&
    !active.priceBasis?.needsRefresh &&
    !active.priceBasis?.benchmarkNeedsRefresh &&
    requestedSetup.row.asOf === active.feed.sessionDate &&
    requestedSetup.fetchedAt === active.feed.fetchedAt
      ? requestedSetup.row
      : undefined;
  const waitingDetail =
    screen === 'scanner' && !!selected && analyses.some((a) => a.row.symbol === selected) && !active;
  const historyKey = profileKey(settings, mode),
    profiles = useProfiles(historyKey);
  const history = useMemo(
    () =>
      new Map(
        analyses.map((a) => [
          a.row.symbol,
          profileMatch(
            a,
            profiles.items[a.row.symbol],
            feeds.VNINDEX,
            historyKey,
            a.analysisSettingsKey === settingsKey(settings),
          ),
        ]),
      ),
    [analyses, profiles.items, feeds.VNINDEX, historyKey],
  );
  const selectedProfile = active ? history.get(active.row.symbol) : undefined;
  const focus = useMemo(
    () => signals?.focus ?? buildFocusReport(analyses, feeds.VNINDEX, settings),
    [signals, analyses, feeds.VNINDEX, settings],
  );
  const focusSymbols = useMemo(() => focus.shortlist.map((r) => r.symbol), [focus]);
  const ledgerRows = useMemo(
    () =>
      settings.alphaExposure
        ? analyses.map((a) => scannerSignal(a, signals?.tplusExecution.get(a.row.symbol)))
        : analyses,
    [settings.alphaExposure, analyses, signals],
  );
  const ledgerBusy =
    !decisionRun ||
    busy ||
    analysis.working ||
    analysis.pending > 0 ||
    (!!settings.alphaExposure && !universe);
  const ledger = useLedger(ledgerRows, feeds, settings, symbols, mode, ledgerBusy, focusSymbols);
  const focusRows = focusView === 'holding' ? focus.holdingReview : focus.shortlist;
  const focusOrder = useMemo(() => new Map(focusRows.map((r, i) => [r.symbol, i])), [focusRows]);
  const activateFocus = () => {
    setScenario('all');
    setStrengthBand('all');
    setQuery('');
    setSetupFilter('all');
    setResearchFilter({ ...emptyResearchFilter });
    setSort('default');
    setFocusView('watch');
    setFilter('focus');
  };
  const activateAccumulation = () => {
    setScenario('all');
    setStrengthBand('all');
    setQuery('');
    setSetupFilter('all');
    setResearchFilter(emptyResearchFilter);
    setSmartId('');
    setSort('default');
    setFilter('accumulation');
  };
  const divergenceFilter = parseConfirmedDivergenceView(filter),
    wyckoffFilter = isWyckoffView(filter);
  const scopedRows = useMemo(
    () =>
      scannerRows.filter(
        (a) =>
          (scenario === 'all' || a.marketContext?.scenario === scenario) &&
          strengthMatches(a.strength, strengthBand) &&
          (!query || a.row.symbol.includes(query.toUpperCase())) &&
          (setupFilter === 'all' || a.setup === setupFilter) &&
          matchResearch(a, researchFilter),
      ),
    [scannerRows, query, setupFilter, researchFilter, strengthBand, scenario],
  );
  const rows = useMemo(
    () =>
      scopedRows
        .filter(
          (a) =>
            (filter === 'focus' ? focusOrder.has(a.row.symbol) : matchesView(a, filter)) &&
            (!smartId || smartMatches(a, smartId, smartFrame, smartTiming)),
        )
        .sort((a, b) => sortAnalyses(a, b, sort, filter, focusOrder, smartId, scanStrength.rows)),
    [scopedRows, filter, sort, focusOrder, smartId, smartFrame, smartTiming, scanStrength.rows],
  );
  const chartReturn = useRef<{ hash: string; y: number } | null>(null);
  useEffect(() => {
    const fn = (event: HashChangeEvent) => {
      const hash = location.hash,
        previous = new URL(event.oldURL).hash;
      if (previous.startsWith('#stock-') && chartReturn.current?.hash === hash) {
        const { y } = chartReturn.current;
        requestAnimationFrame(() => window.scrollTo(0, y));
      }
      if (!hash.startsWith('#stock-')) {
        chartReturn.current = null;
        setupInChart.current = null;
      }
      pendingMapReturn.current = hash === '#market-map' && previous.startsWith('#map-stock-');
      setScreen(screenFromHash(hash));
      setSelected(hash.startsWith('#stock-') ? hash.slice(7) : null);
      setMapStock(hash.startsWith('#map-stock-') ? hash.slice(11) : null);
    };
    if (location.hash.startsWith('#map-stock-'))
      window.history.replaceState(window.history.state, '', '#market-map');
    window.addEventListener('hashchange', fn);
    return () => window.removeEventListener('hashchange', fn);
  }, []);
  useEffect(() => () => abort.current?.abort(), []);
  const select = (s: string | null) => {
    setupInChart.current = null;
    setScreen('scanner');
    setSelected(s);
    location.hash = s ? 'stock-' + s : 'scanner-' + savedScannerTab();
    window.scrollTo({
      top: 0,
      behavior:
        chartReturn.current?.hash === '#overview' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
    });
  };
  const openRelativeScanner = (period: ScanRelativePeriod = 5) => {
    setScenario('all');
    setStrengthBand('all');
    setQuery('');
    setSetupFilter('all');
    setResearchFilter(emptyResearchFilter);
    setSmartId('');
    setFilter('all');
    setSort('scan' + period);
    setScreen('scanner');
    setSelected(null);
    location.hash = 'scanner-list';
    window.scrollTo(0, 0);
  };
  const openRecommended = (symbol: string, setup?: StructureConfluenceRow) => {
    if (location.hash !== '#recommend') window.history.replaceState(window.history.state, '', '#recommend');
    chartReturn.current = { hash: '#recommend', y: window.scrollY };
    select(symbol);
    if (setup)
      setupInChart.current = {
        row: setup,
        fetchedAt: feeds[symbol]?.fetchedAt,
        settingsKey: settingsKey(settings),
      };
  };
  const openFlowStock = (symbol: string) => {
    chartReturn.current = { hash: '#money-flow', y: window.scrollY };
    select(symbol);
  };
  const returnFromChart = () => {
    if (chartReturn.current) window.history.back();
    else select(null);
  };
  const persist = async (series = feeds, partial = false, scope = symbols, scanErrors = errors) => {
    setSnapshotStatus('Đang lưu snapshot…');
    try {
      const meta = await saveFeeds(series, {
        scope,
        bars: settings.bars,
        errors: scanErrors,
        partial: partial || scope.some((s) => !series[s]),
      });
      setSnapshotMeta(meta);
      setSnapshotStatus(
        'Đã lưu trên trình duyệt · ' +
          meta.symbols.filter((s) => s !== 'VNINDEX').length +
          ' mã' +
          (meta.partial ? ' · checkpoint / còn thiếu mã' : ''),
      );
      return meta;
    } catch (e) {
      setSnapshotStatus(
        'CHƯA LƯU: ' + (e instanceof Error ? e.message : String(e)) + ' · hãy tải bản sao JSON.',
      );
      return null;
    }
  };
  const restoreSnapshot = async () => {
    if (busy) return;
    const generation = ++sourceGeneration.current;
    feedsTouched.current = true;
    setSnapshotStatus('Đang khôi phục…');
    try {
      const saved = await restoreSavedSnapshot();
      if (generation !== sourceGeneration.current) return;
      if (!saved) throw Error('Chưa có snapshot.');
      setFeeds(saved.feeds);
      setMode('live');
      setErrors(saved.meta.errors || {});
      setSnapshotMeta(saved.meta);
      setSnapshotStatus('Đã khôi phục snapshot; ngày giá giữ nguyên.');
      setMessage('');
    } catch (e) {
      setSnapshotStatus('Không khôi phục được: ' + (e instanceof Error ? e.message : String(e)));
    }
  };
  const downloadSnapshot = () => {
    try {
      const saved = snapshotOf(feeds, { scope: symbols, bars: settings.bars, errors });
      const url = URL.createObjectURL(new Blob([JSON.stringify(saved)], { type: 'application/json' })),
        a = document.createElement('a');
      a.href = url;
      a.download = 'tplus-snapshot-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setSnapshotStatus((e as Error).message);
    }
  };
  const importSnapshot = async (file: File | undefined) => {
    if (!file || busy) return;
    const generation = ++sourceGeneration.current;
    try {
      if (file.size > 180 * 1024 * 1024) throw Error('Snapshot quá lớn (>180MB).');
      const saved = validateSnapshot(JSON.parse(await file.text()) as SavedSnapshot);
      assertSnapshotBasis(saved.feeds);
      if (generation !== sourceGeneration.current) return;
      feedsTouched.current = true;
      setMode('live');
      setFeeds(saved.feeds);
      setErrors(saved.meta.errors || {});
      setMessage('');
      const next = { ...settings, watchlist: saved.meta.scope.join(', ') };
      setSettings(next);
      try {
        localStorage.setItem('tplus.settings', JSON.stringify(next));
      } catch {}
      await persist(saved.feeds, saved.meta.partial, saved.meta.scope, saved.meta.errors);
    } catch (e) {
      setSnapshotStatus('Không nạp được: ' + (e as Error).message);
    }
  };
  const [retryAt, setRetryAt] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(() => setRetryAt(0), Math.min(Math.max(0, retryAt - Date.now()), 2_147_483_647));
    return () => clearTimeout(timer);
  }, [retryAt]);
  const runScope = JSON.stringify([symbols, settings.bars, sessionKey(Date.now())]);
  const retryRun = useRef({ scope: '', generation: -1 });
  const missingCount = [...new Set(['VNINDEX', ...symbols])].filter((s) => !feeds[s]).length;
  const savedPartial =
    snapshotMeta?.partial &&
    JSON.stringify([snapshotMeta.scope, snapshotMeta.bars, sessionKey(snapshotMeta.savedAt)]) === runScope;
  const mayRetry =
    mode === 'live' &&
    missingCount > 0 &&
    (savedPartial ||
      (retryRun.current.scope === runScope && retryRun.current.generation === sourceGeneration.current));
  const run = async (retry = false, refresh?: readonly string[]) => {
    if (abort.current || busy || retryAt > Date.now() || (retry && !mayRetry && !refresh)) return;
    ++sourceGeneration.current;
    feedsTouched.current = true;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setMode('live');
    setMessage('');
    retryRun.current = { scope: runScope, generation: sourceGeneration.current };
    let legacy = false;
    const onLegacy = () => {
      legacy = true;
      setMessage(legacyApiHint + ' Đang xác minh lịch sử trực tiếp với VNDirect.');
    };
    const total = new Set(['VNINDEX', ...symbols]).size;
    // Tái dùng giá đã đủ phiên. Chỉ loại mã được yêu cầu tải lại khỏi gói đầu vào.
    const wanted = new Set(refresh?.filter((symbol) => symbols.includes(symbol)));
    const seed = retry
      ? Object.fromEntries(Object.entries(feeds).filter(([symbol]) => !wanted.has(symbol)))
      : {};
    let latest: Record<string, Feed> = seed,
      latestErrors: Record<string, string> = retry ? errors : {},
      checkpoint = Object.keys(seed).length;
    setErrors(latestErrors);
    setProgress([checkpoint, total]);
    setFeeds(latest);
    try {
      await fetchFeeds(
        symbols,
        settings.bars,
        key,
        controller.signal,
        (done, total, series, err) => {
          latest = series;
          latestErrors = err;
          setProgress([done, total]);
          setFeeds(series);
          setErrors(err);
          if (done - checkpoint >= 16 && Object.keys(series).some((s) => s !== 'VNINDEX')) {
            checkpoint = done;
            void persist(series, true, symbols, err);
          }
        },
        retry ? { feeds: seed, errors, refresh: wanted } : undefined,
        onLegacy,
      );
      if (Object.keys(latest).some((s) => s !== 'VNINDEX'))
        await persist(latest, false, symbols, latestErrors);
      controller.signal.throwIfAborted();
      let journal = '';
      try {
        const { saveScanTurns } = await import('./market-map/turn-journal.mjs');
        journal = await saveScanTurns(
          Object.fromEntries(Object.entries(latest).filter(([s]) => !latestErrors[s])),
          symbols,
          controller.signal,
        );
      } catch {
        controller.signal.throwIfAborted();
        journal = 'Chưa lưu được nhật ký đổi chiều trên trình duyệt này.';
      }
      setMessage(
        `Đã tải giá ${symbols.filter((s) => latest[s]).length}/${symbols.length} mã · VNINDEX ${latest.VNINDEX ? 'đã tải' : 'còn thiếu'}. ${journal}${legacy ? ' ' + legacyApiHint : ''}`,
      );
    } catch (e) {
      const issue = e as { status?: number; retryAfter?: string | null };
      if (issue.status === 429) setRetryAt(participantRetryAt(issue.retryAfter ?? null, 429, undefined) ?? 0);
      setMessage(
        controller.signal.aborted
          ? 'Đã dừng; giữ dữ liệu đã tải xong.'
          : e instanceof Error
            ? e.message
            : String(e),
      );
      if (Object.keys(latest).some((s) => s !== 'VNINDEX'))
        await persist(latest, true, symbols, latestErrors);
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };
  const demo = () => {
    if (busy) return;
    ++sourceGeneration.current;
    feedsTouched.current = true;
    setMode('demo');
    setErrors({});
    setFeeds(demoSession(symbols.slice(0, 30), settings.bars));
    setMessage('DEMO · Dữ liệu tổng hợp để thử giao diện và logic, không dùng giao dịch.');
  };
  const exportCsv = () => {
    const head = [
      'Symbol',
      'Mode',
      'Source',
      'Session',
      'Fetched_at',
      'Setup',
      'Action',
      'Strength_score',
      'SMC',
      'Price_VND',
      'Entry_low',
      'Entry_high',
      'SL',
      'TP1',
      'TP2',
      'Technical_low',
      'Technical_high',
      'Pricing_limit',
      'Board',
      'RR_technical_mid',
      'RR_TP1_worst',
      'RR_net_worst',
      'RR_now',
      'RR_net_now',
      'Max_buy_price',
      'Target_basis',
      'Decision_code',
      'Lead_playbook',
      'Decision_reason',
      'Focus_rank',
      'Focus_score',
      'Focus_new_buy',
      'Focus_if_held',
      'Required_net_RR',
      'Risk_multiplier',
      'Probe_kind',
      'TP1_zone_low',
      'TP1_zone_high',
      'TP2_zone_low',
      'TP2_zone_high',
      'Intermediate_levels',
      'SL_basis',
      'Min_profit_pct',
      'TP2_conditional',
      'Market_regime',
      'Analysis_diagnostics',
      'Base_state',
      'Base_days',
      'Base_start',
      'Base_end',
      'Base_floor',
      'Base_ceiling',
      'Base_fib618',
      'Base_flat_ratio',
      'Base_zone_ratio',
      'Base_extended',
      'Base_tier',
      'Base_basis',
      'Base_MA20_flat',
      'Base_fib_context',
      'Base_body_band_pct',
      'Base_close_band_pct',
      'Base_max_body_pct',
      'Base_max_range_pct',
      'Smart_filter',
      'Smart_reason',
      'Smart_frame',
      'Smart_freshness',
      'Smart_signal_date',
      'Smart_signal_close',
      'Smart_episode_date',
      'Smart_episode_close',
      'Smart_change_pct',
      'Smart_episode_change_pct',
      'Avg_value20_VND',
      'Avg_volume20',
      'App_version',
      'Strength_version',
      'Strength_session',
      'Strength_coverage',
      'Strength_breakdown',
      'Setup_checklist_score',
      'Strategy_leads',
      'Price_volume_context',
      'Method_fit',
      'Method_candidate',
      'Method_ties',
      'Market_context_v1',
      'Short_base_state',
      'Short_base_context',
      'Short_base_sessions',
      'Short_base_support',
      'Short_base_ceiling',
      'Short_base_relative_volume',
      'Short_base_evidence',
      'Decision_run_id',
      'Raw_decision_code',
      'Final_status',
      'Final_source',
      'Selected_candidate',
      'Final_shares',
      'Next_condition',
      'Allocation_status',
    ];
    const lines = rows.map((a) => {
      const zone = ticketEntry(a.ticket),
        active = zone ? a.ticket : null;
      return [
        a.row.symbol,
        mode,
        a.feed.source,
        a.feed.sessionDate,
        new Date(a.feed.fetchedAt).toISOString(),
        a.setup,
        a.action,
        a.strength?.score,
        a.row.smc?.fresh,
        a.row.price,
        zone?.low,
        zone?.high,
        active?.sl,
        active?.tp1,
        active?.tp2,
        a.ticket?.low,
        a.ticket?.high,
        a.ticket?.pricing?.binding,
        a.ticket?.pricing?.rules.board,
        a.ticket?.rr,
        active?.rrWorst,
        active?.netRR,
        a.ticket?.rrNow,
        a.ticket?.netRRNow,
        zone?.high,
        a.ticket?.targetSource,
        a.decision,
        a.primaryId,
        a.reason,
        focus.shortlist.find((r) => r.symbol === a.row.symbol)?.rank,
        focus.reads.find((r) => r.symbol === a.row.symbol)?.score,
        focus.reads.find((r) => r.symbol === a.row.symbol)?.buyText,
        focus.reads.find((r) => r.symbol === a.row.symbol)?.heldText,
        a.ticket?.requiredRR,
        a.ticket?.riskMultiplier,
        a.playbooks.find((p) => p.id === a.primaryId)?.probeKind,
        a.ticket?.tp1Zone?.low,
        a.ticket?.tp1Zone?.high,
        a.ticket?.tp2Zone?.low,
        a.ticket?.tp2Zone?.high,
        a.ticket?.obstacles?.map((z) => `${z.low}-${z.high}: ${z.labels.join(' + ')}`).join('; '),
        a.ticket?.stopSource,
        a.ticket?.minProfitPct,
        a.ticket?.tp2Conditional,
        a.row.regime,
        JSON.stringify(analysisDiagnostics(a, settings)),
        a.accumulation.state,
        a.accumulation.days,
        a.accumulation.startTime
          ? new Date(a.accumulation.startTime * 1000).toLocaleDateString('en-CA', {
              timeZone: 'Asia/Ho_Chi_Minh',
            })
          : '',
        a.accumulation.endTime
          ? new Date(a.accumulation.endTime * 1000).toLocaleDateString('en-CA', {
              timeZone: 'Asia/Ho_Chi_Minh',
            })
          : '',
        a.accumulation.floor,
        a.accumulation.ceiling,
        a.accumulation.fib618,
        a.accumulation.flatRatio,
        a.accumulation.zoneRatio,
        a.accumulation.extended,
        a.accumulation.tier,
        a.accumulation.basis,
        a.accumulation.ma20Flat,
        a.accumulation.fibContext,
        a.accumulation.bodyBandPct,
        a.accumulation.closeBandPct,
        a.accumulation.maxBodyPct,
        a.accumulation.maxRangePct,
        smartId,
        smartId ? smartRead(a, smartId, smartFrame).reason : '',
        smartId ? smartFrame : '',
        smartTiming,
        ...(smartId
          ? [
              a.smartSnapshot?.reads[smartFrame][smartId]?.timing?.signalDate,
              a.smartSnapshot?.reads[smartFrame][smartId]?.timing?.signalClose,
              a.smartSnapshot?.reads[smartFrame][smartId]?.timing?.episodeDate,
              a.smartSnapshot?.reads[smartFrame][smartId]?.timing?.episodeClose,
              a.smartSnapshot?.reads[smartFrame][smartId]?.timing?.changePct,
              a.smartSnapshot?.reads[smartFrame][smartId]?.timing?.episodeChangePct,
            ]
          : Array(6).fill('')),
        turnover20(a),
        a.feed.candles.slice(-20).reduce((s, b) => s + b.volume, 0) / Math.min(20, a.feed.candles.length),
        appVersion,
        a.strength?.version,
        a.strength?.asOf,
        a.strength?.coverage,
        JSON.stringify(a.strength),
        a.playbooks.find((p) => p.id === a.primaryId)?.score,
        a.strategyProfile ?? 'all',
        JSON.stringify(a.priceVolume),
        a.methodFit?.id,
        a.methodFit?.candidate,
        a.methodFit?.tied.join(' | '),
        JSON.stringify(a.marketContext),
        a.shortBase?.state,
        a.shortBase?.context,
        a.shortBase?.days,
        a.shortBase?.floor,
        a.shortBase?.ceiling,
        a.shortBase?.volumeRatio,
        JSON.stringify(a.shortBase),
        decisionBySymbol.get(a.row.symbol)?.runId,
        decisionBySymbol.get(a.row.symbol)?.rawStatus,
        decisionBySymbol.get(a.row.symbol)?.finalStatus,
        decisionBySymbol.get(a.row.symbol)?.source,
        decisionBySymbol.get(a.row.symbol)?.selectedId,
        decisionBySymbol.get(a.row.symbol)?.finalTicket?.shares,
        decisionBySymbol.get(a.row.symbol)?.nextCondition,
        decisionBySymbol.get(a.row.symbol)?.allocationStatus,
      ];
    });
    const csv = [head, ...lines]
      .map((row) => row.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const el = document.createElement('a');
    el.href = url;
    el.download = `tplus-${mode}-${new Date().toISOString().slice(0, 10)}.csv`;
    el.click();
    URL.revokeObjectURL(url);
  };
  const benchmark = feeds.VNINDEX,
    regime = signals?.regime ?? analyses[0]?.row.regime ?? 'UNKNOWN';
  const sessions = [...new Set(analyses.map((a) => a.feed.sessionDate))].sort();
  const overview = screen === 'overview';
  const availableCharts = useMemo(
    () => new Set(analyses.filter((a) => a.feed === feeds[a.row.symbol]).map((a) => a.row.symbol)),
    [analyses, feeds],
  );
  const goHome = () => {
    location.hash = 'overview';
    window.scrollTo(0, 0);
  };
  const openOverviewChart = (symbol: string, setup?: StructureConfluenceRow) => {
    if (location.hash !== '#overview') window.history.replaceState(window.history.state, '', '#overview');
    chartReturn.current = { hash: '#overview', y: window.scrollY };
    select(symbol);
    if (setup)
      setupInChart.current = {
        row: setup,
        fetchedAt: feeds[symbol]?.fetchedAt,
        settingsKey: settingsKey(settings),
      };
  };
  const snapshotControls = (
    <div className="snapshot-bar">
      <div role="status">
        <b>Snapshot local</b> · {busy ? 'Đang quét dữ liệu từ API…' : snapshotStatus}
        {snapshotMeta && (
          <small>
            {new Date(snapshotMeta.savedAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} ·{' '}
            {snapshotMeta.scope.length} mã trong danh sách lúc lưu · giá vẫn giữ ngày phiên gốc
          </small>
        )}
      </div>
      <div>
        <button
          className="button subtle"
          disabled={busy || mode === 'demo' || !Object.keys(feeds).length}
          onClick={() => void persist()}
        >
          Lưu ngay
        </button>
        <button className="button subtle" disabled={busy} onClick={() => void restoreSnapshot()}>
          Khôi phục
        </button>
        <button
          className="button subtle"
          disabled={busy || mode === 'demo' || !Object.keys(feeds).length}
          onClick={downloadSnapshot}
        >
          Tải bản sao JSON
        </button>
        <label className="button subtle">
          Nạp bản sao
          <input
            aria-label="Nạp snapshot JSON"
            type="file"
            accept="application/json,.json"
            hidden
            disabled={busy}
            onChange={(e) => {
              void importSnapshot(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      <small>
        Lưu theo địa chỉ đang mở. Đổi cổng localhost / trình duyệt: dùng bản sao JSON. Không tự xóa dữ liệu cũ
        chỉ vì hết TTL90 giây của nguồn giá.
      </small>
    </div>
  );
  const analysisStatus = (
    <section className="panel analysis-status" aria-live="polite">
      <span>
        Giá đã tải: {analysis.available}/{symbols.length} · Lỗi tải giá: {Object.keys(errors).length} · Lịch
        sử ngắn hơn yêu cầu:{' '}
        {symbols.filter((s) => feeds[s] && feeds[s].candles.length < settings.bars).length} · Phân tích xong:{' '}
        {analyses.length} · Lỗi phân tích: {Object.keys(analysisErrors).length} · Chờ: {analysis.pending}
        {analysis.working ? ' · Đang xử lý từng nhóm nhỏ…' : ''}
      </span>
      {!busy && mayRetry && (
        <button className="button ghost" onClick={() => run(true)}>
          Tải lại phần còn thiếu ({missingCount})
        </button>
      )}
      {analysis.failure && (
        <>
          <p className="negative">{analysis.failure}</p>
          <button className="button ghost" onClick={analysis.retry}>
            Thử lại phân tích · giữ giá đã tải
          </button>
        </>
      )}
    </section>
  );
  return (
    <div className="app" data-screen={screen}>
      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="QuantLens · Tổng quan" onClick={goHome}>
          <span className="brand-mark">
            <Activity size={23} />
          </span>
          <span>
            Quant<b style={{ color: '#55e2c3' }}>Lens</b>
            <small>VIETNAM TRADING DESK</small>
          </span>
        </a>
        <div className="nav-label">PHIÊN & T+</div>
        <button
          className={overview ? 'nav active' : 'nav'}
          onClick={goHome}
          aria-current={overview ? 'page' : undefined}
        >
          <PanelsTopLeft size={18} /> Tổng quan
        </button>
        <button
          className={screen === 'recommend' ? 'nav active nav-highlight' : 'nav nav-highlight'}
          onClick={() => {
            setScreen('recommend');
            setSelected(null);
            location.hash = 'recommend';
            window.scrollTo(0, 0);
          }}
        >
          <Sparkles size={18} /> Khuyến nghị tổng hợp
        </button>
        <button
          className={screen === 'scanner' && !selected ? 'nav active' : 'nav'}
          onClick={() => select(null)}
        >
          <LayoutDashboard size={18} /> T+ Scanner <span className="nav-count">{symbols.length}</span>
        </button>
        <button
          className={screen === 'structure' ? 'nav active' : 'nav'}
          onClick={() => {
            setScreen('structure');
            setSelected(null);
            location.hash = 'structure';
            window.scrollTo(0, 0);
          }}
        >
          <Boxes size={18} /> Hộp · Kênh · Mẫu hình
        </button>
        <div className="nav-label desk-group">Danh mục</div>
        <button
          className={screen === 'desk' ? 'nav active' : 'nav'}
          onClick={() => {
            setScreen('desk');
            setSelected(null);
            location.hash = 'desk';
          }}
        >
          <ShieldCheck size={18} /> Bàn giao dịch
        </button>
        <div className="nav-label desk-group">Thị trường</div>
        <button
          className={screen === 'institutional' ? 'nav active' : 'nav'}
          onClick={() => {
            setScreen('institutional');
            setSelected(null);
            location.hash = 'institutional';
          }}
        >
          <Activity size={18} /> Ngoại & tự doanh
        </button>
        <button
          className={screen === 'flow' ? 'nav active' : 'nav'}
          onClick={() => {
            setScreen('flow');
            setSelected(null);
            location.hash = 'money-flow';
            window.scrollTo(0, 0);
          }}
        >
          <Activity size={18} /> Money Flow
        </button>
        <button
          className={screen === 'map' ? 'nav active' : 'nav'}
          onClick={() => {
            if (mapStudyOpen) {
              backToMap();
              return;
            }
            setScreen('map');
            setSelected(null);
            location.hash = 'market-map';
            window.scrollTo(0, 0);
          }}
        >
          <BarChart3 size={18} /> T+ Market Map
        </button>
        <div className="nav-label desk-group">Nghiên cứu & tích sản</div>
        <button className={screen === 'backtest' ? 'nav active' : 'nav'} onClick={() => openBacktest()}>
          <FlaskConical size={18} /> Backtest Lab
        </button>
        <button
          className={screen === 'hold' ? 'nav active' : 'nav'}
          onClick={() => {
            setScreen('hold');
            setSelected(null);
            location.hash = 'hold';
            window.scrollTo(0, 0);
          }}
        >
          <Database size={18} /> Fundamental & Hold
        </button>
        <button className="nav" onClick={() => setOpenSettings(true)}>
          <Settings2 size={18} /> Cài đặt & danh sách
        </button>
        <div className="sidebar-note">
          <div className="mini-label">
            <ShieldCheck size={16} /> STRUCTURE FIRST
          </div>
          <p>
            Tìm vùng giá.
            <br />
            Chờ xác nhận.
            <br />
            Lập kế hoạch trước khi vào.
          </p>
          <div className="side-rule" />
          <span>TA + Fundamental research</span>
          <small>
            S1–S6 · Tape · SMC
            <br />
            Không có chiến thuật S7
          </small>
        </div>
        <div className="sidebar-bottom">
          <span className="status-dot" /> Local / Vercel ready<small>QuantLens · v{appVersion}</small>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <ChevronRight size={13} />{' '}
            <strong>
              {overview
                ? 'Tổng quan'
                : screen === 'recommend'
                  ? 'Khuyến nghị tổng hợp'
                  : screen === 'structure'
                    ? 'Hộp · Kênh · Mẫu hình'
                    : screen === 'desk'
                      ? 'Bàn giao dịch'
                      : screen === 'institutional'
                        ? 'Ngoại & tự doanh'
                        : screen === 'flow'
                          ? 'Money Flow Intelligence'
                          : screen === 'map'
                            ? 'T+ Market Map'
                            : screen === 'hold'
                              ? 'Fundamental & Hold'
                              : screen === 'backtest'
                                ? 'Backtest Lab'
                                : active
                                  ? active.row.symbol
                                  : 'T+ Scanner'}
            </strong>
          </div>
          <div className="top-actions">
            <span className="market-session">HOSE · UPCOM</span>
            <button className="icon-button" aria-label="Mở cài đặt" onClick={() => setOpenSettings(true)}>
              <Settings2 size={18} />
            </button>
          </div>
        </header>
        <div className="content">
          {!mapStudyOpen && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">
                    {overview ? 'MARKET DASHBOARD' : active ? 'STOCK INTELLIGENCE' : 'YOUR DAILY EDGE'}
                  </div>
                  <h1>
                    {overview ? (
                      'Tổng quan thị trường'
                    ) : active ? (
                      <>
                        <button
                          className="back"
                          onClick={returnFromChart}
                          aria-label={
                            chartReturn.current?.hash === '#overview'
                              ? 'Về Tổng quan'
                              : chartReturn.current?.hash === '#money-flow'
                                ? 'Về Money Flow'
                                : chartReturn.current
                                  ? 'Về Khuyến nghị tổng hợp'
                                  : 'Về bảng scan'
                          }
                        >
                          <ArrowLeft size={22} />
                        </button>
                        {active.row.symbol}{' '}
                        <span className={active.row.changePct >= 0 ? 'positive' : 'negative'}>
                          {price(active.row.price)}{' '}
                          <small>
                            {active.row.changePct >= 0 ? '+' : ''}
                            {fmt(active.row.changePct * 100, 2)}%
                          </small>
                        </span>
                      </>
                    ) : screen === 'desk' ? (
                      'Bàn giao dịch'
                    ) : screen === 'institutional' ? (
                      'Ngoại & tự doanh'
                    ) : screen === 'flow' ? (
                      'Money Flow Intelligence'
                    ) : screen === 'map' ? (
                      'T+ Market Map'
                    ) : screen === 'hold' ? (
                      'Fundamental & Hold'
                    ) : screen === 'backtest' ? (
                      'Backtest Lab'
                    ) : screen === 'recommend' ? (
                      'Khuyến nghị tổng hợp'
                    ) : screen === 'structure' ? (
                      'Hộp giá · Kênh xu hướng · Mẫu hình'
                    ) : (
                      'T+ Scanner'
                    )}
                    {!active && !overview && (
                      <span className="beta">
                        {screen === 'hold'
                          ? 'RESEARCH'
                          : screen === 'backtest'
                            ? 'RESEARCH'
                            : screen === 'recommend'
                              ? 'DECISION'
                              : screen === 'structure'
                                ? 'STRUCTURE'
                                : 'PRICE ACTION'}
                      </span>
                    )}
                  </h1>
                  {!overview && (
                    <p>
                      {screen === 'recommend'
                        ? 'Tổng hợp dòng tiền ngành, mã T+, hold dài hạn, vùng mua gom và chiến thuật phù hợp — chấm điểm minh bạch 0–100.'
                        : screen === 'structure'
                          ? 'Lọc theo hộp giá, kênh xu hướng và mẫu hình. Biểu đồ nến chuyên biệt với vùng, kênh, mẫu hình và pivot.'
                          : screen === 'flow'
                            ? 'Quan sát hành vi, kiểm tra bằng chứng và chờ xác nhận.'
                            : screen === 'map'
                              ? 'Sức mạnh ngành, dòng tiền kỹ thuật và tương quan trong danh sách đang quét.'
                              : screen === 'hold'
                                ? 'Định giá có nguồn. Xếp hạng có lý do. Nắm giữ có luận điểm.'
                                : screen === 'backtest'
                                  ? 'Kiểm chứng quy tắc giao dịch trên từng mã và từng khung.'
                                  : active
                                    ? 'Cấu trúc lớn dẫn đường. Vùng vào lệnh và rủi ro hiển thị trước.'
                                    : 'Từ cấu trúc thị trường đến kế hoạch giao dịch rõ ràng.'}
                    </p>
                  )}
                </div>
                <div className="heading-actions">
                  {(overview ||
                    screen === 'scanner' ||
                    screen === 'map' ||
                    screen === 'recommend' ||
                    screen === 'structure' ||
                    screen === 'flow') && (
                    <>
                      {!active && (
                        <button className="button ghost" onClick={demo} disabled={busy}>
                          <FlaskConical size={16} /> Thử Demo
                        </button>
                      )}
                      {busy ? (
                        <button className="button stop" onClick={() => abort.current?.abort()}>
                          <Square size={14} /> Dừng quét
                        </button>
                      ) : (
                        <button className="button primary" onClick={() => run()}>
                          <Play size={15} fill="currentColor" /> Quét {symbols.length} mã
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              {!overview && screen !== 'recommend' && snapshotControls}
              {mode === 'demo' && (
                <div className="notice demo">
                  <FlaskConical size={17} />
                  <strong>DEMO</strong> Dữ liệu tổng hợp · Chỉ thử giao diện, không phải giá thị trường.
                </div>
              )}
              {busy && (
                <div className="progress-wrap">
                  <div>
                    <span>
                      Đang tải OHLCV · {progress[0]}/{progress[1]}
                    </span>
                    <span>Phân tích tại trình duyệt</span>
                  </div>
                  <progress value={progress[0]} max={progress[1] || 1} />
                </div>
              )}
              {message &&
                !(
                  (overview || screen === 'recommend') &&
                  mode === 'demo' &&
                  message.startsWith('DEMO ·')
                ) && (
                  <div className="notice">
                    <Activity size={16} />
                    {message}
                    <button
                      className="icon-button"
                      aria-label="Đóng thông báo"
                      onClick={() => setMessage('')}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              {mode === 'live' &&
                analyses.some((a) => a.priceBasis?.needsRefresh || a.priceBasis?.benchmarkNeedsRefresh) && (
                  <div role="status" className="notice">
                    Giá trước 15 giờ chưa xác nhận đóng phiên. Quét lại để cập nhật cổ phiếu và VNINDEX.
                  </div>
                )}
              {overview || screen === 'recommend' ? (
                <details
                  className={overview ? 'ov-storage' : 'ql-storage'}
                  open={analysis.failure ? true : undefined}
                >
                  <summary>
                    <Database size={14} /> Dữ liệu &amp; bản lưu · Đã phân tích {analyses.length}/
                    {scanScope.length} mã{analysis.failure ? ' · Lỗi phân tích' : ''}
                    {mayRetry ? ' · Có thể tải lại mã thiếu' : ''}
                  </summary>
                  {snapshotControls}
                  {analysisStatus}
                </details>
              ) : (
                analysisStatus
              )}
              {Object.keys({ ...errors, ...analysisErrors }).length > 0 && (
                <details className="error-list" open>
                  <summary>
                    {Object.keys({ ...errors, ...analysisErrors }).length} nguồn/mã lỗi · Không có kết quả
                    thay thế
                  </summary>
                  {Object.entries({ ...errors, ...analysisErrors }).map(([s, e]) => (
                    <p key={s}>
                      <b>{s}</b> {e}
                    </p>
                  ))}
                </details>
              )}
            </>
          )}
          <WorkspaceSlot name="overview" active={overview}>
            <Overview
              onFamilyBacktest={(id, symbol) => exactBacktest(id, 'D', [symbol])}
              focus={focus}
              finals={decisionRun ? scannerRows : undefined}
              settings={settings}
              report={research.report}
              apiKey={key}
              active={overview}
              analyses={analyses}
              execution={signals?.tplusExecution}
              daily={{
                run: decisionRun,
                book: decisionBook,
                research,
                participants,
                scan: {
                  extend: (codes) => setExtraScope({ list: settings.watchlist, codes }),
                  busy,
                  progress,
                  mayRetry,
                  message,
                  retryAt,
                  retryPrices: (codes) => void run(true, codes),
                  issues: { ...errors, ...analysisErrors },
                  paused: analysis.paused,
                  onResume: analysis.resume,
                  onPause: analysis.pause,
                  run,
                  stop: () => abort.current?.abort(),
                },
              }}
              relative={scanStrength}
              feeds={feeds}
              scope={scanScope}
              membership={sectorContext.membership}
              demo={mode === 'demo'}
              scanHistory={ledger.runs}
              ready={availableCharts}
              working={scanWorking}
              onOpen={openOverviewChart}
              onSettings={() => setOpenSettings(true)}
            />
          </WorkspaceSlot>
          <WorkspaceSlot name="institutional" active={screen === 'institutional'}>
            <Institutional
              mode={mode}
              participants={participants}
              scope={symbols}
              feeds={mode === 'live' ? feeds : {}}
              analyses={mode === 'live' ? analyses : []}
              industries={sectorContext.membership}
              onOpen={select}
            />
          </WorkspaceSlot>
          <WorkspaceSlot name="desk" active={screen === 'desk'}>
            <Desk
              decisionRun={decisionRun}
              decisionBook={decisionBook}
              working={ledgerBusy}
              analyses={ledgerRows}
              feeds={feeds}
              settings={settings}
              mode={mode}
              runs={ledger.runs}
              ledgerStatus={ledger.status}
              onRestore={ledger.restore}
              apiKey={key}
              onOpen={select}
            />
          </WorkspaceSlot>
          {/* Keep the background attention ledger running for completed live scans. */}
          <WorkspaceSlot
            name="recommend"
            active={screen === 'recommend'}
            background={mode === 'live' && !scanWorking && analyses.length > 0}
          >
            <Recommend
              history={decisionBook.saved}
              research={research}
              participants={participants}
              sectorContext={sectorContext}
              scanning={scanWorking}
              apiKey={key}
              analyses={analyses}
              feeds={feeds}
              settings={settings}
              mode={mode}
              onOpen={openRecommended}
              onBacktest={(symbol) => {
                setBtLaunch(null);
                openBacktest(symbol);
              }}
              onRelativeScanner={openRelativeScanner}
              scanStrength={scanStrength}
              peerGroups={scanPeerGroups}
              auditInput={auditInput}
              auditAvailable={auditAvailable}
              active={screen === 'recommend'}
            />
          </WorkspaceSlot>
          <WorkspaceSlot name="structure" active={screen === 'structure'}>
            <StructureModule feeds={feeds} settings={settings} onOpen={select} />
          </WorkspaceSlot>
          <WorkspaceSlot name="flow" active={screen === 'flow'}>
            <MoneyFlow
              sectorContext={sectorContext}
              paused={analysis.paused}
              onPause={analysis.pause}
              onResume={analysis.resume}
              analyses={analyses}
              feeds={feeds}
              scope={scanScope}
              settings={settings}
              onOpen={openFlowStock}
              working={scanWorking}
              pending={analysis.pending}
              demo={mode === 'demo'}
              scanStrength={scanStrength}
              peerGroups={scanPeerGroups}
              participants={participants}
            />
          </WorkspaceSlot>
          <WorkspaceSlot name="map" active={screen === 'map' && !mapStudyOpen}>
            <button
              className="button ghost"
              onClick={() => {
                setScreen('institutional');
                setSelected(null);
                location.hash = 'institutional';
              }}
            >
              Ma trận ngoại × tự doanh
            </button>
            <MarketMap
              sectorContext={sectorContext}
              participantRows={participants.rows}
              active={screen === 'map' && !mapStudyOpen}
              feeds={feeds}
              symbols={symbols}
              mode={mode}
              scanWorking={busy}
              onPendingChange={setMapPending}
              onOpenStock={(symbol: string, origin?: MapOrigin) => {
                if (origin) openMapStock(symbol, origin);
                else if (analyses.some((a) => a.row.symbol === symbol)) select(symbol);
                else
                  setMessage(
                    symbol +
                      ': chưa có phân tích T+ hợp lệ để mở chart. Kiểm tra lỗi mã hoặc chờ lượt phân tích hoàn tất.',
                  );
              }}
            />
          </WorkspaceSlot>
          {mapStudyOpen && (
            <ScreenBoundary>
              <MapResearch
                key={mapStudyOpen.symbol}
                {...mapStudyOpen}
                pending={mapPending}
                onBack={backToMap}
              />
            </ScreenBoundary>
          )}
          <WorkspaceSlot name="hold" active={screen === 'hold'}>
            <HoldWorkspace
              sectorContext={mode === 'live' ? sectorContext : undefined}
              settings={settings}
              feeds={mode === 'live' ? feeds : {}}
              apiKey={key}
            />
          </WorkspaceSlot>
          <WorkspaceSlot name="backtest" active={screen === 'backtest'}>
            <BacktestWorkspace
              analyses={analyses}
              feeds={feeds}
              settings={settings}
              mode={mode}
              membership={sectorContext.membership}
              scanning={scanWorking}
              apiKey={key}
              initialSymbol={btSymbol}
              launch={strategyLaunch}
              family={btLaunch}
              onOpen={select}
            />
          </WorkspaceSlot>
          <WorkspaceSlot name="scanner" active={screen === 'scanner' && !selected}>
            <ScanWorkspace
              membership={sectorContext.membership}
              analyses={scannerRows}
              feeds={feeds}
              settings={settings}
              scope={symbols}
              runs={ledger.runs}
              ledgerStatus={ledger.status}
              mode={mode}
              working={busy || analysis.working || analysis.pending > 0}
              onOpen={select}
              onBacktest={(id, frame, symbol) => exactBacktest(id, frame, [symbol])}
            >
              <div className="stats-grid">
                <Stat
                  label="THỊ TRƯỜNG"
                  value={
                    <span
                      className={
                        tone(regime) === 'up' ? 'positive' : tone(regime) === 'down' ? 'negative' : ''
                      }
                    >
                      {regime.replaceAll('_', ' ')}
                    </span>
                  }
                  sub={
                    benchmark
                      ? `VNINDEX ${fmt(benchmark.candles.at(-1)!.close, 2)} · ${benchmark.sessionDate}`
                      : 'Chờ dữ liệu VNINDEX'
                  }
                />
                <button
                  className={'filter-stat ' + (filter === 'all' ? 'selected' : '')}
                  onClick={() => setFilter('all')}
                >
                  <Stat
                    label="ĐÃ PHÂN TÍCH"
                    value={
                      <>
                        {analyses.length}
                        <em> / {symbols.length}</em>
                      </>
                    }
                    sub={`${analyses.filter((a) => a.row.status === 'OK').length} qua bộ lọc · bấm xem tất cả`}
                  />
                </button>
                {VIEWS.filter(
                  (v) =>
                    ['buy', 'probe', 'smc', 'price', 'accumulation'].includes(v.id) ||
                    (expandedCards &&
                      ['breakout', 'confirm', 'setup', 'smcdiv', 'rr', 'extended', 'blocked'].includes(v.id)),
                ).map((v) => (
                  <button
                    key={v.id}
                    className={
                      'filter-stat ' +
                      ((v.id === 'accumulation' ? isBaseView(filter) : filter === v.id) ? 'selected ' : '') +
                      (scannerRows.filter((a) => matchesView(a, v.id)).length === 0 ? 'zero' : '')
                    }
                    onClick={() => (v.id === 'accumulation' ? activateAccumulation() : setFilter(v.id))}
                    data-tone={viewTone(v.id)}
                    title={v.description}
                    aria-pressed={v.id === 'accumulation' ? isBaseView(filter) : filter === v.id}
                  >
                    <Stat
                      label={v.label.toUpperCase()}
                      value={
                        <span
                          className={
                            v.id === 'buy' || v.id === 'probe' || v.id === 'smc' || v.id === 'accumulation'
                              ? 'positive'
                              : v.id === 'blocked'
                                ? 'negative'
                                : ''
                          }
                        >
                          {scannerRows
                            .filter((a) => matchesView(a, v.id))
                            .length.toString()
                            .padStart(2, '0')}
                        </span>
                      }
                      sub={v.description}
                    />
                  </button>
                ))}
              </div>
              <div className="card-controls">
                <button className="button subtle" onClick={() => setExpandedCards(!expandedCards)}>
                  {expandedCards ? 'Thu gọn trạng thái' : 'Xem thêm trạng thái / bộ lọc'}
                </button>
                <span>Ưu tiên kế hoạch mua; bộ lọc kỹ thuật chi tiết ở phần nâng cao.</span>
              </div>
              {!scanWorking && auditAvailable && (
                <BuyAudit
                  input={{ ...auditInput, recommendation: signals?.tplusExecution ?? new Map() }}
                  onOpen={select}
                  expanded={filter === 'buy' ? true : undefined}
                />
              )}
              {filter === 'focus' && (
                <FocusPanel
                  execution={signals?.tplusExecution}
                  strategyLeads={settings.strategyLeads}
                  report={focus}
                  view={focusView}
                  onView={setFocusView}
                  onOpen={select}
                  demo={mode === 'demo'}
                />
              )}
              <section className="panel scanner">
                <div className="panel-title">
                  <div>
                    <span className="eyebrow">OPPORTUNITY WATCHLIST</span>
                    <h2>Đọc thị trường. Chọn điểm vào.</h2>
                  </div>
                  <button className="button subtle" disabled={!rows.length} onClick={exportCsv}>
                    <ArrowDownToLine size={15} /> Xuất CSV
                  </button>
                </div>
                <div className="filter-row">
                  <div className="tabs">
                    <button
                      className={filter === 'focus' ? 'active focus-filter' : 'focus-filter'}
                      onClick={activateFocus}
                      aria-pressed={filter === 'focus'}
                      title="Kết hợp MA, BB, DG/SMC, phân kỳ, dòng tiền và thực thi; xóa bộ lọc cũ, tập trung tối đa10 mã"
                    >
                      Ưu tiên theo dõi<span>{focus.shortlist.length}</span>
                    </button>
                    {VIEWS.filter((v) =>
                      [
                        'all',
                        'buy',
                        'probe',
                        'price',
                        'breakout',
                        'confirm',
                        'setup',
                        'accumulation',
                      ].includes(v.id),
                    ).map((v) => (
                      <button
                        className={
                          (v.id === 'accumulation' ? isBaseView(filter) : filter === v.id) ? 'active' : ''
                        }
                        key={v.id}
                        onClick={() => (v.id === 'accumulation' ? activateAccumulation() : setFilter(v.id))}
                        data-tone={viewTone(v.id)}
                        title={v.description}
                        aria-pressed={v.id === 'accumulation' ? isBaseView(filter) : filter === v.id}
                      >
                        {v.label}
                        <span>{scannerRows.filter((a) => matchesView(a, v.id)).length}</span>
                      </button>
                    ))}
                  </div>
                  <div className="search">
                    <Search size={15} />
                    <input
                      placeholder="Tìm mã…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label="Tìm mã"
                    />
                  </div>
                </div>
                {isBaseView(filter) && (
                  <div className="filter-row base-phase-filters" role="group" aria-label="Giai đoạn nền giá">
                    {BASE_VIEWS.map((v) => (
                      <button
                        type="button"
                        key={v.id}
                        className={filter === v.id ? 'active' : ''}
                        onClick={() => setFilter(v.id)}
                        aria-pressed={filter === v.id}
                        title={v.description}
                      >
                        {v.label}
                        <span>{scannerRows.filter((a) => matchesView(a, v.id)).length}</span>
                      </button>
                    ))}
                  </div>
                )}
                <FunnelPanel analyses={scopedRows} />
                <SmartFilters
                  view={filter}
                  divergenceScope={scopedRows}
                  onViewChange={(id) => {
                    setSmartId('');
                    if (id === 'divEarlyD' || parseConfirmedDivergenceView(id) || isWyckoffView(id))
                      setSort('default');
                    setFilter(id);
                  }}
                  strategyLeads={settings.strategyLeads}
                  smcSwingPct={settings.smcSwingPct}
                  timing={smartTiming}
                  onTiming={setSmartTiming}
                  onFamilyBacktest={(symbol, family, frame) => {
                    setStrategyLaunch(null);
                    setBtLaunch({ family, frame, at: Date.now() });
                    setBtSymbol(symbol);
                    goLab('?tab=single&source=family');
                  }}
                  onBacktest={(id, frame, symbol) =>
                    exactBacktest(id, frame, symbol ? [symbol] : rows.map((a) => a.row.symbol))
                  }
                  rows={analyses}
                  value={smartId}
                  frame={smartFrame}
                  onFrame={setSmartFrame}
                  onOpen={select}
                  onChange={(id) => {
                    setSmartId(id);
                    if (!id) return;
                    setScenario('all');
                    setStrengthBand('all');
                    if (id === 'QUIET_RANGE' || id === 'QUIET_FIB') setSort('quiet');
                    setFilter('all');
                    setQuery('');
                    setSetupFilter('all');
                    setResearchFilter(emptyResearchFilter);
                  }}
                />
                {filter.startsWith('turn') && (
                  <p className="notice">
                    Đang lọc swing lớn ZigZag {smcSwingPercent(settings)}% đã xác nhận.{' '}
                    <button
                      className="button ghost"
                      onClick={() => {
                        location.hash = 'scanner-turns';
                      }}
                    >
                      Xem ngày xác nhận & pivot ngắn
                    </button>
                  </p>
                )}
                <ResearchFilters value={researchFilter} onChange={setResearchFilter} />
                {!divergenceFilter && !wyckoffFilter && (
                  <div className="view-explanation">
                    {filter === 'focus'
                      ? 'Bộ ưu tiên riêng: chọn ít mã, giải thích mua mới / nếu đang giữ; không thay ticket của engine.'
                      : [...BASE_VIEWS, ...VIEWS].find((v) => v.id === filter)?.description}{' '}
                    <span>
                      {isBaseView(filter)
                        ? 'Đọc đến nến D đã chốt. Đối chiếu ticket T+ ở giá hiện tại.'
                        : 'SMC/Discount có thể giao nhau với các trạng thái T+.'}
                    </span>
                  </div>
                )}
                <div className="secondary-filters">
                  <ListFilter size={14} />
                  <select
                    aria-label="Lọc trade setup"
                    value={setupFilter}
                    onChange={(e) => setSetupFilter(e.target.value)}
                  >
                    <option value="all">Tất cả Trade Setup</option>
                    {Object.entries(SETUPS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select aria-label="Sắp xếp" value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="default">Ưu tiên mặc định của bộ lọc</option>
                    <option value="score">Sức mạnh cao trước</option>
                    <option value="scan5">Mạnh hơn mẫu quét · 5 phiên</option>
                    <option value="scan10">Mạnh hơn mẫu quét · 10 phiên</option>
                    <option value="scan20">Mạnh hơn mẫu quét · 20 phiên</option>
                    <option value="quiet">Chuỗi RVOL thấp dài nhất</option>
                    <option value="value20">GTGD trung bình20 phiên cao trước</option>
                    <option value="rr">R:R ròng cao trước</option>
                    <option value="symbol">Tên mã A–Z</option>
                  </select>
                  <select
                    aria-label="Lọc bối cảnh thị trường và mã"
                    value={scenario}
                    onChange={(e) => setScenario(e.target.value)}
                  >
                    <option value="all">Mọi bối cảnh thị trường / mã</option>
                    {Object.entries(SCENARIOS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Lọc sức mạnh kỹ thuật"
                    value={strengthBand}
                    onChange={(e) => setStrengthBand(e.target.value as StrengthBand)}
                  >
                    <option value="all">Mọi mức sức mạnh</option>
                    <option value="strong">Mạnh: ≥70 điểm</option>
                    <option value="veryStrong">Rất mạnh: ≥85 điểm</option>
                    <option value="weak">Yếu: &lt;40 điểm</option>
                  </select>
                  <span className="muted">
                    {rows.length} kết quả · Mẫu 5/10: {scanStrength.count}/{scanStrength.requested} mã · 20:{' '}
                    {scanStrength.horizonCoverage[20].count}/{scanStrength.requested} mã · Giá: nghìn VNĐ
                  </span>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        {[
                          'Mã / Status',
                          '20D',
                          'Giá',
                          'So mẫu quét 5/10/20',
                          'Sức mạnh /100',
                          'Phương pháp theo cấu trúc',
                          'Trade Setup / Call',
                          'SMC',
                          'Trend',
                          'Dòng tiền',
                          'Ichimoku',
                          'VSA',
                          `Phân kỳ ${divergenceFilter?.frame ?? 'D'}`,
                          'Entry / Mua tối đa',
                          'SL',
                          'TP1 / TP2',
                          'R:R ròng TP1',
                        ].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((a) => (
                        <tr key={a.row.symbol} onClick={() => select(a.row.symbol)}>
                          <td>
                            <button
                              className="ticker"
                              onClick={(e) => {
                                e.stopPropagation();
                                select(a.row.symbol);
                              }}
                            >
                              {a.row.symbol}
                              <ArrowRight size={12} />
                            </button>
                            <small className={a.row.status === 'OK' ? 'positive' : 'negative'}>
                              {a.row.status} · {a.feed.sessionDate.slice(5)}
                            </small>
                            <SymbolSectorWave
                              context={sectorContext}
                              symbol={a.row.symbol}
                              asOf={a.feed.sessionDate}
                            />
                          </td>
                          <td>
                            <Spark values={a.row.spark} />
                          </td>
                          <td>
                            <b className="mono">{price(a.row.price)}</b>
                            <small>
                              GTGD20 {a.liquidity?.valueBasis === 'MATCHED' ? 'khớp lệnh' : 'ước lượng'}{' '}
                              {a.liquidity?.avgValue20 == null ? '—' : fmt(turnover20(a) / 1e9, 1) + ' tỷ'}
                            </small>
                            <small className={a.row.changePct >= 0 ? 'positive' : 'negative'}>
                              {a.row.changePct >= 0 ? '+' : ''}
                              {fmt(a.row.changePct * 100, 2)}%
                            </small>
                          </td>
                          <td>
                            <ScanRelativeCell row={scanStrength.rows[a.row.symbol]} />
                          </td>
                          <td>
                            <StrengthCell a={a} />
                          </td>
                          <td className="setup-cell">
                            {a.marketContext && <small>{SCENARIOS[a.marketContext.scenario]}</small>}
                            {history.get(a.row.symbol)?.alert && (
                              <small className="positive">
                                Đúng rule có bằng chứng lịch sử · {history.get(a.row.symbol)?.row?.id}{' '}
                                {history.get(a.row.symbol)?.row?.frame}
                              </small>
                            )}
                            <b>{a.methodFit?.name ?? 'Chưa đủ bằng chứng'}</b>
                            {a.methodFit && (
                              <small>
                                {a.methodFit.candidate ? 'Đã có setup' : 'Chờ hình thành setup'}
                                {a.methodFit.tied.length ? ' · có đồng hạng' : ''}
                              </small>
                            )}
                          </td>
                          <td className="setup-cell" title={a.reason}>
                            <b>{SETUPS[a.setup]}</b>
                            <small
                              className={
                                tone(a.action) === 'up'
                                  ? 'positive'
                                  : tone(a.action) === 'down'
                                    ? 'negative'
                                    : 'amber-text'
                              }
                            >
                              {a.action}
                            </small>
                            <small>{a.reason}</small>
                            <small>
                              {a.playbooks.find((p) => p.id === a.primaryId)?.name ??
                                'Chưa có chiến thuật dẫn dắt'}
                            </small>
                            {isBaseView(filter) && (
                              <>
                                {filter !== 'baseFib' && a.shortBase && a.shortBase.days > 0 && (
                                  <small
                                    className={a.shortBase.state === 'PREPARE' ? 'positive' : 'amber-text'}
                                  >
                                    {a.shortBase.form === 'BELOW_MA9' ? 'Co cung dưới MA9 · ' : ''}
                                    {SHORT_BASE_NAMES[a.shortBase.state]} · {a.shortBase.days} phiên · đỉnh{' '}
                                    {price(a.shortBase.ceiling)}
                                    {a.shortBase.extended ? ' · đã giãn giá' : ''}
                                  </small>
                                )}
                                {a.accumulation.days > 0 && (
                                  <small
                                    className={
                                      a.accumulation.extended || a.accumulation.state === 'BROKEN'
                                        ? 'amber-text'
                                        : 'positive'
                                    }
                                  >
                                    Fib · {ACCUMULATION_NAMES[a.accumulation.state]} · {a.accumulation.days}{' '}
                                    phiên
                                  </small>
                                )}
                              </>
                            )}
                          </td>
                          <td>
                            <Badge tone={tone(a.row.smc?.fresh ?? '')}>
                              {a.row.smc?.fresh === 'BUY' ? 'Cấu trúc tăng' : (a.row.smc?.fresh ?? '—')}
                            </Badge>
                            <small>{a.row.smc?.pd ?? '—'}</small>
                          </td>
                          <td>
                            <span>{a.trend.replaceAll('_', ' ')}</span>
                          </td>
                          <td>
                            <span
                              className={
                                tone(a.flow) === 'up' ? 'positive' : tone(a.flow) === 'down' ? 'negative' : ''
                              }
                            >
                              {a.flow}
                            </span>
                            <small>
                              CMF {fmt(a.cmf, 2)} · {fmt(a.rvol)}x
                            </small>
                          </td>
                          <td>
                            <span>
                              {a.row.strategies.find((s) => s.shortId === 'S2')?.extras.d1
                                ? 'D1 trên mây'
                                : 'D1 chưa trên mây'}
                            </span>
                            <small>
                              W1 {a.row.strategies.find((s) => s.shortId === 'S2')?.extras.w1 ? '↑' : '—'} ·
                              M1 {a.monthlyBars < settingsCloudRequired(a) ? 'N/A' : 'đủ dữ liệu'}
                            </small>
                          </td>
                          <td>
                            {a.limit ? (a.limit === 'CEILING' ? 'Trần ước tính' : 'Sàn ước tính') : a.vsa}
                          </td>
                          {wyckoffFilter && (
                            <td title={a.wyckoffPhase?.summary}>
                              <b>
                                {a.wyckoffPhase?.phase
                                  ? `Pha ${a.wyckoffPhase.phase} · ${wyckoffBiasLabel(a.wyckoffPhase.bias)}`
                                  : '—'}
                              </b>
                              <small>
                                {a.wyckoffPhase?.range &&
                                  `Biên ${price(a.wyckoffPhase.range.low)}–${price(a.wyckoffPhase.range.high)}`}
                              </small>
                            </td>
                          )}
                          <td className="div-cell">
                            {divergenceFilter ? (
                              <ConfirmedDivergenceCell a={a} filter={divergenceFilter} />
                            ) : (
                              <DivergenceCell a={a} status={filter === 'divEarlyD' ? 'watch' : undefined} />
                            )}
                          </td>
                          <PlanCells t={a.ticket} s={settings} />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!rows.length && (
                  <div className="empty">
                    <div className="empty-mark">
                      <BarChart3 size={30} />
                    </div>
                    <h3>
                      {analyses.length ? 'Không có mã phù hợp bộ lọc' : 'Bắt đầu với danh sách của bạn'}
                    </h3>
                    <p>
                      {filter === 'buy' && auditAvailable
                        ? 'Xem điều kiện xét mua phía trên. Nếu đã có mã mua, kiểm tra bộ lọc và ô tìm kiếm.'
                        : analyses.length
                          ? 'Thử đổi bộ lọc hoặc tìm kiếm.'
                          : 'Quét dữ liệu giá mới nhất hoặc dùng Demo để khám phá bàn giao dịch.'}
                    </p>
                    {!analyses.length && (
                      <button className="button ghost" onClick={() => setOpenSettings(true)}>
                        <Settings2 size={16} /> Cài danh sách mã
                      </button>
                    )}
                  </div>
                )}
                <div className="table-footer">
                  <span>
                    <span className="status-dot" />{' '}
                    {mode === 'demo' ? 'DEMO' : benchmark ? 'D1 · VNDirect / VPS' : 'Chưa có dữ liệu'}{' '}
                    {sessions.length > 0 &&
                      `· Phiên ${sessions[0]}${sessions.length > 1 ? ' → ' + sessions.at(-1) : ''}`}
                  </span>
                  <span>
                    Click mã để mở chart & kế hoạch <ChevronRight size={12} />
                  </span>
                </div>
              </section>
              <div className="desk-notes">
                <div>
                  <Database size={19} />
                  <p>
                    <b>Nguồn giá có dấu thời gian</b>
                    <span>
                      Giá là nến ngày mới nhất nguồn trả về, chưa bảo đảm tick realtime. Cache 90 giây; dữ
                      liệu lưu trước đó cần quét lại.
                    </span>
                  </p>
                </div>
                <div>
                  <CircleHelp size={19} />
                  <p>
                    <b>Sức mạnh khác quyền mua</b>
                    <span>
                      RS so VNINDEX + xu hướng + giá–volume + giữ giá + thanh khoản, trừ kéo dài/cung. Click
                      mã xem công thức. Checklist setup và điểm ưu tiên theo dõi là các thang riêng; điểm cao
                      chưa phải lệnh mua.
                    </span>
                  </p>
                </div>
              </div>
            </ScanWorkspace>
          </WorkspaceSlot>
          {screen === 'scanner' &&
            selected &&
            (waitingDetail ? (
              <section className="panel analysis-status">
                Đang dựng chi tiết {selected} từ giá đã tải…
                <button className="button ghost" onClick={returnFromChart}>
                  Về bảng
                </button>
              </section>
            ) : active ? (
              <ScreenBoundary>
                <StockWorkspace
                  key={active.row.symbol}
                  active={active}
                  decision={decisionBySymbol.get(active.row.symbol)}
                  asOf={decisionRun?.snapshot.asOf}
                  sectorContext={sectorContext}
                  participants={participants}
                  financial={research.financials[active.row.symbol]}
                  report={research.report}
                  openBacktest={() => openBacktest(active.row.symbol)}
                  feeds={feeds}
                  settings={settings}
                  mode={mode}
                  requestedChartSetup={requestedChartSetup}
                  scanStrength={scanStrength}
                  profile={{ match: selectedProfile, cut: profiles.items[active.row.symbol]?.cut }}
                  profileError={profiles.error}
                  jumpToChart={chartReturn.current?.hash === '#overview'}
                  cohort={analyses}
                  working={analysis.working || analysis.pending > 0}
                />
              </ScreenBoundary>
            ) : (
              <section className="panel analysis-status">
                {analysis.working || busy
                  ? `Đang chờ phân tích ${selected}.`
                  : `${selected} · ${
                      errors[selected] ||
                      analysisErrors[selected] ||
                      'Chưa có dữ liệu giá. Quét danh sách hoặc nạp snapshot có mã này.'
                    }`}
                <button type="button" className="button ghost" onClick={() => select(null)}>
                  Về bảng Scanner
                </button>
              </section>
            ))}
          <footer className="app-footer">
            QuantLens <span>Price. Structure. Discipline.</span>
            <span>T+ · Valuation · Hold research</span>
          </footer>
        </div>
      </main>
      {openSettings && (
        <ScreenBoundary>
          <SettingsModal
            settings={settings}
            apiKey={key}
            onClose={() => setOpenSettings(false)}
            onSave={(s, k) => {
              localStorage.setItem('tplus.settings', JSON.stringify(s));
              setSettings(s);
              setKey(k);
              setOpenSettings(false);
            }}
          />
        </ScreenBoundary>
      )}
    </div>
  );
}
