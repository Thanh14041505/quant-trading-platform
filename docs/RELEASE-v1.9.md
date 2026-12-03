# v1.9 — Thăm dò tại hỗ trợ và phân kỳ dương D/W/M

## Phạm vi

Giữ bố cục T+ Scan, Market Map, snapshot và các module Hold/backtest. Không dùng dữ liệu giả để tạo mã mua; không thêm ngoại lệ cho KDH. Ảnh người dùng gửi chỉ có thanh filter, không có ticket/giá KDH để kiểm chứng mã này.

## Hai mức thực thi

- **Có thể mua:** toàn bộ lead/confirm và trigger của playbook đạt, giá trong entry, R:R ròng đến TP1 đạt `minRR` (mặc định 1.3), đủ lô và qua veto.
- **Thăm dò tại hỗ trợ:** một nhánh mới, mặc định bật bằng `allowEarlyProbe`. Chỉ PULLBACK / MA_BB / DG_RETEST thuận xu hướng; không áp dụng breakout, hồi ngược xu hướng hay đảo chiều. Tất cả lead phải đạt, thiếu tối đa một confirm, có trigger thường hoặc trigger thăm dò riêng. R:R tối thiểu = `max(1, min(minRR, probeMinRR))`; mặc định 1.0. Vẫn giữ nguyên entry/SL/TP.
- **Thăm dò hồi/đảo chiều:** vẫn cần bật `allowCountertrend`, giữ ngưỡng R:R mua đầy đủ. Không tự nới điều kiện nhóm rủi ro này.

Các ngưỡng mới là quy tắc thiết kế có thể kiểm chứng, chưa phải kết quả tối ưu/backtest. R:R thấp hơn làm giảm biên lợi nhuận so với rủi ro; giảm khối lượng chỉ giảm số tiền chịu rủi ro, không cải thiện kỳ vọng của chiến lược.

## Điều kiện giá của thăm dò hỗ trợ

- PULLBACK: giữ trên anchor EMA20/Kijun/VP gần giá, CMF20 ≥−0.03, không mất MA9 hai phiên hoặc có phân kỳ âm Composite. Giá không vượt midpoint entry; vẫn cần nến phục hồi của playbook.
- MA_BB: vẫn cần nền MA9 ≥4/5 phiên và BB ngày nén. Trigger sớm: giá ≥MA9×0.985, đóng ≥mở, vị trí đóng trong biên nến ≥55%, CMF20 ≥−0.03, chưa mất MA9 hai phiên/chưa có phân kỳ âm Composite. Giá không vượt midpoint entry. Điều này cho phép một nến giữ phần dưới dải MA9 trước khi CMF trở lại dương hoặc breakout đủ volume.
- DG_RETEST: vẫn cần test DG và đóng lại trên đường, có xác nhận dòng tiền/cạn cung. Giá không vượt `entryLow + 0.65×(entryHigh-entryLow)`. Với dải ±2% quanh DG chưa bị cản cắt bớt, tương đương tối đa khoảng +0.6% trên DG; cho phép reclaim nhỏ thay vì chỉ đúng giá DG. Không mất MA9 hai phiên hoặc có phân kỳ âm Composite.
- Mọi nhánh: dữ liệu/benchmark/thanh khoản hợp lệ, không phân phối, ticket long đúng thứ tự, chưa qua TP, chưa mua đuổi. Thăm dò có thể không xuất hiện nếu điều kiện không đạt.

## Vốn, giá mua tối đa và thị trường

`ticketPolicy` tính lại **đồng thời** khối lượng, ngân sách lỗ và giá mua tối đa. Thăm dò dùng 50% ngân sách rủi ro mỗi lệnh, không phải 50% tổng tài khoản. Giới hạn tỷ trọng và lô 100 cp giữ nguyên. Size dùng giá entry cao nhất để bảo thủ; không nới SL hoặc bỏ cản gần để tăng R:R.

Với b = 1+(phí mua+trượt giá)/100 và f = 1−(phí bán+thuế+trượt giá)/100:

`netRR(P) = (TP1×f − P×b) / (P×b − SL×f)`

`maxBuyPrice = f×(TP1 + requiredRR×SL) / ((1+requiredRR)×b)`

Ticket lưu `requiredRR`, `riskMultiplier`; playbook có `probeKind` EARLY_SUPPORT hoặc COUNTERTREND. Chi tiết và CSV thể hiện ngưỡng đang áp dụng, cùng các xác nhận chưa đạt. Không tự gia tăng sau một lệnh thăm dò; cần đánh giá lại giá và tổng rủi ro.

STRONG_BEAR chặn mọi mở mới ở cả engine và Focus. Trong BEAR, MA_BB/DG được phân loại ngược xu hướng và phải bật thăm dò ngược xu hướng; BREAKOUT/PULLBACK vẫn bị chặn. Focus không tự nâng WATCH/LOW_RR thành mua; chỉ công nhận nhánh hỗ trợ khi `decide` xác nhận lại chính sách. Giữ điểm ≥60, độ phủ ≥80 và GTGD20 ≥max(5 tỷ, Settings), tối đa 10 mã.

## Filter phân kỳ dương

Thêm `PK dương D`, `PK dương W`, `PK dương M` vào bộ lọc nâng cao, không thêm cột bảng.

- Ít nhất một RSI/MACD/MFI/CMF có phân kỳ dương thường **hoặc ẩn** gần nhất trong 10 nến của chính khung đó. Các chỉ báo được gộp trong cùng filter.
- Xét sự kiện mới nhất từng chỉ báo; âm mới hơn phủ quyết dương cũ của cùng chỉ báo. Nếu trùng nến xác nhận, ưu tiên âm. Chỉ báo khác vẫn có thể có dương độc lập; filter không khẳng định tất cả đồng thuận.
- Pivot cần 3 nến phải như engine hiện tại; không đặt tín hiệu ngược về ngày pivot. Tín hiệu quá hạn hoặc xác nhận ở tương lai bị loại.
- D loại nến hôm nay trước 16:00 Việt Nam. W/M tái sử dụng chính sách nến đóng của Hold; tuần/tháng rút ngắn do ngày nghỉ chỉ được xác nhận bằng dữ liệu kỳ kế tiếp khi chưa có lịch nghỉ đáng tin cậy. Không nhận xác nhận trên W/M còn hình thành.
- Filter là công cụ tìm mã, không phải quyền mở mua. Nến khung lớn có thể chứa tín hiệu từ nhiều tuần/tháng trước trong cửa sổ 10 nến; xem ngày xác nhận ở chi tiết.

## Kiểm tra và giới hạn

Test cho thăm dò R:R 1–1.3, sizing/cap sau phí, veto/thiếu lead/thiếu lô, trigger MA9 sớm, không áp dụng breakout/countertrend, DG reclaim, Focus dùng đúng ngưỡng, phân kỳ riêng D/W/M và loại nến chưa đóng. Giữ kiểm tra OCB không nhận ticket/TP cũ sau khi giá chạy xa.

Chưa có backtest hiệu quả riêng của nhánh EARLY_SUPPORT, chưa xác nhận giá/ticket KDH thực tế và chưa kiểm thử trình duyệt toàn bộ quy trình. Backtest kỹ thuật hiện có chưa tự trở thành backtest của nhánh mới này. Giá D1 là tham chiếu; SL không bảo đảm khớp đúng giá hoặc bán được trước khi cổ phiếu có thể giao dịch.

## Cập nhật local

Giải nén vào thư mục mới, chạy `npm ci` rồi `npm run dev`. Dùng đúng địa chỉ và port cũ để đọc snapshot IndexedDB đã lưu; hoặc tải JSON từ bản cũ và nạp vào bản mới. Cài đặt cũ được merge thêm hai trường mới, giữ danh sách mã và các ngưỡng hiện có. Settings thay đổi sẽ phân tích lại snapshot, không cần tải lại giá chỉ để thử chính sách; vẫn phải kiểm tra ngày dữ liệu trước khi giao dịch.
