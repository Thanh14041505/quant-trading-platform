# Finlens / T+ Lab v1.79.0 · Phân kỳ sớm
Ngày 04/12/2026 · Đối chiếu `main@54fe8cb` (v1.78.0)

## Cách dùng sau phiên

- Mở **Khuyến nghị tổng hợp → Phân kỳ**. Chọn khung D/W/M, loại dương/âm thường hoặc ẩn, chỉ báo RSI/MACD/MFI/CMF và trạng thái. **Chờ xác nhận** gom các cặp còn thiếu nến phải. Bấm mã để xem giá, chỉ báo ở hai pivot, ngày phát hiện, ngưỡng phản ứng và mốc vô hiệu.
- Trong **T+ Scanner → Bảng Scanner**, bấm **Phân kỳ sớm D** để lọc nhanh. Bộ lọc độc lập D/W/M cho phép chọn thêm loại và giai đoạn. Bật **Phân kỳ sớm và xác nhận** trên đồ thị để xem chấm rỗng ở nến phát hiện và dấu ✓ ở nến xác nhận. Mốc tuần hoặc tháng rút ngắn dùng phiên ngày đầu tiên mà app có thể biết kỳ đó đã đóng.

## Quy tắc và lý do thay đổi

Scanner cũ ghi **PK RSI** nhưng hiển thị S6 RSI Composite, vốn cần 5 nến phải. Bộ phân kỳ RSI14/MACD line/MFI14/CMF20 trong phần kỹ thuật độc lập cần 3 nến phải. Bộ lọc kích hoạt giao dịch còn xét phản ứng ở chính phiên xác nhận. Phiên tạo pivot, phiên app thấy cặp phân kỳ và phiên có ticket có thể khác nhau.

- **Sớm · đã phản ứng** xuất hiện sau một hoặc hai nến phải nếu cặp A–B đạt ngưỡng phân kỳ hiện hành. Giá đóng và chỉ báo phải đi đúng hướng so với nến trước và vượt mức nhiễu so với B. Mức giá là giá đóng tại B cộng hoặc trừ max(0,10% giá đóng B, 0,10 × ATR14 ở B). Mức chỉ báo là 1 điểm RSI/MFI, 0,025 × ATR với MACD hoặc 0,01 với CMF.
- **Đang hình thành** xuất hiện sau hai nến phải nếu cùng cặp A–B đạt chuẩn và giá hoặc chỉ báo còn thiếu phản ứng. Phiên thứ ba có thể xác nhận cặp pivot hoặc làm nó vô hiệu. Trước hoặc tại phiên xác nhận, râu chạm lại B làm mất pivot. Sau xác nhận, giá đóng xuyên B làm vô hiệu. Cửa sổ theo dõi kết thúc khi quá ba nến sau xác nhận.
- Cả hai dùng dữ liệu OHLCV đã đóng tại thời điểm tải. Ngưỡng DIV-STRICT-1, RSI Composite S6 và điều kiện mua/thăm dò/backtest tiếp tục đọc sự kiện xác nhận theo quy tắc riêng. Dấu ✓ trên chart giờ cũng đọc chuỗi nến đã đóng.

## Replay OHLCV thật

Dữ liệu VNDirect tải sau phiên 03/12 và 04/12/2026. Cắt OHLCV từng phiên để tái lập bằng chứng app có thể biết tại lúc đóng cửa. Các snapshot lịch sử dùng dữ liệu đã tải lại và giá điều chỉnh, vì vậy không thay thế dữ liệu được lưu đúng ngày trong vận hành thật. Giờ tải phiên 04/12 khoảng 20:26 ICT.

| Mã và cặp | V1.79 thấy từ | Bộ 3/3 xác nhận | Cách đọc |
| --- | --- | --- | --- |
| FPT RSI/CMF · đáy 23/11 | 26/11 · đang hình thành | 27/11 | Giá đóng 43,50 nghìn, còn dưới 45,97 nghìn là ngưỡng phản ứng theo quy tắc. Pivot 43,06 nghìn. Cột Composite cũ hiện ngày 01/12. |
| FPT MFI · đáy 03/11 | 04/11 · đã phản ứng | 06/11 | Sớm hơn xác nhận hai phiên. Ngày phát hiện giá đã tăng 6,94% và chart cần được đối chiếu với vùng vào. |
| CMG RSI/MACD/MFI/CMF · đáy 09/11 | 11/11 · đang hình thành | 12/11 | Cặp sau đó vô hiệu ngày 18/11. S6 cũ xuất hiện 16/11. |
| ELC MACD · đáy 04/11 | 05/11 · đã phản ứng | 09/11 | Sớm hai phiên giao dịch. MFI của cùng cặp chỉ xuất hiện ở trạng thái hình thành ngày 06/11. |

CMG và ELC trong nhịp cuối tháng 11 thiếu chất lượng phân kỳ theo ngưỡng hiện hành. Từ đáy 09/11 đến 23/11, CMG chỉ tăng khoảng 0,44 điểm RSI. Cặp MACD thiếu biên độ theo ATR, cả hai đáy MFI trên 25. ELC có RSI 34,11 → 36,12, thiếu cả độ sâu và độ chênh. Những nhịp tăng đầu tháng 12 của hai mã không xuất hiện như một phân kỳ dương mới.

Replay thêm 20 mã trong rổ mặc định, từ 15/06 đến 03/12/2026, gộp các chỉ báo cùng mã, loại và cặp A–B. Trong 59 cặp quan sát sớm, 45 xác nhận (28 sớm một phiên và 17 sớm hai phiên), 13 vô hiệu trước xác nhận, 1 còn chờ. Nhóm đã phản ứng có 28 xác nhận, 4 vô hiệu và 1 còn chờ. Nhóm đang hình thành có 17 xác nhận và 9 vô hiệu. Trung vị biến động giá đóng từ khi phát hiện đến khi xác nhận của 31 cặp dương xác nhận là 0,00%.

## Kiểm tra và vòng tiếp theo

- Test tự động bao phủ 16 tổ hợp chỉ báo/loại, dữ liệu từng tiền tố, nến chưa chốt, kỳ tuần/tháng rút ngắn, vô hiệu, hết hạn và luồng worker.
- Kiểm tra Chrome với snapshot dựng lại từ VNDirect. FPT chuyển từ hình thành ở 26/11 sang xác nhận ở 27/11 trong Radar, và xem được hai pivot, ngưỡng giá và điểm phát hiện trên chart. Radar hiện CMG hình thành ngày 11/11 và ELC đã phản ứng ngày 05/11.
- Câu hỏi tiếp theo là bao nhiêu cặp có điểm vào thực sự sau phí và theo thời điểm hàng về. Đo trên cả rổ có đủ thanh khoản, kể cả cặp vô hiệu, so với bộ xác nhận 3/3 trong cùng phiên thị trường. Tách kết quả theo giai đoạn và giá đã đi xa bao nhiêu lúc báo.
