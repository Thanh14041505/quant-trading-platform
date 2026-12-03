# Bản đồ codebase và thay đổi v1.25.0

## Nguồn sự thật

Đã giải nén ZIP người dùng gửi; `package.json` gốc: `name=tplus-lab`, `version=1.24.0`. React19/TypeScript/Vite7; giữ các module JS/MJS hiện hữu, Node≥22.9. Không clone repo hay dựa vào link chat cũ để ghi đè trạng thái. Hai ảnh TCB/MWG là ví dụ giao diện, không dùng pixel để tạo OHLCV.

## Luồng hiện tại đã kiểm tra

| Khối | File / luồng | Logic hiện có |
|---|---|---|
| Giao diện / settings | `src/App.tsx`, `model.ts` | hash navigation, danh sách scan, cài phí/vốn, demo, snapshot, các trạng thái quyết định. |
| Dữ liệu giá | `server/market.mjs` → `api/market.mjs` / `server/local.mjs` → `src/data.ts` | VNDirect adjusted OHLC trước, VPS fallback; nhân1000 stock; chỉ số giữ points; normalize, pagination, cache90s, max4 upstream, inflight de-dup,429 cooldown; client4 mã/request, cancel timeout và progress. |
| Snapshot | `src/snapshots.ts`, `src/hold/storage.mjs` | IndexedDB giữ feed/source/timestamps, restore/import/export; không coi khôi phục là cập nhật market. |
| Tính toán scan | `src/use-analysis.ts`, `analysis-pipeline.ts`, `analysis.worker.ts` | latest-input coalescing, tối đa1 batch≤4, epoch loại reply cũ, từng mã lỗi riêng; giữ feed ở main, không gửi lại OHLCV trong reply. Detail chỉ tính một mã được chọn. |
| Context/chỉ báo | `src/quant/context.ts`, `indicators.ts`, `ichimoku.ts`, `smart-money.ts`, `smc.ts`, `divergence.ts` | OHLCV features, CMF20/MFI14/OBV, MA/ATR, Ichimoku D/W/M, VSA, volume profile, divergence, confirmed pivots và causal major ZigZag. |
| Chiến thuật | `src/quant/engine.ts`, `strategies/s1…s6`, `s8`, `s9`, `consensus.ts`, `trade-plan.ts` | S1–S6 bỏ phiếu; tape S8 và SMC S9 riêng. Không có S7. Quorum score/consensus khác execution ticket của Lab. |
| Thực thi long | `src/model.ts`, `execution.ts`, `technical.ts`, `trade-structure.ts`, `adaptive-exits.ts` | playbooks breakout/pullback/relief/reversal/DG/MA/Ichimoku; hard gates, SL<entry<TP, kháng cự cấu trúc, phí/thuế/trượt giá, R:R ròng và lô100; không tự nâng TP để làm đẹp R:R. |
| Research / chart | `src/research.ts`, `ResearchPanel.tsx`, `Chart.tsx`, `accumulation.ts`, `AccumulationPanel.tsx` | research độc lập MA/BB/Ichimoku/divergences/Wyckoff/SMC; nền yên trong Fib discount là bộ lọc riêng. Wyckoff gốc: 40 nến trước mỗi bar; chart hộp40; VSA “SPRING” cũ chỉ nến-volume heuristic, không đủ xác nhận Wyckoff. |
| T+ Market Map | `src/market-map/engine.mjs`, `MarketMap.jsx`, `direction.mjs`, `viewport.mjs`, `groups.mjs`, worker | RS versus index, rotation/flow/supply views, ngành mẫu, correlation complete-link greedy, zoom/pan thật, trail tính lịch sử thực. Giữ nguyên; không thêm trail giả. |
| Fundamental/Hold/Sector | `server/finfo.mjs`, `src/hold/client.mjs`, `catalog.mjs`, `engine.mjs`, `technical.mjs`, `analysis-pipeline.mjs`, `HoldWorkspace.jsx` | source ratios/report dates, valuation peers/history, taxonomies, Hold scan/opportunities, sector cohort/snapshots; W/M closed availability có mapping. Không tải fundamental để tính money-flow. |
| Backtest hiện hữu | `src/backtest.ts`, `BacktestLab.tsx`, `backtest.worker.ts`, `bulk-backtest*`, `BulkBacktest.tsx`, `hold/hold-backtest.worker.js` | close signal → daily next open, long-only, stop-first khi ambiguous, settlement, fees/lot/capacity, train/test comparisons, W/M mapping, bulk orchestration. Giữ simulator; thêm event study riêng vì forward horizons/MFE/MAE không đồng nghĩa chiến lược portfolio. |

## Các file đã sửa

- `package.json`, `package-lock.json`: v1.25.0; thêm lệnh audit/stress; test thêm TSX render checks.
- `server/market.mjs`: giữ tối đa60 activity rows (matched/put-through volume/value) trong cùng price response; mỗi trường thiếu là null. Không tạo endpoint khối ngoại suy đoán, không thêm API call.
- `src/quant/smart-money.ts`, `src/quant/strategies/s3-vsa.ts`: thay các câu khẳng định “real buying / smart money selling” bằng mô tả proxy; không đổi score/rule VSA cũ.
- `src/model.ts`: Feed optional activity, Analysis.moneyFlow, buildFlowPack từ features đang có; đổi nhãn cột CMF thành “CMF dương/âm · proxy” thay khẳng định tích lũy/phân phối chỉ theo CMF.
- `src/research.ts`: thay box40 bằng range swing đa scale; giữ API `wyckoffAt()` cho callers; Spring/Upthrust đổi mã event thành SPRING_CANDIDATE/UPTHRUST_CANDIDATE, mô tả ứng viên, không dùng single spring làm buy trong research/backtest WYCKOFF nữa. **Thay đổi quy tắc WYCKOFF có chủ ý: kết quả backtest khác v1.24.0**, không so ngang như cùng chiến thuật.
- `src/Chart.tsx`: chọn scale SHORT/MEDIUM/LARGE độc lập D/W/M, vẽ từ ngày bắt đầu vùng được chọn; events theo prefix ở thời điểm đó, chỉ250 nến gần nhất để giới hạn chi phí. Không có vùng hợp lệ thì không vẽ hộp. Weekly/monthly chart hiện hữu vẫn có thể provisional và có cảnh báo; tab Money Flow dùng weekly đã chốt.
- `src/App.tsx`: tab `#money-flow`, route refresh đúng; FlowDetail trong chi tiết mã; sửa khởi tạo selected chỉ nhận `#stock-*` để hash tab không bị coi như mã.
- `src/analysis-pipeline.ts`, `use-analysis.ts`: pause/resume dispatch, batch đang chạy được hoàn tất; giữ record/feed đã có. Không bỏ cache khi dừng.

## Module mới

- `src/money-flow/range.ts`: confirmed swing range, scale limits, boundary retests, prefix event rules.
- `engine.ts`: FlowRead, nhãn đa hành vi, nhóm bằng chứng/đối chứng, metrics/conditions/risk/limitations. Không có tỷ trọng tổ chức/cá nhân, score0–100 hoặc forecast.
- `pack.ts`: daily closed cutoff16h VN, weekly completed buckets, D20/D60/D120/W20; reuse daily features từ context.
- `MoneyFlow.tsx`, `money-flow.css`: dark tab riêng, sector từ catalog sẵn có, personal list, frame/tag filters, bảng mã dễ đọc, selected detail, event-study control và cancel. Không triển khai thêm scatter nên không có trục tùy ý/trail giả.
- `study.ts`, `study.worker.ts`: causal signal evaluation, fixed-horizon event-study với fees/capacity, split/purge/censoring, đối chứng và benchmark có coverage counts.
- `tests/money-flow.test.ts`, `tests/money-flow-ui.test.tsx`: causal/availability/zero-volume/duplicate-evidence/study-cost/render checks.
- `scripts/audit-money-flow.ts`, `scripts/stress-money-flow.ts`: audit3 mã live và400 mã synthetic; kết quả JSON trong docs.

## Những giới hạn chưa triển khai

Không có point-in-time participant classified feed, real order-book OFI, freefloat turnover, historical sector membership, matched control by regime, prospective holdout, event-study đa mã trong UI hay model confidence calibration. Không gắn LPS/phases A–E nếu thiếu quy tắc. Không thêm SL/TP mới từ tag money-flow: dùng ticket T+ và phí hiện hữu khi còn hợp lệ.

Nền/biên có thể không tồn tại trên TCB/MWG ở scale đang chọn; đó là kết quả bộ lọc swing, không cố vẽ hộp rộng cho đẹp. Nghiên cứu hiện tại chưa đủ mẫu xác nhận hấp thụ/test cung; không nới ngưỡng sau khi xem test chỉ để tăng số hit. Mở rộng thử nghiệm nên khóa quy tắc trước, phát triển trên training set khác và thu các phiên tương lai.
