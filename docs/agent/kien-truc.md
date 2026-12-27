# Kiến trúc

Liên quan: [dữ liệu](du-lieu.md) · [quyết định T+](scanner.md) · [lưu trữ](luu-tru.md)

## Tổng thể

Ứng dụng một trang chạy chủ yếu trên trình duyệt. Máy chủ chỉ làm proxy lấy dữ liệu công khai, chuẩn hóa và cache. Mọi phân tích, sổ và cấu hình ở máy người dùng.

| Thư mục | Nội dung |
| --- | --- |
| `src/` | UI (React) và logic tính toán |
| `server/` | Handler lấy dữ liệu, máy chủ local `local.mjs` |
| `api/` | Hàm serverless Vercel, mỗi file một dòng re-export từ `server/` |
| `tests/` | node:test (`*.test.ts`, `*.test.tsx`) |
| `e2e/` | Playwright |
| `scripts/` | Audit, nghiên cứu (`study-*`), stress, đóng gói |
| `docs/` | Ghi chú phát hành, nghiên cứu (lịch sử) và `docs/agent/` |

Vừa có TypeScript vừa có `.mjs`/`.jsx` (phần `hold/`, `market-map/`, `cycle/`, `research/`, `server/`). File mới nên viết TypeScript.

## Điểm vào và state

`src/main.tsx` → `src/App.tsx`. App không dùng thư viện quản lý state; `App.tsx` giữ state chung và truyền xuống:

| State | Ý nghĩa |
| --- | --- |
| `settings` | Cấu hình (`model.ts` → `defaults`) |
| `feeds` | `Record<mã, Feed>`: nến + nguồn + giờ tải; luôn kèm `VNINDEX` |
| `errors` | Mã tải lỗi |
| `mode` | `live` hoặc `demo` |
| `screen`, `selected` | Màn hình và mã đang mở |
| `key` | Access key cho API, chỉ giữ trong phiên |

## Chuỗi tính toán trong App

1. `useAnalysis` → `analysis-pipeline` → `analysis-pool` (1 hoặc 2 worker) → `analysis.worker` → `model.analyze()`. Một lô đang chạy tại một thời điểm; đầu vào mới thay thế, không xếp hàng. Tính lại khi qua mốc 16:00 hoặc nửa đêm giờ VN.
2. `useSectorContext` (ngành), `useParticipantHistory` (ngoại, tự doanh), `alpha/universe` (xếp hạng RS, ngành, tỷ trọng).
3. Chỉ khi mọi `Analysis` khớp đúng feed và settings hiện tại (`canFinalize`) mới chạy `prepareSignals`.
4. `buildDecisionRun` → `useDecisionLedger` (lưu revision).
5. `useReport` → `buildRecommendations` → `RecommendReport` (dùng chung cho Khuyến nghị và Tổng quan).
6. `useLedger` (Bàn giao dịch).

Hệ quả khi sửa: thêm trường vào `Analysis`/`Settings` phải xét `analysisSettingsKey`/`settingsKey` (`desk/settings-key.ts`) để không dùng kết quả cũ.

## Điều hướng

Theo hash, `src/workspace/ui-state.ts` → `screenFromHash`:

`#overview`, `#recommend`, `#structure`, `#institutional`, `#desk` (`#desk-watch`, `#desk-attention`), `#money-flow`, `#market-map` (`#map-stock-…`), `#hold`, `#backtest`, `#strategy-lab` (cùng màn hình Backtest), `#stock-…`, `#scanner-<tab>`.

`workspace/WorkspaceSlot.tsx`: màn hình chỉ được dựng khi ghé lần đầu (hoặc `background`), sau đó ẩn chứ không hủy, để giữ bộ lọc và worker đang chạy. Khuyến nghị được dựng nền khi Live và đã quét xong, nhờ đó sổ Forward tự ghi mà không cần mở màn hình.

## Worker

| Việc | File |
| --- | --- |
| Phân tích mỗi mã | `analysis.worker.ts` |
| Family Lab (tối đa 6 luồng) | `overview/families.worker.ts`, `families-run.ts` |
| Backtest Lab | `backtest.worker.ts`, `bulk-backtest.worker.ts`, `lab/matrix.worker.ts`, `exit-study.worker.ts` |
| Strategy Lab | `strategy-lab/worker.ts`, `profile.worker.ts` |
| Kiểm định | `validation/study.worker.ts`, `setup-evidence.worker.ts` |
| Chính sách, replay, xếp hạng, danh mục | `decision/policy*.worker.ts`, `replay/worker.ts`, `ranking/worker.ts`, `portfolio/worker.ts`, `signal-events/worker.ts` |
| Khác | `hold/*.worker.js`, `market-map/*.worker.js`, `money-flow/study.worker.ts`, `structure/scan.worker.js`, `workspace/changes.worker.ts` |

Ngoại lệ: backtest 3 chiến thuật (`overview/RegimeLab.tsx`) chạy trên **luồng chính**.

## Hiệu năng và gói tải

- `scripts/check-bundle.mjs` tính toàn bộ đồ thị import tĩnh từ `index.html`; tách chunk mà vẫn import tĩnh không giúp giảm.
- Workspace và module nặng nạp bằng `lazy()` / `import()`.
- Nhiều chỗ cache bằng `WeakMap` theo object feed: feed được coi là **bất biến**, cập nhật bằng cách thay object, không sửa tại chỗ.
