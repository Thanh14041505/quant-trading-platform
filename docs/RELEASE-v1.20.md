# v1.20 — D/W attention filters with explicit reasons

11 presets total;6 added to the5 in v1.19. Select D or W, then Preparation or Technical-trigger stage. Watch matches are NOT entry signals, even though shared internal `buy` flag denotes matching. Existing T+ ticket/BUY/PROBE authorization is unchanged. New combined presets are explicitly labeled; original independent MA/BB/Ichimoku stay independent.

## New presets

ICHI_RIDE (preparation): Tenkan≥Kijun, both≥3 frame bars ago;≥4 of latest5 closes between99.5% and103% of contemporaneous Tenkan or Kijun; current close≥Tenkan, above cloud bottom, ≤105%Tenkan. >103%Tenkan gets extension warning. This describes trend-following price behavior, not an optimal entry. Wait retest or break5-bar high; SL original remains priority.

DIV_WATCH (preparation): latest confirmed event per RSI/MACD/MFI/CMF in last10 frame bars, tie favors bearish. One regular bullish event with second price pivot lower than first; price still≥98%new pivot and SMA20 below5 bars ago. No unconfirmed pivots, no forced buy. A newer opposite event supersedes an older same-oscillator event; different oscillators may disagree. Full execution engine remains separate.

DIV_RECLAIM (trigger): same confirmed regular bullish event, current green close≥previous close, reclaim earlier price pivot and close>previous candle high, CMF≥0. Entry invalid if new pivot lost by>2%. Reference stop below new pivot−2% and normal ATR/anchor buffer. Hidden divergence deliberately excluded from reversal family: a lower price low is specific to regular bullish divergence, not all divergence types. Future-confirmed pivots cannot enter historical signals.

LEADER_REST (preparation): price above rising SMA50,60-frame return≥10%, latest6 closing range≤6%, all six closes≥98%CURRENT SMA20, mean volume5≤85%volume20, CMF≥0. A price-strength proxy, NOT market-relative/sector leadership or confirmed institutional accumulation. Wait6-bar high break/volume, avoid treating watch as buy. Daily and weekly periods use their selected units;60W is60 weeks.

BB_BASE (preparation): existing pure-BB squeeze definition,≥5/6 closes within2% contemporaneous SMA9, current close≥SMA20, CMF>0. Explicit MA+BB+CMF confluence requested by user; not a new veto on independent filters. Wait6-bar high break/retest. Requires145 frame bars for squeeze history.

MA_FLOW (trigger): SMA50 above5 frame bars ago; low tests SMA9/20/200 within2%; close above tested line and no more2%away; green close≥previous and upper55%of candle; CMF>0. Exit2 closes below SMA20. Requires56 frame bars, but MA200 unavailable until enough history. Select nearest valid tested line; missing MA200 never synthesized.

Original5 formulas remain in RELEASE-v1.19.md. Standard stop reference remains min(anchor*.98,close−1.5ATR); divergence additionally caps below new pivot−2%. These are research stop references, not replacement for current T+ ticket.

## Weekly availability and UX

W uses shared closedFrameSeries and its causal availability indices, excluding incomplete periods. Same calendar-end/short holiday-week conservative policy as Hold. Intraday day excluded from weekly aggregation before16:00VN. Clock-aware frame cache refreshes cutoff; all indicators recomputed on last320 selected-frame bars. W latest-day price below anchor−2% excludes a stale recovered-support match, while the weekly audit below tests pure rule signals, not this daily guard. Weekly signals are weekly observations, not forecasts for next session; price may already be far from weekly anchor.

Selected preset shows up to12 matching symbols alphabetically, per-symbol reason, as-of date, what to wait for, current T+ action and link to full chart. Main table contains all matches. A–Z explanation order is not success ranking. Other filters combine AND after selection; active banner can clear. CSV appends Smart_frame and dynamic reasons. Counts may be0 due to insufficient history (MA_SLOW needs205 weekly bars), not simply because a stock is weak. No new API requests for UI.

## AAS comparison

Actual VNDirect capture:1561 observations retained through2026-10-23; last close10600 vs screenshot10500, so not identical snapshots. Tenkan10200/Kijun10100 agree. ICHI_RIDE detects4/5 support observations; latest price3.9%aboveTenkan triggers explicit extension/avoid-chase warning. This validates one pattern example, not strategy performance. Raw fixture and aas-smart-v1.20.json retained.

## Exploratory D/W audit

Run `node --import tsx scripts/audit-smart-dw.ts`; full metrics in smart-audit-v1.20.json. Six convenience captured stocks KDH,DXP,MWG,VGT,PVB,MML;1320 source daily observations,320 initial daily warm-up then chronological70/30 split of remaining1000. Weekly has fewer observations and often insufficient warm-up. All segments restart capital; new presets designed after prior inspection of these histories, so not untouched out-of-sample validation. No parameter tuning or profitable-winner claims.

Existing causal next-open simulator, lot100, costs/slippage, risk1%, maxposition20%, participation5%, T+sell3/cash2; maxhold20 trading days D /60 trading days W, fixedTP/trailing disabled. Closed weekly signals released only at available source-day index. Open trades marked but not counted as wins; positive account result can coexist with zero closed wins. Same-stock buy/hold benchmark, NOT VNINDEX. No portfolio, delisting/survivorship correction, dividend total return or limit-lock modeling. Snapshot quality gates/current weekly price guard not replayed; pure preset signals tested. Watch-only5 excluded from entry tests.

|Trigger|D closed/wins|W closed/wins|
|---|---:|---:|
|DIV_RECLAIM|17/7|3/0|
|MA_FLOW|16/3|1/0|
|MA_FAST|29/4|0/0|
|MA_SLOW|9/6|0/0|
|BB_BREAK|13/3|6/1|
|ICHI_PULLBACK|20/6|9/1|

These results remain weak/sparse. Do not market filters as high-probability or rank by best historic win rate. Old audit-smart.ts remains pinned to its original4 entry presets for reproducibility.

## Verification

186 tests pass, TypeScript/Vite build passes (bundle-size advisory only). Added tests cover confirmed/lower price divergence, future and superseding bearish events, reclaim/flow requirements, line-riding and extension, weekly closed as-of, actual AAS example, plus all-preset prefix causality. No real browser UI QA or full-market live scan performed. Code tests are not evidence of profitability.
