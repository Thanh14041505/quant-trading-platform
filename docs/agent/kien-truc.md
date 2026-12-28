# Kiến trúc và luồng dữ liệu trong app

Liên quan: [dữ liệu](du-lieu.md) · [quyết định T+](scanner.md) · [workspace](workspace.md) · [lưu trữ](luu-tru.md)

## Tổng thể

Ứng dụng một trang React 19 + TypeScript + Vite. Phân tích và lưu trữ ở trình duyệt; máy chủ chỉ proxy dữ liệu.

| Thư mục | Nội dung |
| --- | --- |
| `src/` | UI và logic |
| `server/` | Handler dữ liệu, máy chủ local |
| `api/` | Hàm Vercel, mỗi file re-export một handler |
| `tests/`, `e2e/` | node:test, Playwright |
| `scripts/` | Audit, nghiên cứu, đo tải |

Có cả `.ts/.tsx` và `.mjs/.jsx`. File mới viết TypeScript.

## `App.tsx`

`src/main.tsx` → `App()`. Khoảng 96 nghìn ký tự; **không đọc trọn**, tìm theo tên biến dưới đây. Không dùng thư viện state: `App` giữ state và truyền props.

### State chính

| State | Ý nghĩa | Ghi chú |
| --- | --- | --- |
| `settings` | cấu hình | lưu `tplus.settings` |
| `feeds` | `Record<mã, Feed>` | khởi tạo từ `restoreFeeds` (bản cũ), rồi IndexedDB nếu người dùng chưa thao tác |
| `errors` | lỗi tải theo mã | |
| `mode` | `live` / `demo` | |
| `symbols` | rổ từ `settings.watchlist`, có thể mở rộng tạm (`extraScope`) để gồm mã đang giữ | |
| `screen`, `selected` | màn hình, mã đang mở | theo hash |
| `busy`, `progress`, `retryAt`, `message` | trạng thái quét | |
| `key` | access key API | không lưu |

### Chuỗi giá trị suy ra (đúng thứ tự)

| Biến | Từ | Ra |
| --- | --- | --- |
| `participants` | `useParticipantHistory` | ngoại, tự doanh |
| `analysis` | `useAnalysis({feeds, settings, symbols, mode}, mã chi tiết)` | `analyses`, `detail`, `errors`, `pending` |
| `sectorContext` | `useSectorContext` | ngành, sóng ngành |
| `universe` | `alpha/universe` (nạp lười) | xếp hạng cả rổ, tỷ trọng thị trường |
| `canFinalize` | | đúng khi không còn việc dở và **mọi** `Analysis` khớp đúng feed + settings |
| `signals` | `prepareSignals` | quyết định cuối từng mã, Focus |
| `decisionRun` | `scanSnapshot` + `buildDecisionRun` | một revision |
| `decisionBook` | `useDecisionLedger(decisionRun)` | lưu và đọc revision |
| `research` | `useReport(...)` | `RecommendReport` |
| `scannerRows` | `scannerDecision(a, record)` | dữ liệu **hiển thị** ở Scanner |
| `focus` | `signals.focus` | danh sách ưu tiên |
| `ledger` | `useLedger` | nhật ký Desk, ghi tự động |
| `rows` | lọc + `sortAnalyses` | bảng Scanner |

`analyses` là dữ liệu thô. Màn hình nào hiển thị quyết định mua phải dùng `scannerRows` hoặc `record`, không dùng `analyses` trực tiếp.

### Hàm thao tác

| Hàm | Việc |
| --- | --- |
| `run(retry, refresh)` | quét giá: `fetchFeeds`, lưu checkpoint mỗi 16 mã, lưu cuối, rồi ghi nhật ký đổi chiều (`turn-journal`) |
| `demo` | nạp dữ liệu giả |
| `persist`, `restoreSnapshot`, `importSnapshot`, `downloadSnapshot` | snapshot |
| `select`, `openRecommended`, `openFlowStock`, `returnFromChart` | mở biểu đồ mã và quay lại đúng chỗ |
| `openBacktest`, `exactBacktest` | chuyển sang Backtest kèm tham số |
| `openMapStock`, `backToMap` | nghiên cứu mã từ Market Map |

`sourceGeneration` và `AbortController` chống kết quả cũ ghi đè khi người dùng đổi nguồn giữa chừng.

## Phân tích: worker và pipeline

```
useAnalysis → createAnalysisPipeline → splitAnalysis(workers) → analysis.worker → analyze()
```

- 2 worker khi ≥ 24 mã, ≥ 4 nhân và ≥ 4 GB; không thì 1.
- **Một lô đang chạy tại một thời điểm** (4 mã). Đầu vào mới thay tham chiếu, không xếp hàng.
- Đổi settings, mode, phiên (mốc 16:00, nửa đêm) hoặc feed VNINDEX: xóa toàn bộ, tính lại. Đổi một feed: chỉ tính lại mã đó.
- Chi tiết mã đang mở tính riêng (`detail: true`), nhớ 20 mã.
- Worker không trả `feed`; pipeline ghép lại cùng `analysisSettingsKey`.
- Worker lỗi: báo, cho thử lại từ giá đã tải.

## Báo cáo dùng chung (`recommend/use-report.ts`)

1. Đọc kho cơ bản và cổ tức cho rổ (bỏ qua khi đang mở màn Hold); nghe sự kiện `tplus-income`.
2. `holdEvidence`, `researchIncomes`.
3. `buildRecommendations` (nhận `signals` đã tính).
4. `horizonResearch` → rổ dài hạn (khi báo cáo không `provisional`).
5. Thêm lọc T+ nhanh, thông báo cổ tức, sàng cổ tức; gắn `decisionRun`.
6. Lưu `tplus-horizon-runs-v1`.

Lỗi trong bước 3 bị bắt và trả `null`: màn hình trống mà không báo thì xem console.

## Lượt cuối phiên (`overview/use-close-job.ts`)

Một nút chạy lần lượt: thêm mã đang giữ vào rổ → quét giá → chờ quyết định và kho sẵn sàng (tối đa 30 giây) → `close-job.supplement` (cơ bản theo lô 50, cổ tức, ngoại và tự doanh; chỉ phần còn thiếu) → backtest theo trạng thái. Đổi settings hoặc sang ngày thì hủy. Lỗi từng nguồn ghi vào `issues`, có nút thử lại riêng.

Lượt này **không** chạy Family Lab.

## Điều hướng và dựng màn hình

Hash → `screenFromHash` (`workspace/ui-state.ts`): `overview`, `scanner`, `recommend`, `structure`, `institutional`, `desk`, `flow`, `map`, `hold`, `backtest`. Thêm màn hình mới phải sửa cả `screenFromHash` và `savedScreen`.

`WorkspaceSlot`: dựng khi ghé lần đầu, sau đó ẩn chứ không hủy. Riêng Khuyến nghị có `background` (Live, quét xong) nên được dựng ngầm và sổ Forward tự ghi.

## Quy ước phải giữ khi sửa

- `Feed` và `Analysis` là **bất biến**: nhiều `useMemo` và `WeakMap` so theo object.
- Thêm thứ ảnh hưởng phân tích vào `Settings` thì kiểm `settingsKey` (`desk/settings-key.ts`), không thì dùng kết quả cũ.
- Việc nặng đưa vào worker; ngoại lệ hiện có: backtest 3 chiến thuật chạy luồng chính.
- Module mới nạp `lazy()`: JS tải đầu còn khoảng 4,7 KB trước trần (`scripts/check-bundle.mjs` tính toàn bộ import tĩnh).
