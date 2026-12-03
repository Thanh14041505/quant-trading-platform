# v1.22 — Adaptive holding/exit experiment and DG filters

## Two exit policies

Existing Backtest Lab now starts with experimental ADAPTIVE settings: daily minimum15 signal-frame bars, TP18%, trailing0, fixedSL6%, maxhold120 daily sessions. Frame preset button sets W minimum10 released weekly bars, TP35%, trailing0, SL10%, maxhold250 daily sessions; M minimum3 closed month bars, TP40%, SL15%, max750. Changing frame alone does NOT overwrite risk settings; use preset button. Advanced parameters expose legacy/adaptive, minimum frame-bar holding and continuation toggle. Generic backtestDefaults and existing Hold Backtest remain legacy unless caller explicitly opts in, preserving prior stored/test configurations. API/audit calls can choose either policy.

Adaptive minimum holding is not T+ settlement. D age=i−entryIndex. W/M age=latest released frame index minus frame index known at entry. Settlement, positive sale volume and cash availability constraints remain unchanged. Fixed protective stop can trigger before minimum holding; if shares not sellable it is deferred until first modeled sellable open. This never guarantees execution at the stop. Sizing still uses user fixedSL for comparable risk budgets, not signal-provided stop.

Before minimum: discretionary strategy sells are ignored rather than stored for later; fixedTP ignored; trailing stop not advanced. At/after minimum: fixedTP can exit intraday using existing stop-first/gap assumptions; trailing enabled only if user config>0. If a target was touched before minimum and is no longer reached later, there is no retroactive fill.

After minimum, evaluate at close and schedule NEXT daily open:
- two closes below their contemporaneous MA20, else two belowMA9 on selected signal frame;
- confirmed regular bearish divergence RSI/MACD/MFI/CMF, latest event per oscillator (newer opposite supersedes, ties bearish), age≤3 selected-frame bars and price≤event second price pivot;
- resistance approach: daily MA200 or DG65/129 D/W/M, reference>entry×1.005, previous daily close<reference×.995, current high≥reference×.995, current close≤reference×1.005. Nearest qualifying resistance is recorded. It can still exit at a loss after next-open gap/fees, not a guaranteed profitable sale.

Higher-frame lines/signals use shared closedFrameSeries availability indices; current incomplete week/month excluded. No future pivots or high-frame levels backfilled before release. Source indicator config is passed through from backtest settings; manual simulate callers without config use9/17/26 displacement26.

Continuation: trend=MA9≥MA20, close≥MA20, MA20≥3 bars ago; OR consolidation=latest6 closes range≤6%, close≥98%MA20, CMF≥0, with≥24 frame bars. When enabled, healthy trend/base can defer generic strategy sell and ordinary maxhold. It never overrides protective stops, eligible fixedTP, two-close MA loss, active negative divergence or qualifying resistance exit. Maxhold can be extended repeatedly until these conditions fail or data ends; no hidden forced liquidation at final bar. Monthly Hold horizon code is unchanged unless adaptive explicitly selected.

Trade logs record ADAPTIVE_LOST_MA9, ADAPTIVE_LOST_MA20, ADAPTIVE_BEAR_DIV or ADAPTIVE_RESISTANCE plus line. Existing STRATEGY_EXIT/STOP/TP/MAX_HOLD remain. Report JSON includes full new config. Original strategy entry definitions unchanged; exits alter when capital is free and therefore later entry opportunities.

## Successful DG test filters

Three new smart filters DG_D, DG_W, DG_M (14 total presets). All use CURRENT D candle to test the explicitly named line frame, independent of general D/W selector. DG65/129 high-low midpoint requires its native period; prior-line comparison requires66/130 frame bars. W/M levels come from closed periods, no reduced cycle fallback.

Low within±2.5% line, close≥line and≤102.5%line, green close≥previous daily close, close in upper55% of daily range; line≥99.5%previous frame line avoids rapidly falling support. Nearest valid test selected. No CMF/BB confluence required. Stop reference line−2.5%, not authorization or replacement of T+ ticket. Shared quality/status/session-lag/positive-volume gates retained. D candle may be provisional. UI states DG exception to timeframe selector. No provider requests added; per-analysis/cutoff cache avoids repeated heavy calculations. Previous audit scripts exclude new DG IDs so their historical scope remains reproducible. DG filters not yet efficacy-backtested.

## Exploratory comparison, not evidence of superiority

Reproduce: `node --import tsx scripts/audit-adaptive.ts`; details adaptive-audit-v1.22.json. Three convenience captured stocks, MA entry family only, D/W,1320 observations with320 warm-up. Same fixedSL,TP18/35%, trailing0, costs, risk, lot100 and position cap for both policies. Changed exit policy, min holding and continuation affect later entries. No optimization or untouched OOS, no population inference, no dividend total-return/limit-lock reconstruction. Benchmark is same-stock buy/hold, notVNINDEX. End positions marked, not automatically sold; return is account return, not raw trade return.

|Symbol/frame|Legacy account return|Adaptive account return|
|---|---:|---:|
|KDH D|2.39%|−0.39%|
|DXP D|−1.55%|−3.19%|
|MWG D|−2.66%|3.12%|
|KDH W|0.70%|0.04%|
|DXP W|−1.16%|−1.47%|
|MWG W|−0.67%|−1.66%|

Result mixed and mostly worse in this tiny sample. Keep both modes; do not call longer holding a proven improvement. Weekly closed trade counts2–4 per stock are too sparse. Report includes drawdown, fees, counts, open exposure and exit reasons for inspection. More holding can increase drawdown; minimum holding is explicitly a research parameter, never a reason to ignore protectiveSL.

## Validation

198 tests and TypeScript/Vite build pass (bundle-size advisory). New tests cover early discretionary-exit discard, protectiveSL override, delayedTP vs legacy, continuation toggle/maxhold, prefix causality including W/M lines, actual ten-week rather than ten-day count, DG reclaim/distance/missing monthly history. No full-market live scan, browser UI QA or comprehensive efficacy validation performed. No fundamental PIT backtest claim.
