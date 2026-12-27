# Kiến trúc và workspace

## Thư mục

| Thư mục | Nội dung |
| --- | --- |
| `src/` | Giao diện và logic chạy trên trình duyệt |
| `api/` | Hàm serverless Vercel, mỗi file chỉ re-export handler trong `server/` |
| `server/` | Handler lấy dữ liệu và máy chủ local (`local.mjs`) |
| `tests/`, `e2e/` | Unit test (node:test), Playwright |
| `scripts/` | Audit, nghiên cứu, stress, đóng gói |
| `docs/` | Ghi chú phát hành và nghiên cứu (lịch sử, không phải mô tả hiện trạng) |

## Điểm vào

- `src/main.tsx` → `src/App.tsx` (khoảng 2.300 dòng; giữ state chung, điều hướng theo hash).
- Điều hướng: `screenFromHash` trong `src/workspace/ui-state.ts`. Workspace nạp bằng `lazy()`.
- API: `/api/market`, `/api/finfo`, `/api/institutional`, `/api/attention-news`, `/api/corporate-disclosures`. Đặt `MARKET_API_KEY` thì phải gửi header `x-market-key`.

## Luồng dữ liệu

```
VNDirect (dự phòng VPS) → server/market.mjs (cache RAM + đĩa) → /api/market
  → src/data.ts, src/market-feed.ts → feeds: Record<mã, Feed> (App)
  → use-analysis.ts → analysis.worker.ts → model.analyze() → Analysis
  → recommend/use-report.ts → RecommendReport (+ decisionRun, horizonRun)
  → các workspace
VNDirect finfo → server/finfo.mjs → hold/client.mjs → Fundamental & Hold
CafeF, CRQuant → server/institutional.mjs → institutional/client.ts → Ngoại & tự doanh
```

Lượt "cuối phiên" ở Tổng quan: `overview/use-close-job.ts`, `close-job.ts`.

## Worker

Việc nặng chạy trong worker: phân tích (`analysis-pool.ts`, `analysis.worker.ts`), Family Lab (`overview/families-run.ts`, tối đa 6 luồng), Backtest Lab (`lab/jobs.ts`, `matrix.worker.ts`), Market Map, Hold, Money Flow, replay, portfolio, policy. Riêng backtest 3 chiến thuật (`overview/RegimeLab.tsx`) **chạy trên luồng chính**.

## Lưu trữ trong trình duyệt

| Nơi | Khóa | Nội dung |
| --- | --- | --- |
| IndexedDB | `tplus-snapshots` | Giá đã quét (`tplus.snapshot` ở localStorage chỉ là con trỏ) |
| IndexedDB | `tplus-decision-runs-v1` | Revision quyết định T+ (nguồn của Sổ theo dõi tín hiệu) |
| IndexedDB | `tplus-horizon-runs-v1` | Revision theo kỳ hạn |
| IndexedDB | `tplus-signal-ledger-v1` | Nhật ký của Bàn giao dịch |
| IndexedDB | `tplus-fundamental-v1`, `tplus-backtest`, `tplus-exact-profiles`, `tplus-recommend-sessions` | Cơ bản, Backtest Lab, hồ sơ, phiên khuyến nghị |
| localStorage | `quantlens.family-lab.v1` | Lượt Family Lab gần nhất |
| localStorage | `tplus-ledger-v1-live` / `-demo` | Vị thế đang giữ |
| localStorage | `tplus.settings`, `tplus.desk.*`, `tplus.ui.*` | Cài đặt, theo dõi, giao diện |

Bảng này không liệt kê hết khóa. Tên `tplus-*` là tên cũ: đổi sẽ làm mất dữ liệu người dùng.

## Workspace

| Workspace | Code chính | Vào | Ra |
| --- | --- | --- | --- |
| Tổng quan | `overview/`, `decision/`, `journal/` | feeds, analyses, report, dòng tiền tổ chức | Kết luận phiên, "Nên xem trước", Family Lab, sổ tín hiệu |
| Khuyến nghị tổng hợp | `recommend/` | analyses, cơ bản, cổ tức, tổ chức | `RecommendReport`, decisionRun |
| T+ Scanner | `App.tsx`, `workspace/`, `model.ts`, `execution.ts` | feeds, settings | `Analysis` mỗi mã |
| Hộp / Kênh / Mẫu hình | `structure/` | feeds | Cấu trúc D/W/M |
| Bàn giao dịch | `desk/` | analyses, giá theo dõi | Cảnh báo, kế hoạch vốn, nhật ký |
| Ngoại và tự doanh | `institutional/` | API tổ chức | Lịch sử ròng theo phiên |
| Money Flow | `money-flow/` | feeds | Dòng tiền ngành, mã |
| T+ Market Map | `market-map/` | feeds, ngành | Bản đồ, luân chuyển |
| Backtest Lab | `lab/`, `BacktestLab.tsx`, `strategy-lab/` | feeds | Bảng lệnh, metrics, ma trận |
| Fundamental & Hold | `hold/` | API finfo, giá | Định giá, cổ tức, vùng theo dõi |
| Cài đặt | `SettingsModal.tsx`, `model.ts` (`defaults`) | người dùng | `Settings` |

## Chỗ các workspace đã nối với nhau

- Thẻ mã (`overview/profile.ts`) đọc: giá, ngành, ngoại/tự doanh, cơ bản, cổ tức, backtest 3 chiến thuật, Scanner, Money Flow, Hộp/Kênh, Bàn giao dịch.
- Ba rổ mục tiêu (`overview/Baskets.tsx`) đọc thẳng `RecommendReport`.
- Cảnh báo mã đang giữ (`research/holding-warnings.ts`): giá, VNINDEX, tổ chức.
- **Chưa nối:** kết quả Family Lab (56 rule) không đi vào thẻ mã.
