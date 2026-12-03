# T+ Lab1.30.0 — kết luận sau scan và kế hoạch phiên tới

## Chạy

```powershell
npm ci
npm run dev -- --port 8081
```

Mở `http://localhost:8081/#scanner-summary`. Giữ cùng origin/port để dùng dữ liệu và nhật ký đã lưu. Không cần xóa cache giá hoặc dữ liệu trình duyệt. Vẫn nên xuất snapshot và backup nhật ký trước khi nâng cấp.

## Luồng mới

T+ Scanner có5 tab:

| Tab | Mục đích |
|---|---|
| Kết luận & phiên tới | Trả lời có nên cân nhắc mở mới, còn thiếu gì, mã nào cần canh và mốc nào làm luận điểm đổi. Đây là tab mặc định. |
| Bảng Scanner | Giữ nguyên bảng, filter, sort GTGD, CSV, nút backtest và chart chi tiết. |
| Market Health | Độ rộng trong mẫu, breakout/failure, ngành và thống kê strategy/regime có sẵn. |
| Biến động mã | Toàn danh sách chọn: cải thiện, suy yếu, trái chiều, ít đổi và thiếu dữ liệu; có trước/sau. |
| Giá & volume | Công cụ theo dõi sự kiện OHLCV ít dùng, tách khỏi Bàn giao dịch. |

URL tương ứng: `#scanner-summary`, `#scanner-list`, `#scanner-health`, `#scanner-changes`, `#scanner-activity`. Không chuyển sang Bàn giao dịch mới đọc được các công cụ thị trường. Nếu đang ở bảng lúc scan xong, có nút mở kết luận; không ép chuyển tab khi người dùng đang đọc bảng.

Bàn giao dịch giữ nhật ký, kiểm định hạng, vốn/risk, theo dõi trong phiên, backtest portfolio, replay, lịch sự kiện và cảnh báo. Tab Phiên tới cũ dẫn về kết luận mới; không giữ hai bộ khuyến nghị khác nhau. Không xây Trung tâm chất lượng dữ liệu.

## Kết luận sau scan

Đây là **chính sách tham khảo cho việc mở lệnh T+ mới**, không phải chiến thuật phân bổ vốn đã backtest hay tỷ lệ tiền mặt tối ưu. Không biết đầy đủ danh mục và mục tiêu dài hạn của người dùng nên không suy từ Scanner thành lệnh bán hết cổ phiếu/ETF đang nắm.

Thứ tự quyết định:

1. Đang tải/tính: chờ hoàn tất. Không tính lại phân tích thị trường nặng ở mỗi batch đang chạy.
2. Phân tích dưới80% universe, thiếu benchmark/regime, hoặc MA50 dưới10 mã / phủ dưới70%: chưa đủ phạm vi kết luận chung. Vẫn xem được từng mã.
3. Snapshot quá3 ngày lịch: yêu cầu quét lại; không biến cache cũ thành giá hôm nay. Ngày tính theo VN, không cộng thêm giờ để coi thứ Sáu là quá cũ vào tối thứ Hai.
4. Có nến cuối tải trước16h: kết luận tạm thời, hiển thị ngày giá nguồn và ngày bối cảnh đã chốt riêng. Dữ liệu tải15h không tự thành EOD lúc mở app21h; cần tải lại nguồn. Giữ quy tắc availability hiện có.
5. Phòng thủ nếu STRONG_BEAR, hoặc MA50≤30%, biến đổi MA50 cùng mẫu5 phiên âm, số low mới20 nhiều hơn high mới20: ưu tiên giữ tiền dự kiến mở mới, quản trị mã đang giữ riêng.
6. Không có BUY/PROBE: chờ entry; không tự kết luận thị trường xấu. Nếu độ rộng tăng, diễn đạt rõ bối cảnh cải thiện nhưng ticket tại giá hiện tại chưa đạt.
7. Có cơ hội nhưng chỉ PROBE, hoặc BEAR, MA50<50%, breakout failure≥50% với ít nhất10 sự kiện đã đủ kỳ, hoặc chỉ số tăng mà MA50 không cải thiện và mức tham gia còn dưới60%: chọn lọc, chưa tăng ngân sách risk.
8. Các trường hợp còn lại có BUY: có thể xem xét mở mới chọn lọc; vẫn kiểm tra giá thực tế/cap/SL/phí/vốn chung.

Hiện rõ regime, mẫu số MA20/50, delta MA50 cùng mẫu5 phiên, failure chỉ trên event đủ kỳ và số quyết định từng nhóm. Không tạo thêm “điểm sức khỏe tổng hợp” hoặc xác suất. Các ngưỡng là quyết định thiết kế có thể kiểm nghiệm sau này, không lấy nghiên cứu Mỹ để suy ra ngưỡng sinh lời ở VN.

Tham khảo [StockCharts — Percent Above Moving Average](https://chartschool.stockcharts.com/table-of-contents/market-indicators/percent-above-moving-average): phần trăm trên MA phản ánh mức tham gia bên trong tập mã. App chỉ gọi là **độ rộng trong mẫu đang theo dõi**, không toàn thị trường; thông tin này không tự là lệnh mua/bán.

## Danh sách canh phiên tới

Xét toàn bộ analyses, không chỉ các dòng còn hiển thị sau filter. Mỗi mã tối đa một luận điểm; không ép phải có10 mã.

- Giá/volume/lịch sử gốc phải qua bộ lọc và cùng phiên nguồn VNINDEX; quá cũ bị loại.
- Ticket cần còn hiệu lực, cap = min(entryHigh,maxBuyPrice) ≥entryLow, giá trên SL và dưới TP1. Ý tưởng cách vùng khả thi quá5% chưa được coi là gần phiên tới.
- Không nhận playbook bị supply/divergence/data veto. Có thể giữ ý tưởng bị chặn riêng bởi thị trường để theo dõi, nhưng gắn **chờ thị trường ổn định**, không cho BUY.
- Bộ chuẩn bị từ SMART_WATCH có thể xuất hiện dù chưa có ticket, nhưng hiển thị không có vùng entry/TP được cấp. Nếu đã xuyên SL của chuẩn bị trong nến mới thì loại.
- Các nhóm: đủ điều kiện riêng, canh giá về vùng, chờ xác nhận, nền đang chuẩn bị, chờ thị trường, ngược xu hướng đang tắt. Không tự bật thăm dò.
- Thứ tự: nhóm thực thi/chuẩn bị → khoảng cách tuyệt đối tới cap → GTGD20 → mã. Không lấy checklist score cao bù thiếu vùng hoặc tự gán win probability.
- Từng mã có lý do, điều kiện xác nhận, phủ định, ngày luận điểm, vùng canh nếu có và nút thêm theo dõi. Danh sách theo dõi chung tối đa20 mã, thêm vào danh sách cũ thay vì ghi đè im lặng; không đặt lệnh.

Không có BUY vẫn có thể có ý tưởng để canh. Nếu không có cả cấu trúc hợp lệ, bảng nói rõ và dẫn tới biến động mã, không lấy đại top score để lấp chỗ trống.

## Biến động mã — ba nguồn không trộn lẫn

| Nguồn | Cách tính | Ý nghĩa |
|---|---|---|
| Giá & cấu trúc | Hai phiên đã chốt mới nhất theo benchmark; giá, SMA20/50, CMF20, RVOL so20 phiên TRƯỚC | Có thể xem ngay từ OHLCV đã tải; chưa có quyết định Scanner quá khứ. |
| Quyết định Scanner — tái dựng | Chạy chính `analyze` trên hai prefix ngày bằng replay clock, cùng Settings, mọi mã trong scope | Nghiên cứu quá khứ từ dữ liệu đang có/đã điều chỉnh; không gọi là nhật ký thật hay vintage PIT. |
| Nhật ký quan sát thật | Hai ngày CLOSED đã lưu, cùng DESK_VERSION/cấu hình/mode; có thể có mã thiếu, giữ DATA riêng | Trạng thái thực sự đã ghi. Không tạo quan sát trước ngày cài app hoặc so cấu hình khác như biến động thị trường. |

Mỗi mã giữ giá/điểm/quyết định trước-sau, lý do, trigger, trạng thái MA, cap và SL nếu có. Các hướng có thể là trái chiều; volume cao đơn lẻ không xác định cầu/cung.

Các sự kiện ưu tiên đọc: quyền mở mua/vi phạm SL (mức5), MA50/leading suy yếu/phân phối proxy (4), MA20/trigger mới (3), giá±3%/CMF đổi dấu/volume vượt1.8× (2), đổi điểm ít nhất10 (1). Dùng mức cao nhất, không cộng nhiều chỉ báo tương quan thành điểm đầu tư. Sau đó sort độ đổi điểm, giá và GTGD; thứ tự đọc không là dự báo. Điểm khác playbook chỉ được hiển thị thay đổi thang, không tự gọi cải thiện. Trigger một phiên hết điều kiện không tự gọi phân phối; giá qua TP hoặc quá entry không tự gọi suy yếu.

Toàn bộ scope đều có dòng hoặc lỗi DATA; không giới hạn top20. Phân trang40 để dễ đọc. Tái dựng dùng một worker, một symbol đang xử lý, benchmark cấu hình một lần, trả hai bản đọc gọn, progress, terminate để cancel, checkpoint/cache. Cache gồm engine, cặp ngày, Settings và fingerprint toàn bộ OHLCV/source/availability; sửa dữ liệu giữa chuỗi cũng đổi key. Tải cache chưa hoàn tất luôn ghi rõ partial; chạy lại hiện tính từ đầu, chưa resume từng mã.

## File tích hợp

- `src/workspace/session-brief.ts`: chính sách sau scan và shortlist có điều kiện, không sửa `decide()`.
- `src/workspace/SessionBrief.tsx`: kết luận, bằng chứng và thẻ phiên tới.
- `src/workspace/ScanWorkspace.tsx`, `workspace.css`: navigation và danh sách theo dõi dùng chung.
- `src/workspace/changes.ts`, `ChangesPanel.tsx`, `changes.worker.ts`: ba nguồn so sánh, worker/cache và UI toàn scope.
- `src/App.tsx`: giữ Scanner cũ làm tab Bảng Scanner; mặc định mở kết luận.
- `src/desk/Desk.tsx`: chuyển các công cụ thị trường ra ngoài, giữ các chức năng tài khoản/journal.
- `src/desk/market-health.ts`, `src/quant/dates.ts`: tìm đúng phiên bằng binary search, tránh format hàng triệu ngày; tránh gọi độ rộng100% không tăng tiếp là hồi hẹp.
- `tests/workspace.test.tsx`, `scripts/audit-workspace.ts`: kiểm thử và audit, có Node transport chạy chính browser worker.

Không đổi engine BUY/PROBE, S1–S6, WD-1, thresholds ticket hoặc quyền opt-in. Vì logic Scanner không đổi nên vẫn DESK-3/SMART-2.1; comparison cache riêng CHANGE-1. Không thêm dependency hay endpoint/API.
