# T+ Lab v1.94 · Backtest toàn bộ Scanner và danh mục chung vốn

- Chạy lại Scanner từng phiên, cố định ticket, so sánh Scanner và bộ lọc T+ theo cấu hình đã chọn.
- Đọc lệnh khớp hoặc bị bỏ qua, đường vốn, số tiền chờ về, vị thế mở và đối chứng VNINDEX trong hai kịch bản chi phí.

## Chạy mô phỏng

1. Quét giá thật gồm VNINDEX và danh sách cần xét. Mở **Strategy Lab → Kiểm định tín hiệu và trọng số**. Có thể đi từ liên kết trong mục danh mục của Desk.
2. Chọn 1–400 mã, số phiên xét và lịch sử tối đa. Mỗi ngày cần tối thiểu 250 nến đã đóng để phân tích một mã. Chọn vài mã trước để kiểm tra tốc độ. Bộ quy tắc đầy đủ chạy trong worker, có thể mất nhiều phút. Khi hủy, kết quả hoàn tất trước đó vẫn còn.
3. Mở **Backtest toàn bộ Scanner**. Mặc định dùng quyết định Scanner gồm mua ngay và thăm dò. Có thể bỏ thăm dò hoặc chọn T+ để lấy quyết định đã qua Focus, bao gồm ticket cấu trúc khi được chọn. Muốn đối chiếu hai nguồn, xuất JSON từng lượt với cùng bản giá và tham số.
4. Nhập sàn và ngành nếu cần. Ví dụ `HPG,HOSE,Thép` và `HSG,HOSE,Thép` trên hai dòng. Để trống ngành sẽ giữ phân ngành từ ứng dụng. Các mã không rõ ngành dùng chung một hạn mức. Thiếu sàn thì bỏ kiểm tra biên độ riêng và vẫn xét phiên một giá trong kịch bản thận trọng.
5. Bấm **Backtest Scanner từng phiên** để tự đặt bước 1. Mở **Danh mục Scanner** trong kết quả. Đọc toàn kỳ hoặc tài khoản riêng của từng tập, chọn kịch bản, lọc nhật ký theo mã, xuất JSON. Nút **Chạy kiểm định** với bước 1 cũng dựng danh mục nếu rổ không quá 400 mã. Bước lớn hơn 1 chỉ dùng để nghiên cứu sau tín hiệu.

## Quy tắc và giới hạn

- Mỗi ngày cắt giá tại phiên đang xét rồi chạy lại Scanner và bộ Khuyến nghị. Chỉ xét tín hiệu có đủ bằng chứng, ticket hợp lệ và ít nhất một lô 100 cp. Giữ nguyên vùng giá, giá mua tối đa, SL, TP1, số lượng tối đa, tỷ lệ rủi ro và ngưỡng R:R đã biết. Cột điểm là điểm Scanner. Xếp giảm dần rồi theo mã nếu bằng nhau.
- Cùng chia sẻ tiền mặt, số vị thế, giới hạn rủi ro, tỷ trọng mã và ngành. Không vay và không mua thêm mã đã nắm ở đầu phiên. Kiểm tra tương quan trên 60 suất sinh lợi trước ngày khớp nếu đủ dữ liệu. Thiếu lịch sử tương quan thì bỏ phép kiểm tra này. Thăm dò dùng tối đa một nửa ngân sách rủi ro từng lệnh.
- Mua tại mở cửa phiên VNINDEX kế tiếp nếu nằm trong vùng ticket, đạt R:R sau phí và không vượt giới hạn gap. Không dời lệnh sang ngày có giá gần nhất. Khối lượng đặt dựa trên phiên trước. Dùng khối lượng phiên thực hiện để giới hạn khớp. Phần vốn dành cho lệnh không khớp và chỗ trống do bán hôm nay chỉ tái sử dụng từ phiên sau.
- Bán sớm nhất sau 3 phiên. SL chạm khi chưa được bán sẽ chờ đến phiên bán được, TP1 chỉ có hiệu lực khi được bán. Nếu cùng chạm trong một nến D1 ưu tiên SL. Quyết định SELL hoặc EXIT của đồng thuận ở cuối phiên và hết thời hạn giữ dẫn tới thoát ở mở cửa đủ điều kiện. Bán từng phần khi thanh khoản giới hạn, tiền về sau 2 phiên. Phí và thuế tính trên giá khớp. Kịch bản thận trọng nhân đôi trượt giá, xét phiên khóa và một giá.
- Mỗi tập 60/20/20 bắt đầu với vốn ban đầu, không chuyển lệnh hoặc vị thế từ tập trước. Toàn kỳ chạy liên tục. Mốc VNINDEX giả định mua tại mở cửa ngày bắt đầu tài khoản. Cả hai được đánh dấu theo giá cuối ngày. Vị thế mở còn tính vào tài sản, không vào tỷ lệ thắng. Thiếu giá thì giữ giá đánh dấu gần nhất và ghi lý do. Không giả định thanh lý ở phiên cuối. Do đó lợi suất có thể gồm lãi lỗ chưa thực hiện.
- Mô phỏng D1 không tái hiện thứ tự hàng đợi, giá từng bước, giờ thanh toán thực tế hay sổ lệnh. Sàn, ngành và rổ mã hiện tại có thể khác quá khứ. Giá có thể được điều chỉnh hồi tố. Không dùng số liệu chưa công bố ở quá khứ cho quyết định mua.

## Kiểm tra độc lập

Dùng `npm run audit:weights -- snapshot.json result.json 500 1 800` để chạy với phí mặc định, rổ mã theo `feeds`, nhãn `sectors`, sàn `exchanges` dạng ánh xạ mã tới HOSE, HNX hoặc UPCOM. Có thể thêm đối tượng `scanner` đủ các trường như `scannerDefaults` trong [scanner.ts](../src/portfolio/scanner.ts). Tên tệp kết quả phải mới.

Trong dữ liệu CLI, đọc `report.portfolio`. Bản JSON tải từ giao diện có `portfolio` ngay ở cấp ngoài. `decisions` giữ kết quả từng mã đủ lịch sử, `scans[].missing` ghi thiếu giá hoặc thiếu lịch sử. Mỗi phần tử `accounts` có giới hạn, lệnh mua đã xét, lý do bỏ qua, lần bán, vị thế mở và đường vốn từng phiên. `pending` đếm ticket cuối kỳ chưa có phiên thực hiện. Biểu đồ so với VNINDEX chỉ là đối chứng lý thuyết.

[Xem kiểm tra thực tế của cả bốn phiên bản](REVIEW-v1.91-1.94.md).
