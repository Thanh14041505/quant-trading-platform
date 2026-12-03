# T+ Lab 1.31.1 — Scanner filter layout fix

## Reported issue and cause
With populated filters such as All analysed or Probe, the wide Scanner table contributed its intrinsic minimum width to the implicit auto grid column in `.scan-workspace.desk`. The column expanded beyond the content viewport, stretching the status cards and causing page-level horizontal scrolling. The empty Buy filter did not expose the same table width.

## Change
`src/workspace/workspace.css`: set the workspace column to `minmax(0, 1fr)` and allow its immediate grid items to shrink with `min-width: 0`. The existing `.table-scroll { overflow: auto }` continues to own horizontal table scrolling. Cards remain in their existing responsive layout; filtering, signal counts, trading logic and local cache formats are unchanged.

Version labels updated in `package.json`, `package-lock.json`, `src/App.tsx`; README updated. No dependencies added.

## Validation
- TypeScript and Vite production build passed. Existing large main-chunk warning remains.
- Existing test suite: 328 passed, 0 failed, 0 skipped. These tests cover application logic, not browser layout.
- Reviewed all three user screenshots and the grid/table ancestor chain in source.
- No browser rendering/click test was performed: no Chromium executable is available in this environment.

## Run and browser check
```powershell
npm ci
npm run dev -- --port 8081
```
Open http://localhost:8081 and hard refresh (Ctrl+F5). In Scanner, switch between Buy, All analysed, Probe and the remaining status filters after loading data. Check that status cards retain the same width, the rightmost card stays visible, and horizontal scrolling belongs to the results table. Repeat at narrow and wide window sizes. No need to clear scan history, watchlist or cache.
