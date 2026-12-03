# v1.23 — Hold memory pressure & matrix direction

## Evidence and scope

User screenshot at localhost:8081/#hold explicitly shows Chrome Out of Memory while loading251 stocks,2000 bars. No heap profile was available; cannot identify every root cause or guarantee Chrome will never crash. Code inspection identified all-universe synchronous buildHold runs for every OHLCV page-progress update, repeated hot-loop locale formatter creation, and simultaneous cached-price reads. Address these pressures without changing scoring/entry/backtest formulas.

## Hold pipeline

- New dedicated analysis worker. Main thread no longer calls buildHold per render/progress. One outstanding message only, latest-input coalescing; transfer≤4 changed feeds per message. Initial backlog is hydrated into worker before one analysis pass. Metadata companies/membership/weights sent only on reference change; out-of-scope feeds removed. Worker retains canonical source feeds, not snapshots for every job.
- Worker returns lightweight records without feed/bundle and sector members as symbolIDs, preventing embedded all-stock candle graphs from being serialized again through sector members. Main reattaches original feed/bundle references. Stale replies ignored; shallow input replacements with identical dependencies still accepted to avoid stuck busy state. Records with changed feed/bundle are withheld until consistent result. Membership/weight changes withhold previous ranking. Error/retry path rebuilds worker from already-loaded feeds; no OHLCV refetch required.
- Price page progress updates only progress text. Publish completed feeds every8 symbols and final/cancel checkpoint, preserving completed data. Existing per-symbol IndexedDB writes remain. Cache hydration uses batches8 rather than launching hundreds of price reads simultaneously.
- Shared cached Intl date formatter replaces per-candle toLocaleDateString in Hold engine and closed-frame calendar. Cache unchanged technical results by feed/benchmark/date identity; do not recompute every stock's unchanged metrics on every batch. Indicator formulas and data source/rate policies unchanged.
- The full canonical price history remains available for selected detail/backtest. This is bounded transfer and duplicate-work reduction, not truncating a2000/3000-bar request. Main and worker each retain a necessary source copy; memory is not zero. Retry errors remain visible. No provider protection bypass or API request increase.

## Valuation relative-strength matrix

Adds four-region guidance with text as well as color:
- lower multiple/positiveRS: relative valuation and price strength agree; still check financial quality and entry.
- higher multiple/positiveRS: strength with higher expectations, avoid chase.
- lower multiple/negativeRS: wait recovery; possible value trap.
- higher multiple/negativeRS: prioritize risk review.

New ↑/↓ marker is ΔRS60 over5 trading intervals; grey dot when absolute change<0.1percentage point, ?when missing. Requires66 aligned stock/benchmark observations, no interpolation. RS60(t)=[stock(t)/stock(t−60)/(index(t)/index(t−60))−1]×100; direction=RS60(t)−RS60(t−5). Hover reports actual delta. This is historical relative momentum, not forecast or observed institutional flow. Upward RS can coexist with falling absolute price if market falls faster.

Valuation x-coordinate remains the current PE/PB-to-current-peers snapshot. We do NOT invent a diagonal valuation trail from today's EPS, BVPS or peer medians. Historical valuation trajectory requires verified historical ratios/peers not guaranteed for all symbols. Arrow toggle available, existing zoom/pan/labels retained.

## T+ Market Map tails

Default unchecked. When enabled, show only selected/hovered/focused point's actual5-interval path: thin dotted segments, round joins and progressively visible older sample dots. Avoid all-universe spaghetti. No synthetic smoothing/intermediate observations. Existing near-axis direction arrows remain independent of trail checkbox. Selecting a sector still navigates into its stock matrix.

## Validation

202 unit/regression tests pass; TypeScript/Vite build passes (existing bundle-size advisory). New pipeline tests cover max4 changes, single in-flight/backlog, latest-input/stale results, equivalent-input completion, failure/disposal, and exact aligned-window RS delta/missing-session exclusion.

Actual browser worker code run through Node transport adapter, synthetic DEMO prices (no live market/profitability claims), Node main old-space384MB and worker old-space256MB:

|Stocks×bars|Messages|max concurrent|max feeds/message|Elapsed|Main peak heap|Process peakRSS|
|---|---:|---:|---:|---:|---:|---:|
|252×2000|64|1|4|3.63s|108.4MB|436.4MB|
|352×3000|89|1|4|7.37s|196.1MB|634.0MB|

Scripts: `node --max-old-space-size=384 --import tsx scripts/stress-hold.mjs 252 2000` or `352 3000`. Reports stress-hold-252-2000.json and stress-hold-352-3000.json. Asserted no feed/bundle in worker response and only symbolIDs in sector members. Elapsed includes generation/initial transfer/analysis within script timing, not network API download. RSS includes main+worker process memory; main heap is not total memory. These are controlled Node stress results, not Chrome memory measurements or full live251-symbol download validation. No browser UI QA was possible in this run.
