# v1.16.0 — Quiet contiguous discount bases

Supersedes v1.14 MA9-only base rules. Scanner BUY/PROBE, trade tickets, Market Map's independent CMF/BB base proxy and Hold strategies are unchanged. The large “Nền tích lũy” filter and stock detail use this revised rule. No new buy permission is granted.

## Why REE was wrong

User scan exported157 rows, session2026-10-23. REE diagnostics had BASE47 sessions, 2026-08-17–2026-10-23; floor44400/ceiling48500; zoneRatio0.383, despite OUTSIDE_ZONE. The old longest-window rule allowed10–12% closing range and MA9 drift5%, with Fibonacci only optional. It joined oscillating price swings into a long base.

Re-fetched REE2000 bars and retained sessions through2026-10-23 to align with screenshots. The provider returned a zero-volume2026-10-26 stub, explicitly excluded from the fixture. Original CSV is not an OHLCV backup, so this review does not replay all157 stocks. The captured REE prices on screenshot dates match O/H/L/C shown there.

## New filter — explicit heuristics, not calibrated win probabilities

At least60 source bars, base6–120 actual source trading observations, not calendar days. No filling weekends/missing sessions. Consider current end or endings up to5 observations ago.

For every candidate contiguous window:

- Close within±3.5% SMA9 in at least max(6,ceil(80%×days)) observations. Last6 need≥5 such observations; final close must be near SMA9. SMA9 endpoint change over5 bars≤2.5%.
- SMA9 highest/lowest across entire window≤3.5%; absolute start/end drift≤3.5%. This allows modest settling after a decline, not only a perfectly horizontal line.
- Entire open/close body envelope max/min−1≤4%; close max/min−1≤3%.
- Every body abs(C/O−1)≤2.5%; every wick-inclusive H/L−1≤5%.
- Upper median individual body≤1.2%; upper median H/L range≤3.5%.
- Consecutive closing changes≤3%; gaps abs(O/Cprevious−1)≤2%, within window.
- Must have valid positive confirmed SMC/Fib anchors. At least80% of whole bodies lie between swingLow×0.98 and F618×1.02; first whole body must lie there too, final close must lie there. This2% tolerance prevents classifying a near-boundary test as automatically outside. Wick excursions remain constrained by range rules. Missing Fib does not invent anchors and cannot qualify.

MA20 flat adds confirmation only:10-bar drift≤2%, MA9/20 separation≤2.5%, close within3.5% MA20. BB/positive CMF are not required by this pattern.

The longest qualifying contiguous segment is retained, ties favor later end. A violent candle or broad oscillation can no longer hide in the80% MA9 hit ratio. Prefix SMC is recomputed as of each candidate end, so a later confirmed swing cannot retrospectively change that base's anchors. Recent breakout still requires close>ceiling×1.005 within5 bars and no post-base close<floor×0.985. Age counts from first such confirmed crossing, inclusive. Price>ceiling×1.05 remains chase warning. A close below floor×0.985 breaks base and excludes filter.

## REE result

Base2026-10-09–2026-10-19:7 trading observations (9,12,13,14,15,16,19), not11 calendar days. Full candle bodies span≈1.45%; closes≈1.00%. Fib61844868.4; swing42500–48700, using same chart structure. All bodies meet discount zone including2% tolerance. As of23/10: RECENT_BREAKOUT, age3, no chase-extension flag. Base end/fib remain identical when analysis is truncated at19/10. The seven-day agreement is regression evidence for this example, not evidence of general profitability.

ORS is shortened to12 sessions. Captured PET and VSC no longer meet this stricter pattern in their recent five-bar lookback; do not preserve old labels by bypassing the new rules. They can still qualify under independent T+ setups. Final diagnostics and CSV append body envelope, closing range, largest body and largest wick-inclusive range.

## Verification

Tests cover exact REE dates/count and frozen pre-breakout anchors, ORS segmentation, PET outside-zone exclusion, missing Fib, six versus five observations, max120 sessions, steady decline, loss of floor, isolated violent bodies/wicks/gaps and alternating wide prices. Rules are transparent initial thresholds, not a backtested predictor of accumulation or institutional buying. No full-universe live scan or browser QA performed for this release.

Final validation:166 tests pass; TypeScript/Vite build passes. A pre-existing divergence test depended on wall-clock weekday/intraday cutoff; its test clock is now fixed to2026-10-25, with production divergence logic unchanged.
