# v1.12 — Audit CSV and independent buy/probe logic

## What the submitted CSV establishes

The supplied `tplus-live-2026-10-25.csv` has346 rows, all LIVE and all session **2026-10-23**. It is not a set of current26October intraday quotes. Original decisions:

| Code | Count |
|---|---:|
| BLOCKED |152|
| WAIT_SETUP |73|
| LOW_REWARD |66|
| EXTENDED |38|
| LOW_RR |6|
| WAIT_PRICE |5|
| WAIT_BREAKOUT |3|
| NO_PLAN |2|
| WAIT_CONFIRMATION |1|
| BUY_NOW / PROBE |0|

346 is the number analyzed, not the number passing liquidity/history/price gates. Nevertheless there were real over-filtering/classification defects to fix. See [original CSV counts](csv-review-v1.12.json). The source CSV was not edited. It contains no OHLCV, full runtime settings or per-playbook checklist; a complete346-stock replay cannot be derived from it alone.

## Corrections to resistance and target selection

1. **New scan versus old ticket:** A fresh candidate previously included levels below the current close as targets if they were above its anchor. This could immediately produce TARGET_PASSED/EXTENDED even when the setup had just formed. Fresh-scan target catalogs now use overhead levels only. Entry-distance/anti-chase gates remain. An already-created immutable ticket passed to `decide` still expires if price crosses its TP; this does not automatically promote an old held ticket to a farther target.
2. **Minor line dragging a major zone down:** A nearby VAH/MA checkpoint could supply the low edge of a cluster containing a major resistance, effectively turning that minor line back into TP1. Major members now own the executable edges of a major target zone; minor members remain separately visible as intermediate checkpoints. Bounded-span clustering remains, so a chain of gaps cannot merge the whole trend.
3. **Retired historical highs:** A confirmed swing high loses primary resistance status after two known consecutive closes exceed it by `max(0.25 ATR14,0.5% × level)`. It remains a checkpoint. A recent supply rejection can reactivate it: within five bars, high touches the level within `max(0.15 ATR,0.3%)`, close <level×0.997, close <open and volume≥1.2×the preceding20-bar average. Only prefix data is used; no future invalidation.
4. **VAH and MA9:** VAH is a value-area checkpoint, not universally a hard ceiling. MA9 on higher frames is also context by default; a recent observed supply rejection can promote these lines to a material barrier. Daily MA50/200, higher-frame MA20 and longer averages, DG and cloud barriers remain material. No rule simply skips every close resistance to make the RR look better.
5. **Kumo is a region:** Below a cloud, the entry edge is the conservative TP edge and the upper boundary is retained as the zone extent. When price is inside the cloud, the exit edge is the next overhead target; the already-passed entry edge no longer expires a newly formed setup. Inside-cloud price is not considered a confirmed cloud breakout.

## Independent MA retest playbook

New `MA_RETEST` complements the existing six playbooks. It is not the discarded legacy S7 strategy; S1–S6 consensus votes are unchanged.

- MA9≥MA20; MA20 is not declining compared with its value three bars earlier; close≥MA20×0.995.
- Test MA9 or MA20 within2%, with the candle low inside the support-test tolerance.
- Trigger: close≥support, close≥open, closing location≥55% of high-low range, and CMF20≥0 or supply drying up.
- **BB compression is optional context**, not a mandatory gate. MA_BB remains a separate squeeze strategy.
- Entry: chosen nearby MA×[0.995,1.015]. SL is below both the5-bar test low and MA×0.985, with existing ATR buffer. No stop tightening to manufacture RR.
- With MA50 trend confirmation, valid full execution can be BUY_NOW. If MA50 is not confirmed, the market is BEAR, or MA9 has been lost for two closes, it is countertrend/recovery: only PROBE with explicit `allowCountertrend`; never silently upgraded to full size.
- Supply/data vetoes and STRONG_BEAR still block it. Long-only levels, lot size, costs, min net RR and profit-room gate all remain.

Focus awards its existing15-point candidate/retest tier for this playbook, not25 squeeze points; BB is not fabricated to give it a score.

## Probe policy and signal conflicts

- A properly confirmed support probe may use the **whole valid technical entry zone**, rather than an arbitrary lower-half restriction. It must still satisfy current-price net RR, max buy, profit room, trigger and size. This does not widen the technical band or allow an out-of-zone chase.
- DG, MA_BB and MA_RETEST recovery setups can use the support-probe RR threshold if early probes **and** countertrend trading are enabled and their specific support checklist qualifies. BEAR-specific early eligibility remains off. RELIEF/REVERSAL keep their stricter existing rules.
- Default full net RR remains1.3, support-probe net RR1.0, risk budget50%, minimum gross room3% and1 ATR. Thresholds were not lowered to guarantee a buy count.
- Composite bearish divergence alone is no longer a universal hard veto for up to15 bars. It is hard when confirmed, age≤10 bars, and corroborated by negative CMF or two closes under MA9. Otherwise it remains an explicit warning in details. Focus similarly treats uninvalidated bearish events as hard only when corroborated; an event invalidated by price >pivot high×1.005 cannot permanently block a buy. Conflicting bullish/bearish events do not earn bullish confluence points.
- A dormant setup now reports missing trigger/confirmation or waiting price before financial rejection. This improves explanation, not buy eligibility. Financial gates still execute before BUY_NOW/PROBE.

## Audit and reproduction

Six stocks were recaptured through the existing VNDirect price adapter with up to3,000 bars, plus VNINDEX: KDH,DXP,MWG,VGT,PVB,MML. Their last session and closes match the supplied CSV. Existing primary states reproduced before changes. Capture metadata and actual price arrays are in `tests/fixtures/review-prices-2026-10-23.json`.

This targeted check uses default settings with countertrend explicitly enabled; the original CSV did not carry the user's full settings, so it is not a promise of exact full-session replay. The real capture is deliberately used to investigate problematic rows, not to estimate market-wide buy frequency.

| Stock | Before | After targeted replay |
|---|---|---|
| KDH | LOW_REWARD | LOW_REWARD |
| DXP | LOW_REWARD | WAIT_PRICE |
| MWG | LOW_REWARD | WAIT_BREAKOUT |
| VGT | LOW_REWARD | WAIT_PRICE |
| PVB | WAIT_PRICE | WAIT_PRICE |
| MML | WAIT_CONFIRMATION | WAIT_CONFIRMATION |

KDH remains a useful negative control: close15,100, near cloud entry15,193.25, only about0.62% gross headroom; the CSV's net RR is about0.009. A good location near entry does not remove the cloud or costs. It is not promoted merely because the user mentioned it. The six reviewed stocks still have no executable purchase under this configuration; no new346-stock count is claimed.

To reproduce the audit without additional API calls:

```sh
node --import tsx scripts/review-candidates.ts
# Optional explicit capture/input and report output paths:
node --import tsx scripts/review-candidates.ts input.json report.json
```

See [post-change candidate report](review-candidates-v1.12.json), including all seven playbooks, unmet checks, vetoes and tickets. This is a replay of frozen actual prices, **not a strategy backtest or proof of profitability**. No signals from synthetic unit tests are presented as real recommendations.

## Export, UI and validation

- New CSV columns `Market_regime` and `Analysis_diagnostics` contain formula version, effective settings (no watchlist or API key), every playbook's candidate/trigger, unmet rules, blockers, decision, current RR, thresholds and ticket basis. Existing columns are preserved.
- Scan diagnosis includes state counts and missing confirmations, with the MA retest distinction explained.
- 152 tests and production build pass. Added tests demonstrate an independent non-squeeze MA buy, opted-in half-risk recovery probe, hard market veto, retired/reactivated swing resistance, correct cloud edges, no minor-member target contamination and captured same-session KDH/target regression checks.
- The v1.11 bounded single-worker/delta transport and on-demand chart history remain intact. This release does not claim another full Chrome or352-stock live stress run.
- New thresholds/pattern rules have not been validated for trading efficacy by an out-of-sample backtest. A zero-buy scan remains a valid possible result; neither tests nor this release aim for a minimum buy quota.

## Local upgrade

Stop the old server, extract v1.12, keep private `.env.local`, run `npm ci` then `npm run dev -- --port 8081` if8081 is the existing origin. Open the same browser profile and hostname/port. Existing saved prices will be analyzed with the new logic; no need to fetch them again merely to recompute decisions. Do not clear site data. If sending another CSV for diagnosis, the new per-playbook fields will make the full blocker analysis reproducible when paired with the saved price snapshot.
