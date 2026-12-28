# Mô hình dữ liệu

Các kiểu dưới đây được **trích nguyên văn từ code** (chỉ xuống dòng cho dễ đọc) tại `deb8481`. Kiểu `Settings` xem [cấu hình](cau-hinh.md). Khi code đổi, cập nhật lại đoạn tương ứng.

Quan hệ: `Feed` → `Analysis` (chứa `row`, `playbooks`, `ticket`) → `FocusRead` → `DecisionRecord` ⊂ `DecisionRun` ⊂ `RecommendReport.decisionRun`.

## `Candle`

`src/quant/types.ts`. Một nến ngày. `time` là giây Unix.

```ts
export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
```

## `Feed`

`src/model.ts`. Dữ liệu một mã kèm nguồn gốc. Coi là bất biến.

```ts
export interface Feed {
  priceBasis?:'INDEX_RAW'|'RAW_OHLC'|'ADJUSTED_OHLC'|'UNVERIFIED';
  unit?:'VND'|'INDEX_POINTS';
  jumps?:string[];
   candles:Candle[];
  source:string;
  fetchedAt:number;
  sessionDate:string;
  cached:boolean;
  fallbackReason?:string|null;
  frequency?:string;
  activity?:{source:string;fetchedAt:number;rows:{date:string;time?:string;rawCloseVnd?:number|null;matchedVolume:number|null;matchedValue:number|null;putThroughVolume:number|null;putThroughValue:number|null}[]}
}
```

## `Analysis`

`src/model.ts`. Toàn bộ kết quả phân tích một mã; hầu hết màn hình đọc từ đây.

```ts
export interface Analysis {
  bearVeto?:boolean;
  trendMatrix?:import('./alpha/trend-matrix').TrendMatrixRead;
  liquidity?:ReturnType<typeof liquidity20>;scanGates?:BuyGate[];priceBasis?:PriceBasis;marketContext?:MarketContext;analysisSettingsKey?:string;methodFit?:ReturnType<typeof methodFit>;methodVariants?:Playbook[];strategyProfile?:string;priceVolume?:PvRead;strength?:StrengthScore;turns?:TurnPack;wyckoffPhase?:WyckoffPhaseRead;smartSnapshot?:SmartSnapshot;moneyFlow:FlowPack;accumulation:AccumulationRead;shortBase?:ShortBaseRead;row:StockScanRow;feed:Feed;pivots:Pivot[];ticket:Ticket|null;trend:string;flow:string;cmf:number|null;rvol:number|null;rsi:number|null;ichi:string;divergence:string;limit?:'CEILING'|'FLOOR'|null;vsa:string;score:number;action:string;warnings:string[];setup:TradeSetupType;hasBenchmark:boolean;weeklyBars:number;monthlyBars:number;decision:DecisionCode;reason:string;playbooks:Playbook[];primaryId:string|null;smcDivergence:boolean;technical:TechnicalMap;research:Research;exitGuide:string[];gateIssues:string[];historicalPlan:string|null;
}
```

## `StockScanRow`

`src/quant/types.ts`. Dòng tóm tắt của một mã (`Analysis.row`).

```ts
export interface StockScanRow {
  symbol: string;
  status: "OK" | "FILTERED" | "ERROR";
  price: number;
  changePct: number;
  volume: number;
  regime: Regime;
  regimeScore: number;
  strategies: StrategyResult[];
  consensus: ConsensusResult;
  entry: number | null;
  sl: number | null;
  tp1: number | null;
  tp2: number | null;
  rr: number | null;
  riskPct: number | null;
  positionSize: number | null;
  lotShares: number | null;
  filterReason: string | null;
  error: string | null;
  demo: boolean;
  spark: number[];
  notes: string[];
  alpha: number | null;
  grokCall: GrokCall | null;
  sessionDate: string;
  sessionLagDays: number;
  smc: SmcSummary | null;
  /** Setup-aware decision layer;
   S8/S9 remain separate from the S1–S6 ballot. */
  tradePlan?: TradePlan | null;
}
```

## `Ticket`

`src/model.ts`. Kế hoạch lệnh mua.

```ts
export interface Ticket {
 gapSample?:import('./alpha/gap-risk').Gap;
 gapRisk?:import('./alpha/gap-risk').Gap&{stressPrice:number;p95Pct:number;reduction:number};
  managed?:import('./alpha/manage').ManagedPlan;
  pricing?:import("./entry-pricing").Pricing;
  planId?:string;
  planSession?:string;
  validUntilSession?:string;
  validForBars?:number;
  ageBars?:number;
  projectionSource?:string;
  low:number;
  high:number;
  entry:number;
  sl:number;
  tp1:number;
  tp2:number|null;
  rr:number;
  rrWorst:number;
  rrNow:number|null;
  netRR:number;
  targetSource:string;
  invalidation:string;
  entrySource:string;
  shares:number;
  position:number;
  loss:number;
  netRRNow:number|null;
  maxBuyPrice:number;
  riskMultiplier:number;
  requiredRR?:number;
  blockingResistance?:TargetZone;
  stopDistancePct?:number;
  stopAtr?:number|null;
  tp2Projected?:boolean;
  tp1Zone?:TargetZone;
  tp2Zone?:TargetZone;
  tp2Conditional?:boolean;
  obstacles?:TargetZone[];
  minProfitPct?:number;
  minMove?:number;
  maxProfitBuyPrice?:number;
  stopSource?:string;
  blueSky?:boolean;
  state:'IN_ZONE'|'WAIT_RETEST'|'WAIT_BREAKOUT'|'INVALIDATED'|'TARGET_PASSED'
}
```

## `Playbook`

`src/execution.ts`. Một setup ứng viên.

```ts
export interface Playbook {
 id:'TREND_CONTINUATION'|'BREAKOUT'|'PULLBACK'|'RELIEF'|'REVERSAL'|'DG_RETEST'|'MA_BB'|'MA_RETEST'|'ICHI_RETEST'|'RULE_TRIGGER'|`RULE_TRIGGER:${string}`;
   ruleId?:string;
   signalSession?:string;
  variant?:string;
   setup:TradeSetupType;
   name:string;
   sources:string[];
   thesis:string;
   trigger:string;
   triggerOk:boolean;
   candidate:boolean;
   countertrend:boolean;
 watchLevels?:WatchLevel[];
 triggerChecks?: {id:'price'|'volume'|'confirmation';detail:string;ok:boolean}[];
 earlySupportEligible?:boolean;
  earlyTriggerOk?:boolean;
  probeKind?:'EARLY_SUPPORT'|'COUNTERTREND';
  entryReferenceHigh?:number;
  maxChasePct?:number;
  evidence:Evidence[];
   score:number;
   ticket:Ticket|null;
   blockers:string[];
   decision:DecisionCode;
   reason:string;
}
```

## `FocusRead`

`src/focus.ts`. Kết quả cổng Focus và đánh giá mã đang giữ.

```ts
export interface FocusRead {
  symbol:string;
  strengthScore?:number|null;
  score:number;
  coverage:number;
  terms:FocusTerm[];
  eligible:boolean;
  exclusions:string[];
  gateDetails:BuyGate[];
  buy:'READY'|'PROBE'|'WAIT'|'NO_NEW';
  buyText:string;
  held:'REDUCE'|'PROTECT'|'HOLD'|'REVIEW';
  heldText:string;
  trigger:string;
  avgValue:number;
  rs20:number|null;
  rank:number|null
}
```

## `DecisionRecord`

`src/decision/record.ts`. Quyết định cuối của một mã trong một lượt.

```ts
export interface DecisionRecord {
 id:string;
  runId:string;
  symbol:string;
  horizon:'TPLUS';
  policyVersion:string;
 rawStatus:DecisionCode|null;
  finalStatus:FinalStatus;
  source:'SCANNER'|'STRUCTURE'|null;
 selectedId:string|null;
  candidateIds:string[];
  candidates:Candidate[];
 rawTicket:Ticket|null;
  finalTicket:Ticket|null;
  price:number|null;
  reason:string;
 gates:GateTrace[];
  diagnosticGates:BuyGate[];
  fullBuyComplete:boolean;
 screened:boolean;
  setup:boolean;
  group:OpportunityGroup;
  nextCondition:string;
 heldContext:{action:FocusRead['held'];reason:string;conditional:true}|null;
 allocationStatus:'HYPOTHETICAL';
  validUntil:null;
}
```

## `DecisionRun`

`src/decision/record.ts`. Một lượt quyết định được lưu.

```ts
export interface DecisionRun {
 id:string;
  observedAt:number;
  snapshot:ScanSnapshot;
  records:DecisionRecord[];
}
```

## `DecisionRow`

`src/recommend/session.ts`. Dòng quyết định dùng cho phiên và vị thế.

```ts
export interface DecisionRow {
 decisionId?: string;
   rawStatus?:import('../execution').DecisionCode|null;
   finalStatus?:import('../decision/record').FinalStatus;
   finalSource?:'SCANNER'|'STRUCTURE'|null;
 symbol:string;
   sector:string;
   price:number;
   eligible:boolean;
   buy:string;
   held:string;
   entry:string;
 planId?:string;
   fundReceivedAt?:number;
   tech:boolean;
   combined:boolean;
   fund:string;
   valuation:number|null;
   base:string;
 holdZone:Zone|null;
   gom:Zone|null;
   ticket:Zone|null;
   stop:number|null;
   target:number|null;
   rr:number|null;
}
```

## `RecommendReport`

`src/recommend/engine.ts`. Báo cáo dùng chung của Khuyến nghị và Tổng quan.

```ts
export interface RecommendReport {
  dividendNotices?:Readonly<Record<string,readonly string[]>>;
  longBasket?:ReturnType<typeof import('../overview/long-basket').longBasket>;
  horizonRecords?:HorizonRecord[];
  horizonRun?:import('../decision/horizons').HorizonRun;
  decisionRun?:import('../decision/record').DecisionRun;
  market?:ExposureRead|null;
  marketObservation?:ExposureRead|null;
  regimeObservation?:{score:number|null;reason:string;regime:string};
  alpha?:ReadonlyMap<string,Alpha>;
  rotationLeaders?:(SectorRead&{symbols:string[]})[];
  issued?:Pick[];
  tplusExecution: ReadonlyMap<string, TplusExecution>;
  holdReview: ReadonlyMap<string, string>;
  decisions: DecisionRow[];
  asOf: string;
  provisional: boolean;
  regime: string;
  summary: {
    headline: string;        // "Hôm nay nên làm gì"
    marketText: string;
    exposure: string;        // gợi ý tỷ trọng
    topSectors: string[];
    topTplus: string[];
    topHold: string[];
    topAccumulate: string[];
    topReversal: string[];
    strongBear: boolean;
  };
  sectorFlow: SectorFlow[];
  tplus: Pick[];
  hold: Pick[];
  accumulate: Pick[];
  reversal: Pick[];
  byStrategy: { strategy: string; picks: Pick[] }[];
  watch: Pick[];
  holdWatch: Pick[];
  technicalHold: Pick[];
  fast?:import('./fast-report').FastReport;
  cashScreen?:import('./cash-structure').CashScreen;
  missingFinancials: string[];
  exclusionReasons: Record<string,number>;
  covered: number;
  eligibleCount: number;
  excluded: number;
}
```

## `RuleSignal`

`src/research.ts`. Đầu ra của một rule tại một nến.

```ts
export interface RuleSignal {
  oscillator?:string;
  quiet?:QuietEvidence;
  ready:boolean;
  buy:boolean;
  sell:boolean;
  reason:string;
  anchor:number|null;
  stop:number|null;
  projectedTarget?:number
}
```

## `FlowRead`

`src/money-flow/engine.ts`. Đọc dòng tiền một mã.

```ts
export interface FlowRead {
  ready:boolean;
  asOf:number|null;
  horizon:number;
  scale:Scale;
  tags:FlowTag[];
  support:Evidence[];
  against:Evidence[];
  range:TradingRange|null;
  event:string;
  cmf:number|null;
  cmfDelta:number|null;
  obvBalance:number|null;
  adBalance:number|null;
  mfi:number|null;
  rs:number|null;
  returnPct:number|null;
  rvol:number|null;
  dryRatio:number|null;
  stretch:number|null;
  avgValue:number|null;
  illiquidity:number|null;
  improvement:string;
  confirm:string;
  invalidate:string;
  newBuy:string;
  held:string;
  limitations:string[];
  evidenceLevel:string;
  signalAge:number|null;
  rangeChange:string
}
```

## `LedgerRun`

`src/desk/engine.ts`. Một lượt nhật ký Desk.

```ts
export interface LedgerRun {
  id:string;
  version:string;
  observedAt:number;
  observedDate:string;
  mode:'live'|'demo';
  phase:'EARLY'|'CLOSED';
  settingsKey:string;
  settings:Settings;
  scope:string[];
  partial:boolean;
  regime:string;
  rows:Observation[]
}
```

## Đơn vị

- Giá: VND (UI hiện nghìn đồng). Chỉ số: điểm.
- `changePct`, `*Pct`: phần trăm, không phải phân số. Tỷ lệ tài chính từ finfo (ROE...): phân số.
- `fetchedAt`, `observedAt`: mili giây. `Candle.time`: giây.
- `sessionDate`, `session`: `YYYY-MM-DD` theo giờ Việt Nam.
