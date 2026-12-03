# v1.26.1 — UI/UX readability and semantic colors

Reviewed Scanner, SmartFilters, Research filters, stock detail/chart, Strategy Lab, Money Flow, Market Map and Hold style boundaries, using the two supplied screenshots. Main fixes: Vietnamese-friendly system Segoe UI/Arial without external font dependency; larger secondary text, tabular numbers; consistent20–24px insets; collapse lengthy filter guidance; responsive cards; readable forms/tables; stronger focus/selection states.

Semantic colors: green=technical activation/opportunity; amber=preparation/wait; rose=risk/invalidated conditions; neutral=unclassified/insufficient evidence. Selected automatic filters use checkmark+bright outline and aria-pressed, not color alone. Performance cards/status use actual test net return only when sample threshold is met; green does not certify an edge. Strategy cards do not invent a good/bad performance rating.

Changed src/ui-polish.css, ui-semantics.ts, main.tsx, style.css (remove external font import), App.tsx, SmartFilters.tsx, strategy-lab/StrategyLab.tsx, manifests. Quant rules, thresholds, ranking logic and API behavior unchanged. System font requires no new package or CDN request. Narrow screens use compact icon navigation and single-column filter cards. Tables scroll horizontally rather than squeezing numeric columns.

Validation: TypeScript/Vite build and248 existing tests passed; browser visual/E2E verification not performed in this environment. CSS responsive behavior has been inspected in source, not confirmed with screenshots at each breakpoint. User-supplied screenshots were used as evidence of prior layout issues, not as screenshots of the new version.

Run: npm ci then npm run dev -- --port 8081. Open http://localhost:8081. Ctrl+F5 if the browser still displays old assets. Version must show1.26.1.
