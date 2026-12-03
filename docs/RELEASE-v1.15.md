# v1.15.0 — Market Map navigation & correlation groups

## Chart interaction

Both sector and stock scatter plots, all three axis modes: wheel zoom anchored at cursor inside the plot, scale1–20×. Native non-passive wheel listener prevents page scrolling only within plot. Drag left mouse on empty plot space to pan with pointer capture; release/cancel ends pan. Clicking a bubble or its label retains selection; trails do not intercept dragging. “Về toàn cảnh” resets scale and translation. Labels and bubble radii remain constant; domains/ticks and trails update, and plot geometry is clipped to its panel. Semantic filter, sector, horizon or axis changes reset viewport; selecting a stock preserves it. Viewport is session-only, not persisted.

## Return correlation groups

Reuses existing Pearson daily-return matrix with exactly20/60/120 common VNINDEX trading sessions. Missing sessions exclude stock; zero variance gives N/A, never a link. Source scope is stocks eligible for Market Map under the selected RS horizon, intersected with industry/manual symbol filter. It is NOT the whole exchange unless the scanned eligible list covers it. No extra API requests.

Visible matrix stays top24 by liquidity (manual list up to30, still matrix limit24); group search uses all eligible members up to1000, excluding VNINDEX itself. Threshold choices .55/.65/.70/.80/.90 use raw coefficients, not displayed rounded values. Thus a displayed .55 may be below raw .55 and excluded. .65/.70 labels are user-chosen descriptive tiers, not statistical significance claims.

Algorithm: for each stock seed, greedily append the neighbor maximizing the minimum correlation to current members; after each addition, candidates must connect to ALL group members. Symbol breaks ties deterministically. Deduplicate and remove groups contained in another discovered group. This is bounded deterministic greedy complete-link discovery, NOT exhaustive maximal-clique enumeration and NOT a guarantee of finding the globally largest group. Groups may overlap.

Rank by size descending, minimum r descending, mean r descending; show top30. Separate strongest-pair list sorted by r shows top100. Full discovered-group/pair counts and visible summaries included in auditJSON. Matrix inspection accepts groups≤30; larger groups retain member listing and aggregate statistics in audit, without silently truncating into manual input. High correlation can mean joint decline; no buy signal or capital allocation rule added.

## Validation

164 unit/regression tests and TypeScript/Vite production build pass. New tests cover cursor anchoring and zoom limits, pan, non-transitive chain rejection, threshold boundaries, missing data/zero variance, six-member all-pair group, beyond-top24 coverage, and dense352-member graph. Dense synthetic graph is an algorithm stress test, not a live market result. No automated real-browser pointer/wheel QA completed in this environment; no strategy backtest is implied. Existing scanner signals/entry logic are unchanged.
