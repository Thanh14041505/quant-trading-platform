# Workspace

Mỗi màn hình: mở bằng hash nào, lấy gì, cho ra gì. Liên quan: [kiến trúc](kien-truc.md) · [bản đồ file](ban-do-file.md)

| Workspace | Hash | Vào | Ra / lưu | Cấp quyền mua? |
| --- | --- | --- | --- | --- |
| Tổng quan | `#overview` | feeds, analyses, report, decisionRun, tổ chức | Kết luận, ghim, digest | Hiển thị lại |
| Khuyến nghị tổng hợp | `#recommend` | report (từ `useReport`) | Sổ Forward, shortlist phiên | Hiển thị lại |
| T+ Scanner | `#scanner-*`, `#stock-*` | analyses, decisionRun | Revision quyết định | Có |
| Hộp / Kênh / Mẫu hình | `#structure` | feeds, settings | Cấu trúc D/W/M | Qua đường cấu trúc |
| Bàn giao dịch | `#desk` | analyses, decisionRun, giá theo dõi | Nhật ký, cảnh báo, kế hoạch vốn | Không |
| Ngoại và tự doanh | `#institutional` | `/api/institutional` | Lịch sử ròng | Không |
| Money Flow | `#money-flow` | feeds, ngành | Dòng tiền ngành/mã | Không |
| T+ Market Map | `#market-map` | feeds, ngành | Bản đồ, điểm quay | Không |
| Backtest Lab / Strategy Lab | `#backtest`, `#strategy-lab` | feeds | Bảng lệnh, ma trận, hồ sơ | Không |
| Fundamental & Hold | `#hold` | `/api/finfo`, giá | Định giá, cổ tức, vùng | Không |
| Cài đặt | modal | | `Settings` | |

## T+ Scanner

Tab (`SCANNER_TABS`): `summary`, `plans`, `list`, `confluence`, `signals`, `health`, `changes`, `activity`, `turns`. Khung ở `App.tsx` và `workspace/ScanWorkspace.tsx`. Lọc nhanh `SmartFilters.tsx`; chi tiết mã `StockDetail.tsx` / `workspace/StockWorkspace.tsx`, biểu đồ `Chart.tsx`.

## Khuyến nghị (`recommend/Recommend.tsx`)

Bảng cơ hội (`OpportunityBoard`), mục tiêu (`GoalBoard`), mẫu hình (`PatternBoard`), mã mạnh (`RelativeLeaders`), ngành (`SectorRotationView`, `SectorWaveRead`), Wyckoff, giải thích quyết định (`DecisionTrace`, `BuyAudit`), rà sau phiên và vị thế (`SessionReview`), lọc nhanh (`FastPanel`), sổ Forward.

## Bàn giao dịch (`desk/Desk.tsx`)

Kế hoạch phiên đã đóng băng và chấm lại (`session-plan*`), nhật ký quan sát (`engine.captureRun`, `DESK-21`), cảnh báo giá (`alerts`), cohort, khối lượng bất thường (`activity`), độ rộng (`market-health`), chu kỳ, sự kiện, nghiên cứu chú ý.

## Money Flow

`money-flow/engine.ts` (dòng tiền theo OHLCV), `flow-persistence.ts`, `intelligence.ts` (trạng thái, luân chuyển), `range.ts`, `real-flow.ts` (ngoại, tự doanh thật), `trade-tape.ts`. **CMF và các proxy không phải tiền tổ chức.**

## Market Map

`market-map/engine.mjs`: góc phần tư theo đà RS và CMF, tương quan, nhóm cổ phiếu; `flow-turns.mjs` điểm quay; `market-carpet.ts`; `research-filters.mjs`, `presets.mjs`.

## Hộp / Kênh / Mẫu hình

`structure/engine.mjs` (kênh, mẫu hình, FVG/OB), `boxes.mjs` (hộp Darvas), `technical-context.ts`.

## Code có nhưng cần xác minh đường vào UI

`cycle/`, `research/*.jsx` (Radar, Rotation, Capital, Income, Portfolio...). Một phần được nhúng trong màn hình khác; trước khi sửa hãy tìm nơi import.

### Điều hướng T+ Scanner

Chín tab chia theo phiên giao dịch, tín hiệu và diễn biến. Giữ nguyên hash và trạng thái bộ lọc để có thể quay lại từng bảng. Dải trên cùng đếm trực tiếp các quyết định mua và thăm dò khi phân tích xong, tránh hiển thị số 0 trong lúc đang quét.

### Thao tác trên desktop

- Hộp / Kênh / Mẫu hình tìm mã trong tập đủ dữ liệu cùng phiên. Xóa bộ lọc giữ lại khung và quy mô hộp để không phải tính lại cấu trúc.
- Bàn giao dịch đưa trạng thái nhật ký và sáu tab chính lên đầu. Mở phần công cụ bổ sung để xem sáu chế độ nghiên cứu. Cách ghi và phục hồi nhật ký nằm bên dưới.
- Ngoại và tự doanh tách ô tra dữ liệu khỏi ô lọc mã trong nhóm. Lọc ở bảng chi tiết không tải thêm, không thay đổi tổng ròng hay độ phủ của rổ.
- Money Flow có lối tắt tới bảng xếp hạng và nút quay lại bộ lọc. Xóa bộ lọc giữ danh sách cá nhân và khung hành vi.
- T+ Market Map có đường dẫn nhanh đến biểu đồ và bảng kết quả của hai ma trận để tránh phải cuộn qua nhiều bộ lọc.
- Backtest Lab giải thích mục đích của từng chế độ ngay trên thanh điều hướng để dễ chọn cách đối chứng.
- Fundamental & Hold có chỉ báo độ phủ dữ liệu cơ bản. Hai nút cạnh mã chi tiết duyệt theo thứ tự danh sách Hold, dừng ở đầu và cuối danh sách.
