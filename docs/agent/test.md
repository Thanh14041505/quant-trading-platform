# Test

Chạy một file: `npx tsx --test tests/<tên>`. Toàn bộ: `npm test`. Giao diện: `npm run test:ui` (thư mục `e2e/`).

Bảng dưới lập tự động từ các lệnh `import` trong test: một file có thể nằm ở nhiều mục. Dùng để biết sửa thư mục nào thì chạy test nào trước; trước khi mở PR vẫn chạy toàn bộ.

## `server/`

`attention-news.test.ts`, `corporate-disclosures.test.tsx`, `data-integrity-v188.test.ts`, `fundamental-board.test.ts`, `fundamental.test.ts`, `hold-dividends.test.ts`, `hold-prices.test.ts`, `hold-valuation-batch.test.ts`, `institutional-api.test.ts`, `institutional-crquant.test.ts`, `institutional-provider.test.ts`, `institutional-rate.test.ts`, `local-port.test.ts`, `market-caps.test.ts`, `market-recovery-v1961.test.ts`, `market.test.ts`, `price-cache.test.ts`, `scan-recovery.test.ts`

## `src/` (file ở gốc)

`account-allocation.test.ts`, `accumulation.test.ts`, `adaptive-exits.test.ts`, `analysis-pipeline.test.ts`, `analysis-pool.test.ts`, `attention-radar.test.ts`, `backtest.test.ts`, `baseline.test.ts`, `bulk-backtest.test.ts`, `buy-audit.test.ts`, `chart-viewport.test.ts`, `close-coverage.test.ts`, `daily-investment.test.ts`, `daily-view.test.ts`, `data-integrity-v188.test.ts`, `decision-research.test.ts`, `decision-run.test.ts`, `decision-ui.test.tsx`, `decision-v189.test.tsx`, `demo-session.test.ts`, `desk.test.tsx`, `desktop-session.test.ts`, `disclosure-events.test.ts`, `divergence-v133.test.ts`, `early-divergence-integration.test.ts`, `early-divergence.test.ts`, `effort-patterns.test.ts`, `engine.test.ts`, `enhancements-v128.test.ts`, `entry-policy-v19.test.ts`, `entry-pricing.test.ts`, `entry-review-v112.test.ts`, `entry-v128.test.ts`, `entry-v143.test.tsx`, `exact-profiles.test.ts`, `execution.test.ts`, `exit-study-v142.test.ts`, `exits-v142.test.tsx`, `exposure.test.ts`, `factor-ic.test.ts`, `families.test.ts`, `family-history.test.ts`, `family-revision.test.ts`, `fast.test.ts`, `flow-intelligence-v192.test.ts`, `flow-persistence.test.ts`, `flow-turn-panel.test.tsx`, `focus-watchlist.test.ts`, `forward-reliability.test.tsx`, `fundamental.test.ts`, `gap-risk.test.ts`, `history-keys.test.ts`, `hold-opportunities.test.ts`, `hold-stage2.test.ts`, `hold-wm.test.ts`, `ichimoku-alpha.test.ts`, `ichimoku-lines-v118.test.ts`, `khi-nao-mua-lai.test.ts`, `managed-plan.test.ts`, `map-presets.test.tsx`, `market-carpet.test.ts`, `market-context.test.ts`, `market-decision.test.ts`, `market-map-ticket.test.tsx`, `market-recovery-v1961.test.ts`, `method-fit.test.ts`, `money-flow-matched-share.test.ts`, `money-flow-ui.test.tsx`, `money-flow.test.ts`, `next-session.test.tsx`, `overview-rvol.test.ts`, `overview-v195.test.ts`, `participant-history.test.ts`, `phan-ky-chung.test.ts`, `pheu-va-breakout.test.ts`, `policy-series.test.ts`, `portfolio.test.ts`, `price-fallback.test.ts`, `price-path.test.ts`, `quant-reliability.test.ts`, `quiet-base-v135.test.ts`, `recommend-engine.test.ts`, `recommend-range-entry.test.tsx`, `recommend-session.test.ts`, `recommend-wyckoff-watch.test.tsx`, `regime-v193.test.ts`, `relative-leaders.test.ts`, `replay-alerts-events.test.ts`, `replay-rule-profile.test.ts`, `resistance-v140.test.tsx`, `risk-sizing.test.ts`, `scan-recovery.test.ts`, `scan-relative-ui.test.tsx`, `scan-relative.test.ts`, `scanner-account-v194.test.tsx`, `sector-rotation.test.ts`, `sector-wave.test.ts`, `session-audit.test.ts`, `session-decisions.test.ts`, `session-focus.test.ts`, `session-opportunities.test.ts`, `session-plan-review.test.ts`, `session-plan.test.ts`, `setup-catalog.test.ts`, `setup-evidence.test.ts`, `setup-pricing.test.ts`, `setup-study.test.ts`, `short-base-integration.test.ts`, `short-base.test.ts`, `short-radar.test.ts`, `signal-events-v137.test.tsx`, `signal-methods.test.ts`, `signals-v132.test.tsx`, `smart-filters.test.ts`, `smc-config-v139.test.tsx`, `snapshots.test.ts`, `so-tin-hieu.test.ts`, `strategy-lab-ui.test.tsx`, `strategy-lab.test.ts`, `strategy-profile-v141.test.tsx`, `strength-panel-v136.test.tsx`, `strength-v136.test.ts`, `structure-confluence.test.ts`, `structure-context.test.ts`, `study-universe.test.ts`, `targets-rising.test.ts`, `technical-states.test.ts`, `technical.test.ts`, `thoat-scanner.test.ts`, `tin-hieu-ban.test.ts`, `trade-structure.test.ts`, `trend-gating.test.tsx`, `turns-v134.test.tsx`, `unified-backtest.test.ts`, `unified-volume.test.ts`, `validation-v190.test.tsx`, `venue-history.test.ts`, `vsa-bear-risk.test.ts`, `vsa-sequence.test.ts`, `vsa.test.ts`, `workspace-cohort-v138.test.tsx`, `workspace.test.tsx`, `wyckoff-dryup.test.ts`, `wyckoff-ui.test.tsx`

## `src/alpha/`

`decision-research.test.ts`, `decision-run.test.ts`, `exposure.test.ts`, `gap-risk.test.ts`, `managed-plan.test.ts`, `rs-rank.test.ts`, `trend-gating.test.tsx`, `trend-matrix.test.ts`, `turn.test.ts`

## `src/cycle/`

`cycle-panel.test.tsx`, `cycle.test.ts`, `sector-cycle.test.ts`

## `src/decision/`

`account-allocation.test.ts`, `archive-live.test.ts`, `canh-bao-nong.test.ts`, `close-funnel.test.ts`, `daily-investment.test.ts`, `daily-view.test.ts`, `decision-research.test.ts`, `decision-run.test.ts`, `decision-ui.test.tsx`, `desktop-session.test.ts`, `flow-display-clock.test.ts`, `hold-co-tuc.test.ts`, `ket-luan-cuoi-ngay.test.ts`, `khi-nao-mua-lai.test.ts`, `khoi-dong-tien.test.ts`, `long-basket.test.ts`, `pheu-va-breakout.test.ts`, `policy-series.test.ts`, `report-facts.test.ts`, `session-audit.test.ts`, `setup-catalog.test.ts`, `shortlist-replay.test.ts`, `sizing-hint.test.ts`, `so-tin-hieu.test.ts`, `tong-hop-tro-ngai.test.ts`

## `src/desk/`

`data-integrity-v188.test.ts`, `decision-run.test.ts`, `decision-v189.test.tsx`, `desk.test.tsx`, `enhancements-v128.test.ts`, `forward-reliability.test.tsx`, `history-keys.test.ts`, `market-decision.test.ts`, `next-session.test.tsx`, `replay-alerts-events.test.ts`, `session-decisions.test.ts`, `session-focus.test.ts`, `session-plan-cohorts.test.ts`, `session-plan-review.test.ts`, `session-plan.test.ts`, `setup-pricing.test.ts`, `shortlist-replay.test.ts`, `smc-config-v139.test.tsx`, `strategy-profile-v141.test.tsx`, `strength-v136.test.ts`, `structure-confluence.test.ts`, `trend-gating.test.tsx`, `unified-volume.test.ts`, `workspace-cohort-v138.test.tsx`, `workspace.test.tsx`

## `src/hold/`

`cycle-panel.test.tsx`, `cycle.test.ts`, `decision-research.test.ts`, `entry-policy-v19.test.ts`, `fundamental-board.test.ts`, `fundamental.test.ts`, `hold-dividends.test.ts`, `hold-fiscal-sync.test.ts`, `hold-opportunities.test.ts`, `hold-pipeline.test.ts`, `hold-prices.test.ts`, `hold-valuation-batch.test.ts`, `hold-wm.test.ts`, `ichimoku-lines-v118.test.ts`, `quant-reliability.test.ts`, `sector-context.test.ts`, `sector-cycle.test.ts`, `session-decisions.test.ts`, `smart-filters.test.ts`, `smc-config-v139.test.tsx`

## `src/institutional/`

`flow-workspace.test.ts`, `p0-trust.test.ts`, `participant-client.test.ts`, `participant-history.test.ts`, `structure-v160.test.ts`

## `src/journal/`

`so-tin-hieu.test.ts`

## `src/lab/`

`unified-backtest.test.ts`

## `src/market-map/`

`flow-turn-panel.test.tsx`, `flow-turns.test.ts`, `map-presets.test.tsx`, `market-carpet.test.ts`, `market-map-direction.test.ts`, `market-map-interaction.test.ts`, `market-map-sector-context.test.ts`, `market-map-ticket.test.tsx`, `market-map-trails.test.tsx`, `market-map.test.ts`, `method-fit.test.ts`, `overview-rvol.test.ts`, `workspace-cohort-v138.test.tsx`

## `src/money-flow/`

`early-divergence.test.ts`, `enhancements-v128.test.ts`, `flow-intelligence-v192.test.ts`, `flow-persistence.test.ts`, `money-flow-matched-share.test.ts`, `money-flow-ui.test.tsx`, `money-flow.test.ts`, `overview-rvol.test.ts`, `real-flow.test.ts`, `relative-leaders.test.ts`, `so-tin-hieu.test.ts`, `tin-hieu-ban.test.ts`, `trade-tape.test.ts`

## `src/overview/`

`blocker.test.ts`, `close-coverage.test.ts`, `daily-investment.test.ts`, `desktop-session.test.ts`, `families-run.test.ts`, `families.test.ts`, `family-history.test.ts`, `family-progress.test.ts`, `family-revision.test.ts`, `flow-leaders-window.test.ts`, `horizons.test.ts`, `long-basket.test.ts`, `market-decision.test.ts`, `market-events.test.ts`, `overview-contraction.test.ts`, `overview-heat.test.ts`, `overview-ideas.test.tsx`, `overview-rvol.test.ts`, `overview-v195.test.ts`, `p0-trust.test.ts`, `profile.test.ts`, `quant-reliability.test.ts`, `regime-lab.test.ts`, `rule-detail.test.ts`, `session-decisions.test.ts`, `session-digest.test.ts`, `shortlist-replay.test.ts`, `sizing-hint.test.ts`, `today-picks.test.ts`

## `src/portfolio/`

`account-allocation.test.ts`, `data-integrity-v188.test.ts`, `exits-v142.test.tsx`, `exposure.test.ts`, `focus-watchlist.test.ts`, `lots-v2.test.ts`, `policy-series.test.ts`, `portfolio.test.ts`, `quiet-base-v135.test.ts`, `scanner-account-v194.test.tsx`, `smc-config-v139.test.tsx`, `wyckoff-dryup.test.ts`

## `src/quant/`

`account-allocation.test.ts`, `accumulation.test.ts`, `analysis-pool.test.ts`, `backtest.test.ts`, `baseline.test.ts`, `chart-structure.test.ts`, `chart-zones.test.ts`, `data-integrity-v188.test.ts`, `decision-research.test.ts`, `demo-session.test.ts`, `divergence-v133.test.ts`, `early-divergence-integration.test.ts`, `early-divergence.test.ts`, `effort-patterns.test.ts`, `engine.test.ts`, `enhancements-v128.test.ts`, `entry-policy-v19.test.ts`, `entry-pricing.test.ts`, `entry-review-v112.test.ts`, `entry-v128.test.ts`, `entry-v143.test.tsx`, `execution.test.ts`, `exit-horizons.test.ts`, `exit-study-v142.test.ts`, `exits-v142.test.tsx`, `exposure.test.ts`, `factor-ic.test.ts`, `fast.test.ts`, `flow-persistence.test.ts`, `flow-turns.test.ts`, `focus-watchlist.test.ts`, `forward-reliability.test.tsx`, `fundamental-board.test.ts`, `history-keys.test.ts`, `hold-dividends.test.ts`, `hold-stage2.test.ts`, `hold-valuation-batch.test.ts`, `ichimoku-alpha.test.ts`, `ichimoku-lines-v118.test.ts`, `khi-nao-mua-lai.test.ts`, `managed-plan.test.ts`, `map-presets.test.tsx`, `market-decision.test.ts`, `market-map.test.ts`, `money-flow.test.ts`, `overview-contraction.test.ts`, `overview-heat.test.ts`, `overview-ideas.test.tsx`, `overview-rvol.test.ts`, `overview-v195.test.ts`, `policy-series.test.ts`, `portfolio.test.ts`, `quant-reliability.test.ts`, `replay-alerts-events.test.ts`, `replay-rule-profile.test.ts`, `resistance-v140.test.tsx`, `session-decisions.test.ts`, `session-plan-review.test.ts`, `setup-evidence.test.ts`, `setup-study.test.ts`, `short-base-integration.test.ts`, `short-base.test.ts`, `short-radar.test.ts`, `shortlist-replay.test.ts`, `signal-events-v137.test.tsx`, `signals-v132.test.tsx`, `smc-config-v139.test.tsx`, `so-tin-hieu.test.ts`, `strategy-lab.test.ts`, `strategy-profile-v141.test.tsx`, `strength-panel-v136.test.tsx`, `strength-v136.test.ts`, `structure-confluence.test.ts`, `structure-context.test.ts`, `structure-formations.test.ts`, `structure-v160.test.ts`, `study-universe.test.ts`, `targets-rising.test.ts`, `technical-states.test.ts`, `technical.test.ts`, `tin-hieu-ban.test.ts`, `trade-structure.test.ts`, `turns-v134.test.tsx`, `unified-backtest.test.ts`, `unified-volume.test.ts`, `validation-v190.test.tsx`, `venue-history.test.ts`, `vsa-bear-risk.test.ts`, `vsa-context.test.ts`, `vsa-sequence.test.ts`, `vsa-volume-guide.test.tsx`, `vsa.test.ts`, `workspace-cohort-v138.test.tsx`, `workspace.test.tsx`, `wyckoff-dryup.test.ts`, `wyckoff-phase.test.ts`, `wyckoff-ui.test.tsx`

## `src/ranking/`

`enhancements-v128.test.ts`

## `src/recommend/`

`attention-radar.test.ts`, `buy-audit.test.ts`, `corporate-disclosures.test.tsx`, `decision-research.test.ts`, `decision-run.test.ts`, `decision-v189.test.tsx`, `disclosure-events.test.ts`, `dividend-notice.test.ts`, `editorial-attention.test.ts`, `effort-patterns.test.ts`, `entry-pricing.test.ts`, `exposure.test.ts`, `fast.test.ts`, `forward-reliability.test.tsx`, `fundamental-board.test.ts`, `hold-stage2.test.ts`, `long-basket.test.ts`, `market-decision.test.ts`, `overview-ideas.test.tsx`, `profile.test.ts`, `quant-reliability.test.ts`, `real-flow.test.ts`, `recommend-engine.test.ts`, `recommend-fundamentals.test.ts`, `recommend-range-entry.test.tsx`, `recommend-session.test.ts`, `recommend-wyckoff-watch.test.tsx`, `relative-leaders.test.ts`, `rs-rank.test.ts`, `sector-grade.test.ts`, `sector-participants.test.ts`, `sector-rotation.test.ts`, `sector-wave-ui.test.tsx`, `session-decisions.test.ts`, `session-opportunities.test.ts`, `session-plan.test.ts`, `short-radar.test.ts`, `structure-confluence.test.ts`, `structure-context.test.ts`, `trend-gating.test.tsx`, `turn.test.ts`, `unified-volume.test.ts`, `upgrade112.test.ts`

## `src/replay/`

`attention-radar.test.ts`, `entry-v143.test.tsx`, `market-context.test.ts`, `market-map-ticket.test.tsx`, `method-fit.test.ts`, `next-session.test.tsx`, `policy-series.test.ts`, `replay-alerts-events.test.ts`, `replay-rule-profile.test.ts`, `setup-study.test.ts`, `short-base-integration.test.ts`

## `src/research/`

`dividend-notice.test.ts`, `holding-warnings.test.ts`, `tin-hieu-ban.test.ts`, `upgrade105.test.ts`, `upgrade106.test.ts`, `upgrade107.test.ts`, `upgrade108.test.ts`, `upgrade110.test.ts`, `upgrade111.test.ts`, `upgrade112.test.ts`

## `src/signal-events/`

`decision-run.test.ts`, `entry-pricing.test.ts`, `exit-horizons.test.ts`, `forward-filter-study.test.ts`, `forward-reliability.test.tsx`, `price-path.test.ts`, `quant-reliability.test.ts`, `session-decisions.test.ts`, `setup-evidence.test.ts`, `signal-events-v137.test.tsx`, `signal-methods.test.ts`, `smc-config-v139.test.tsx`, `strategy-profile-v141.test.tsx`

## `src/strategy-lab/`

`enhancements-v128.test.ts`, `exact-profiles.test.ts`, `exits-v142.test.tsx`, `history-keys.test.ts`, `ichimoku-alpha.test.ts`, `method-fit.test.ts`, `quant-reliability.test.ts`, `quiet-base-v135.test.ts`, `recommend-wyckoff-watch.test.tsx`, `replay-alerts-events.test.ts`, `replay-rule-profile.test.ts`, `signal-events-v137.test.tsx`, `signals-v132.test.tsx`, `smc-config-v139.test.tsx`, `strategy-lab-ui.test.tsx`, `strategy-lab.test.ts`, `strategy-profile-v141.test.tsx`, `targets-rising.test.ts`, `technical-states.test.ts`, `trial-diagnostics.test.ts`, `unified-backtest.test.ts`, `vsa-bear-risk.test.ts`, `vsa-context.test.ts`, `vsa-sequence.test.ts`, `vsa-volume-guide.test.tsx`, `vsa.test.ts`, `wyckoff-dryup.test.ts`, `wyckoff-phase.test.ts`, `wyckoff-ui.test.tsx`

## `src/structure/`

`structure-context.test.ts`, `structure-formations.test.ts`, `structure-overlay.test.tsx`, `structure-v160.test.ts`

## `src/validation/`

`decision-research.test.ts`, `factor-ic.test.ts`, `frozen-replay.test.ts`, `phase-history-v191.test.tsx`, `policy-series.test.ts`, `price-path.test.ts`, `regime-v193.test.ts`, `scanner-account-v194.test.tsx`, `scanner-regime.test.ts`, `setup-evidence.test.ts`, `setup-study.test.ts`, `validation-v190.test.tsx`

## `src/workspace/`

`attention-radar.test.ts`, `market-caps.test.ts`, `market-map-sector-context.test.ts`, `money-flow-ui.test.tsx`, `next-session.test.tsx`, `overview-v195.test.ts`, `relative-leaders.test.ts`, `scan-relative-ui.test.tsx`, `scan-relative.test.ts`, `sector-context.test.ts`, `sector-wave-ui.test.tsx`, `sector-wave.test.ts`, `session-opportunities.test.ts`, `session-plan.test.ts`, `smc-config-v139.test.tsx`, `strategy-profile-v141.test.tsx`, `strength-v136.test.ts`, `turns-v134.test.tsx`, `unified-backtest.test.ts`, `workspace-cohort-v138.test.tsx`, `workspace.test.tsx`

## E2E

`backtest-lab.spec.ts`, `daily-investment.spec.ts`, `decision-run.spec.ts`, `dev-startup.spec.ts`, `overview.spec.ts`, `policy-portfolio.spec.ts`, `setup-evidence.spec.ts`
