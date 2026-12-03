# v1.19 — Independent automatic filters, experimental

D-only one-click presets above research filters. Choose one to reset main/search/setup/research filters; subsequent filters AND together, with visible clear control. Lazy expansion and per-analysis WeakMap cache avoid computation while collapsed. Never changes BUY/PROBE authorization or tickets. StatusOK, lag0–3, positive latest volume remain guards; provisional current D may change. CSV includes selected preset/reason.

Rules (same smartRule in live and audit):
- MA_FAST: SMA9≥20, SMA20 above3 bars ago; low within±2% MA9/20, close above and≤2% away, green and≥previous close. Exit2 closes below MA9.
- MA_SLOW: SMA50>200, both≥5 bars ago; same retest/recovery on50/200. Exit2 closes below50. Warm-up205 bars.
- BB_WATCH: BB20×2 populationSD width percentile≤20 vs120 strictly earlier widths and width≤.75 upper median. Minimum145 bars. Watch flag only, not an entry backtest.
- BB_BREAK: watch squeeze occurred in previous5 bars, close>current upper band, width expanding, green recovery. Exit2 closes below middle band. No volume/MA/Ichimoku confirmation added.
- ICHI_PULLBACK: close>displaced cloud bottom, prior5 bars contain close below contemporaneous Kijun, previous close≤Tenkan, today green recovery closes>Tenkan. Exit2 closes belowKijun; exit overrides entry. User9/17/26 configuration, displacement26, custom settings honored. No MA/BB gate.

Reference stop=min(anchor*.98,close−1.5ATR14). Warm-up missing gives not-ready; no synthetic signal. BB uses its own middle SMA as part of band definition, not a separate MA strategy gate. Price/quality guards are common, not analytical confluence. Live retains last320 bars; audit full pack at each historical index. Prefix-invariance tested. No ranking by assumed success probability.

Research references:
https://www.bollingerbands.com/bollinger-band-rules (band touch alone is not buy/sell; motivates watch vs trigger).
https://chartschool.stockcharts.com/table-of-contents/trading-strategies-and-models/trading-strategies/moving-average-trading-strategies/finding-support-and-resistance-in-moving-averages (trend first, wait pullback).
https://chartschool.stockcharts.com/table-of-contents/trading-strategies-and-models/trading-strategies/ichimoku-cloud-trading-strategies (cloud bias, base-line correction, conversion-line recovery).
Our numerical tolerances, fastMA variant, five-bar expiry and9/17/26 adaptation are implementation choices, not source-proven profitable rules.

## Actual exploratory audit

Run `node --import tsx scripts/audit-smart.ts`; details in smart-audit-v1.19.json. Uses exactly new presets, NOT existing family backtest definitions. Six real previously captured histories KDH/DXP/MWG/VGT/PVB/MML through23/10/2026: convenience sample, previously inspected, not whole market or unbiased selection. Latest1320 observations:320 warm-up plus1000 observations split chronologically70/30. Train/holdout restart cash separately; no parameter tuning or winner selection.

Next-open existing simulator: risk1%, maxposition20%, lot100, costs/slippage, T+sell3/cash2, participation5%, maxholding20 trading sessions; fixedTP/trailing disabled. Stop can exit earlier. Open positions marked, excluded from win counts. Per-stock net return is on account capital, not price return. Simulator benchmark is SAME-STOCK buy/hold, NOT VNINDEX. No portfolio aggregate or adjustment for survivorship/delistings, dividends total-return, limit-lock execution.

|Holdout preset|Closed trades|Wins|Result|
|---|---:|---:|---|
|MA_FAST|29|4|All6 account returns negative|
|MA_SLOW|9|6|4 positive,1 negative,1 flat; too few trades|
|BB_BREAK|13|3|1 positive,4 negative,1 flat|
|ICHI_PULLBACK|20|6|1 positive,5 negative|

BB_WATCH excluded: compression alone has no direction. Detailed report includes drawdown/fees/Sharpe/open exposure. No preset established as profitable; MA_SLOW not declared winner from9 trades. UI discloses experimental/weak results. No probability, automaticBUY quota or threshold tuning to conceal failures. This is exploratory historical testing, not independent future validation.

181 tests and TypeScript/Vite build pass. New tests: prefix causality, oscillator independence, MA recovery/rejection, warm-up, status/staleness/volume guards. No browser interaction QA or full-universe live scan. Code correctness is distinct from trading efficacy.
