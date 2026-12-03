# v1.11 — Bounded progressive analysis / Out of Memory fix

## Evidence and diagnosis

The supplied Chrome screenshot explicitly reports **Out of Memory**, with DevTools disconnected because the renderer process exited. It shows successful HTTP200 price responses at 2,000 bars. This establishes a renderer memory failure, not an API quota error. There is no surviving browser heap profile to prove every allocation involved.

The old pipeline posted work on every feed update without backpressure. Each reply contained the complete accumulated Analysis array, including each symbol's full Feed/OHLCV, even for cached analyses. Meanwhile the worker retained all input prices and cached full analyses. A slow worker could queue increasingly large outgoing snapshots; the main thread then discarded stale jobs only after paying their cloning/memory cost. New Analysis identities also invalidated downstream caches. These are concrete memory amplification paths removed in this release; not a claim that v1.9/v1.10 changed the browser's memory limit.

## Changes

1. `analysis-pipeline.ts` permits **one outstanding task**, with **up to4 symbols** per scan task. Incoming scan progress replaces the latest input reference; it never enqueues more tasks while a worker is busy. Existing valid rows remain visible and new results appear batch by batch.
2. Each request contains only that batch's feeds and VNINDEX. The worker is stateless: no universe-sized feed or Analysis cache. It returns **only changed summaries**, without any Feed/OHLCV payload. The main thread attaches its canonical original Feed object and retains unchanged row identities.
3. Summary analysis computes the same strategy, ticket, score, D/W/M signals/divergences, technical map and all table/filter fields. Only full pivot display history and support-touch chart history are omitted from summaries. They are calculated in the same worker for **one selected symbol** when opening detail. The selected full detail is released when leaving/switching the selection or invalidating inputs. No second analysis worker is created for this task.
4. Settings/mode/benchmark changes invalidate the calculation epoch. Replaced feeds and removed tickers are rejected on reply. Stale results cannot replace current ones. Watchlist-only changes preserve unchanged rows, while removed feeds are released.
5. Separate UI counts show downloaded stock feeds, completed analyses, errors and remaining analyses (including the current batch). Downloads may finish first; remaining analysis continues. Worker creation/runtime/message errors are visible, with **retry from prices already downloaded**, not another API scan.
6. The90-second in-memory price cache drops expired/different-history-size records before a new scan and is capped at400 warm entries. This cap affects only request reuse, never the watchlist, displayed results or persisted snapshot. All downloaded prices remain available in the app's canonical feeds and saved snapshot.

Trading formulas, entry/SL/TP rules and v1.9/v1.10 changes remain intact. A test compares full analysis with summary analysis and verifies equality after excluding only the two deferred chart-history arrays. No OHLCV truncation and no automatic reduction from2,000/3,000 bars to400.

## Validation

- **146 tests pass**, production build passes.
- Tests cover352 fast arrivals, bounded batches, one task at a time, exact original feed references, no repeated computation for unchanged rows, settings/benchmark invalidation, ticker removal, feed replacement, stale selected detail, recoverable errors and late replies after disposal.
- `scripts/stress-analysis.mjs` uses the actual `analysis.worker.ts` through a Node `worker_threads` transport adapter. It submits a352-stock synthetic Demo universe faster than the worker can process, completes analysis and requests full detail for one stock.
- The stress script asserts no returned Feed, no touch-history in summaries, one outstanding task, batch size≤4,352 completed rows and zero symbol errors. The worker has a128MB old-generation heap limit; the main Node process is launched with a384MB old-space limit. These are V8 heap limits, not total OS memory limits.
- Both runs completed352/352 with zero errors and one selected full detail:2,000 bars in52.75s (main peak heap160.7MB),3,000 bars in96.02s (main peak heap207.7MB). No Chrome timing or heap claim is implied.
- Reports: [2,000-bar run](stress-analysis-2000.json), [3,000-bar run](stress-analysis-3000.json). Timing/heap/RSS are specific to this test host, not Chrome measurements or a performance promise for another machine. OS RSS includes Node and its worker and is not comparable directly with a Chrome tab's heap.

To reproduce locally:

```sh
npm ci
npm test
npm run build
npm run audit:analysis -- 2000
npm run audit:analysis -- 3000
```

This is a synthetic load test, **not a live market scan, backtest or investment result**. Browser rendering, DevTools response retention, other tabs, extensions and other simultaneously running app modules are not included. Full end-to-end Chrome memory validation on the user's machine remains outstanding. This release removes the identified unbounded analysis queue/full-result cloning path; it cannot promise that a browser will never exhaust memory under any workload.

## Updating local Windows

1. Stop the old dev server with Ctrl+C, extract the complete v1.11 package into a new directory and keep any private `.env.local` configuration.
2. Run `npm ci` and `npm run dev` (or `npm.cmd` on PowerShell if needed).
3. Use the **same hostname and port** as before — the screenshot uses `http://localhost:8081` — so the existing IndexedDB snapshot is available. For example, if needed: `$env:PORT=8081` before `npm.cmd run dev`.
4. Close the old crashed tab, reopen the same address and reload the new app. Do not clear browser site data: it holds saved snapshots/settings. The last successfully committed checkpoint can restore available prices and the new analysis pipeline will rebuild results without fetching them again. A checkpoint may be partial; only missing prices need another scan.
5. If a worker itself fails while the page is still alive, use **Thử lại phân tích · giữ giá đã tải**. If Chrome kills the entire renderer, JavaScript cannot show this button until reopening the page; restore the last committed snapshot.

Opening another directory alone does not change browser storage; changing port/hostname/browser profile does. JSON export/import remains available for transferring snapshots between origins/profiles. Existing snapshot format, Market Map and Hold/backtest modules are preserved.
