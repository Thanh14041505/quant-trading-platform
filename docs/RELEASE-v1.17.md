# v1.17.0 — Direction for near-axis Market Map points

In the supply view (Cầu–cung × giá/MA20), TRANSITION points now show a short direction arrow even with “Đuôi5 phiên” disabled. Sector and stock matrices both support it. Bubble colors and original TRANSITION classification remain unchanged. Existing zoom/pan and selection are retained.

Direction uses six observed points, spanning five trading intervals:

- Δcầu = demand(current) − demand(5 intervals ago).
- Δgiá = stretch(current) − stretch(5 intervals ago), where stretch=(Close−MA20)/meanTR14.
- For the color/label only, changes with |Δcầu|<0.005 or |Δgiá|<0.05TR are treated as small. These are explicit UI deadbands, not calibrated significance thresholds. They are independent of near-axis boundaries |demand|<0.03 OR |stretch|<0.1.
- Green: at least one axis materially increases and the other does not materially fall. Red: at least one materially falls and the other does not materially increase. Amber: one materially improves while the other falls. Grey dot: both changes small. Question mark: insufficient valid data.

Geometric arrows follow the actual endpoint vector in the displayed axes and remain24 SVG units long, with constant-size heads during zoom. A tiny opposing component can appear in a green/red arrow because color uses the stated deadbands. This is historical direction, not projected motion or a probability. The current bubble stays where its actual current coordinates place it.

Tooltip, hover/keyboard-focus footer, selected-stock summary, and table rows for near-axis points include direction text, first/last dates and deltas. Arrowheads, flat dots and missing-data marks do not depend on label visibility or trail checkbox. Existing point keyboard selection is preserved.

Missing/nonfinite/duplicate/reversed observations, endpoint mismatch or fewer than six points produce UNKNOWN, without interpolation or shorter-window fallback. Sector direction additionally requires the SAME valid demand/stretch member cohort across all six dates, with existing sector minimum-size and70% coverage gates. If cohort membership changes, the aggregate point can remain visible but its direction is marked unavailable. This avoids reading composition changes as improving demand.

Direction data are included in the existing Market Map audit JSON. No additional provider calls, trade signal changes or backtest rules. A rising stretch does not by itself imply a good entry; it may already be far above MA20. Likewise an improving near-axis point is not automatically Leading or institutionally accumulated.

Validation:171 tests pass, TypeScript and Vite production build pass. New tests cover improving/weakening directions at identical current coordinates, mixed axes, small-change deadbands, one-axis moves, malformed history, actual engine endpoint deltas and changing sector cohorts. Browser screenshot/interaction QA and trading efficacy backtest were not performed for this UI feature.
