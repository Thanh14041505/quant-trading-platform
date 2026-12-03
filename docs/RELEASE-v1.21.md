# v1.21 — Fundamental/Hold usability & valuation timing

## Status semantics

Hold scanner statuses keep existing classification formulas. Replaced mostly-grey badges with translated text and distinct styles: green undervalued/accumulating; teal quality/trend; blue accumulation watch; purple sector leader; slate fairly valued/missing; amber valuation unconfirmed; red overvalued/high risk. Text remains visible alongside color, with original status in tooltip. Green is a research classification, not buy authorization.

## Valuation relative momentum matrix

Replaced linear PE ratio chart with selectable PE or PB / median positive peers, RS60 vs VNINDEX y-axis. Log2 x-axis preserves raw ratios while reducing outlier compression. Negative/zero/missing multiples or unavailable peers/RS are excluded; finite positive ratios required. Sector/search controls and all/on-focus labels. Wheel zoom1–20× anchored at cursor; pointer capture empty-space pan; reset button. Bubble click/Enter/Space opens company; focus/hover shows raw multiple, ratio andRS. Axes/ticks recalculate on zoom; plot is clipped; all eligible points retained, no outlier winsorization. Colors are quadrant categories, not buy recommendations. Ratios below1 alone do not establish cheapness. Uses current membership/peers from existing engine, not point-in-time sector membership.

## New tab: Định giá + điểm vào

Separate decision stages: DATA, VALUATION (quality/discount not established), WEAK, EXTENDED, ALIGNED, WAIT. Thresholds below are explicit initial heuristics, NOT calibrated success probabilities.

Reference per metric: verified-ready5-year median, else ready3-year, else existing peer median (engine requires≥3 other positive multiples). Missing history never simulated. EPS/BVPS>0, ROE≥15%, ROA≥1% for BANK/SECURITIES/INSURANCE or≥5% otherwise, fundamental coverage≥80%. Financial forms require consistent PB and PB/reference≤.85; PE displayed as context. Nonfinancial requires consistent PE andPB, both references available, one≤.85 and other≤1. These checks do not examine earnings quality, debt or full financial statements; no such claims.

Price-basis gate: latest daily close within3% of valuation quote; valuation quote and technical session not future and≤3 calendar days old, positive latest volume,≥60 source candles. Existing engine arithmetic PE/EPS andPB/BVPS checks still govern multiple consistency. Mismatch never silently rebases price or EPS.

Short-term D trigger is OR of:
- MA: SMA20 rising vs5 daily observations ago, close≥SMA50; low tests SMA9/20 within±2%, close above and≤2%away, green close≥previous close, CMF20 nonnegative.
- Ichimoku: Tenkan≥Kijun; Kijun not declining vs previous period; same low/close2% retest at Tenkan orKijun, green recovery and nonnegative CMF. User-configured9/17/26 supported.
- BB: preceding day's existing bandRead squeeze, current green close above current upper band and volume≥1.2×previous20 mean.

Valuation must pass first. Close below bothMA9/20 OR CMF<−.1 gives WEAK; close>MA20×1.08 gives EXTENDED before ALIGNED, preventing chasing based on discount alone. Otherwise trigger yields ALIGNED; no trigger gives WAIT. Independent trigger alternatives are not all required together.

Selected symbol runs existing T+ analyze(summary) once to show its actual current authorization/reason, Entry/SL/TP1/TP2/netRR. Only ALIGNED plus T+ BUY_NOW/PROBE can be considered for entry; no wholesale fundamental-driven promotion or new broker order. Missing VNINDEX/feed errors do not create a ticket. Existing fees, capital, lots, risk/market vetoes remain. No imported actual position data; held instructions reference originalSL and prohibit averaging down from cheapness. Shows up to100 result rows with status/search filters; search narrows larger lists. Company button opens existing valuation/detail and W/M plan. No provider API calls added.

## Validation and limits

191 tests pass; TypeScript/Vite build passes with bundle-size advisory. New tests cover aligned-but-not-authorized output, negativeEPS/lowROE, arithmetic-basis failure, price mismatch, stale prices, missing references, historical-ready fallback, financialPB treatment, weak technical and status styles. Synthetic unit fixtures are not market profitability evidence. Existing test suite remains passing. No browser interaction/screenshot QA, full-universe runtime stress or fundamental efficacy backtest performed. Fundamental PIT history remains unavailable; do not apply current metrics to historical prices or claim a validated combined strategy. No modification to T+ Scanner rules or existing Hold scores/backtest families.
