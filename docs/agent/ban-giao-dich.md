# Bàn giao dịch (Desk)

Code: `src/desk/`. Hash `#desk`. Liên quan: [quyết định T+](scanner.md) · [backtest](backtest.md) · [lưu trữ](luu-tru.md)

Desk **chỉ quan sát**: ghi nhật ký, nhắc giá, chấm kế hoạch, ước rủi ro vốn. Không cấp quyền mua.

## Tab

Giá trị `deskTab` trong `Desk.tsx`. Sáu tab chính trên thanh: `cohort`, `journal`, `rank`, `attention`, `watch`, `alerts`; còn lại nằm trong phần công cụ bổ sung.

| Id | Nội dung | Code |
| --- | --- | --- |
| `cohort` | Theo dõi tự động nhóm đối chứng | `cohort.ts`, `CohortPanel.tsx` |
| `journal` | Nhật ký tín hiệu và nhật ký quyết định | `engine.ts`, `useLedger.ts` |
| `rank` | Kiểm định thứ hạng | `engine.rankAudit` |
| `attention` | Hậu kiểm radar chú ý | `attention-study.ts` |
| `watch` | Theo dõi trong phiên | `engine.watchZone` |
| `alerts` | Cảnh báo | `alerts.ts` |
| `next` | Phiên tới (đã chuyển về Scanner) | `next-session.ts` |
| `opportunities` | Revision quyết định và điều kiện | `decision/DecisionRunPanel.tsx` (`desk/opportunities.ts` app không chạy tới) |
| `risk` | Vốn và rủi ro | `engine.portfolioRisk` |
| `portfolio` | Backtest danh mục | liên kết sang Backtest |
| `replay` | Replay giá | `replay/` |
| `events` | Lịch sự kiện người dùng nhập | `events.ts` |

## Nhật ký quan sát (`engine.captureRun`, `DESK-21`)

- Mỗi lượt là một `LedgerRun`: giờ ghi, ngày, `mode`, `phase` (`EARLY` nếu còn nến chưa chốt, ngược lại `CLOSED`), khóa cấu hình, rổ, trạng thái thị trường, các dòng `Observation`.
- `id` gồm phiên bản, mode, ngày ghi, các phiên dữ liệu, phase, khóa chiến lược và danh sách mã. Quét lại cùng điều kiện **không sửa** bản đầu.
- Chỉ dòng cùng phiên, đã chốt mới được đóng băng kế hoạch (`FrozenSetup`).
- `forwardOutcome`: vào ở phiên **sau ngày ghi**, không lùi về ngày tín hiệu cũ.
- `transitions` / `signalChangeSummary`: so hai lượt cùng phiên bản và cấu hình để ra "mới vào nền", "trigger mới", "ticket hết hiệu lực"...
- `rankAudit`: chia 5 nhóm theo thứ hạng hoặc điểm; chỉ tính lượt đủ dữ liệu cho **mọi** mã, để mã thua không biến mất khỏi trung bình.
- `validateLedgerBackup`: kiểm toàn bộ file sao lưu trước khi ghi.

Thêm trường vào `Observation` phải cập nhật `validateLedgerBackup` và cân nhắc tăng `DESK_VERSION`.

## Kế hoạch phiên

- `next-session.ts`: `freezeSetup` chỉ khi có ticket còn hiệu lực và quyết định đang chờ hoặc mua. `reviewNext` chấm đúng phiên kế của VNINDEX; đổi nguồn giá, thiếu phiên, ghi sau khi phiên kế bắt đầu đều trả nhãn lỗi.
- `session-plan.ts`, `session-plan-review.ts`, `session-plan-cohorts.ts`: đóng băng kế hoạch cả lượt, chấm lại, so nhóm.

## Cảnh báo và cập nhật giá

- `alertSuggestions`: loại `ZONE`, `INVALID`, `CHASE`, `TARGET`; chỉ phát khi có lần giá trước trong cùng phiên. Chạm vùng **không** phải xác nhận mua.
- Tự cập nhật mỗi 5 phút khi bật (`setInterval` 300 giây); `shouldPoll` giới hạn theo giờ giao dịch và tab đang hiện. Tắt ở Demo.

## Đọc thị trường trong Desk

- `engine.health`: % mã trên MA20/MA50, số tăng giảm, trạng thái.
- `market-health.ts`: độ rộng, đỉnh đáy mới, phá đỉnh thất bại.
- `cycle.ts` → `inferCycle`: suy một trong 5 pha (Thu hẹp, Tạo đáy, Phục hồi, Mở rộng, Chậm lại) kèm ngành gợi ý; thiếu đồng thuận thì "chờ". Đây là gợi ý tham khảo, câu chữ ngành và tài sản được viết cứng trong code.
- `activity.ts`: khối lượng bất thường (mặc định cao ≥ 1,8×, cạn ≤ 0,5×, giá ±3%); ngưỡng chỉ để lọc hiển thị.

## Kế hoạch phiên đóng băng (`session-plan.ts`)

Lưu trong IndexedDB `tplus-frozen-session-plans`. Mỗi bản gồm cả bảng xếp hạng đầy đủ lúc đó (không chỉ 5 mã được chọn) để chấm không bị chọn lọc.

- Khóa định danh: ngày, mode, rổ, cấu hình (bỏ `watchlist` và `alphaTrend`), phiên bản luật `SHORTLIST-1@<phiên bản app>`.
- Mỗi dòng ghi: hạng, ưu tiên, nhánh theo dõi (`PREPARING`, `HEATING`, `WAIT_TICKET`), giá đóng, quyết định Scanner và các gate, vé gốc và vé cuối.
- `captureTiming`: ghi trước hay sau khi phiên kế mở. Bản ghi sau giờ mở không được tính như dự báo.
