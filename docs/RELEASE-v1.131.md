# v1.131.0 — Decision revision (A/B)

Base: `0f32aae8c10a0529e5f75ec3095219d75b5f5ca5` (v1.130.0).
Scope: A/B of the reviewed decision specification, plus read-only market and
actor diagnostics. T+ order permissions, pricing presets, Focus thresholds,
fees, sizing formula, live Forward rules, portfolio and strategy/backtest
engines are unchanged. No minimum daily BUY count.

## Workflow

1. Scan as before. Price references and analysis settings must match the
   completed worker revision before the final decision is shown.
2. Scanner / Buy Audit show the final T+ status; CSV appends raw decision,
   final status/source/candidate, ticket shares, allocation status and next condition.
3. Recommendation > Kế hoạch phiên tới > Quyết định cuối T+ shows all
   symbols, separate BUY/PROBE, price/confirmation/policy/economics/multiple
   blockers, unavailable data, and the original candidate evidence. Filter by
   group or ticker, open chart or backtest. Radar remains research, not a BUY.
4. Desk > Công cụ nghiên cứu / bổ sung > Cơ hội & điều kiện reads the same
   decision and lists saved revisions for JSON export. Existing Desk signal
   ledger is legacy and intentionally unchanged; historical signals do not
   imply issued tickets. Forward continues to use issued recommendation picks
   and its existing live-only criteria.

## Contracts

- `ScanSnapshot`: stable revision ID from engine/schema, settings, Vietnam
  session phase, scope, price and activity content, membership, participants
  and observed outcome revision. UTC milliseconds for observedAt. cutoffICT
  is the scheduled 16:00 ICT boundary, not proof that all feeds are closed.
  Fingerprints are deterministic non-cryptographic identifiers.
- `DecisionRecord`: one symbol / TPLUS / policy per run. Raw primary decision
  and ticket preserved; selected source and exact final ticket from the
  existing execution router. Pre-selection playbook and returned structure
  candidates retained; candidate confirmation time null when not known.
- `GateTrace`: provenance stage, stable rule/group IDs where available, actual
  and threshold when recorded; full-buy diagnostics and alternative candidates
  are not final blockers of an authorized PROBE/READY. Unknown and
  not-evaluated stages are explicit. A single observed group is not a verified
  single-rule rescue. Price watch is conservative (valid ticket, above cap,
  complete full-buy check, trigger, only price blockers).
- `DecisionRun` persists separately in IndexedDB `tplus-decision-runs-v1`, using
  atomic first-record insertion. No changes to DESK legacy storage or
  forward event labels. JSON exports are research snapshots, not trade orders.
- Regime/exposure observation is separate from the existing execution flag.
  Actor reports preserve signed net values, missing days and provenance;
  the legacy composite score remains unchanged and is relabeled to avoid
  claiming institutional buying from OHLCV proxies.

## Reproduction and tests

```bash
npm ci
npm test
npm run build
npm run audit:decision-parity
# browser regression (if Chromium is installed)
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:ui
```

The parity script processes real provider price prefixes for 12 names at
three closed session dates (2026-01-13, 2026-06-15, 2026-10-23), with exposure
off/on. Run the same script on the pinned baseline and compare JSON byte for
byte; prefixes are reconstructed research, not verified contemporaneous PIT
observations. Tests separately exercise incomplete data, snapshot identity,
condition classification, actual BSR ticket sizing and actor coverage.
Synthetic boundary fixtures are explicitly test-only, never application data.

## Limitations / deferred work

- No actual snapshot of Thanh's 354-stock session or account (cash/positions/
  purchasable lots). No live trade authorization, allocation or simulated
  freeze relaxation. All ticket shares are hypothetical; held context is
  *if held*, not a sell order.
- Hold, Stage 2, income and accumulation continue via their existing report;
  this revision's canonical record covers T+ only. Financial source revisions,
  independent value cohorts, full financial PIT and publication timestamps
  require Phase C.
- Full per-rule PASS traces, counterfactual reruns, policy experiment A/B/C/D,
  account settlement and portfolio caps (Phase D) and walk-forward /
  hierarchical shrinkage (Phase E) need separate validated inputs and tests.
  No trade rule is removed or weakened by this release.
- No exact validity deadline when unavailable; no implied signal timestamp.
  Decision journal storage grows with revisions; export JSON, retain browser
  storage, and monitor space. No import of new decision journal format yet.
- Performance on 354 symbols and real provider APIs has not been verified.
  The source sample is small and from historical snapshots: do not infer P&L,
  actual opportunity counts or statistically validated strategy benefit.
