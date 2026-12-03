# T+ Lab v1.54.0 — Khôi phục lượt tải giá thiếu mã

Trong T+ Scanner, sau khi dừng quét hoặc khi API thiếu mã, bấm **Tải lại phần còn thiếu**. Trong cùng lần mở app, cùng ngày, danh sách và độ dài lịch sử, app giữ các chuỗi giá đã tải và chỉ yêu cầu những mã còn trống, kể cả VNINDEX nếu thiếu. Bấm Quét để làm mới toàn danh sách. Bản demo và dữ liệu vừa nhập hoặc khôi phục dùng luồng quét mới.

Trạng thái Scanner ghi riêng lỗi tải giá, lỗi phân tích và số mã có lịch sử ngắn hơn yêu cầu. Mã có chuỗi giá hợp lệ nhưng ngắn vẫn được tính là đã tải. Lỗi cho từng mã được xóa sau khi tải bù thành công. Thời điểm tải và ngày giá của các mã được giữ lại để có thể đối chiếu khi các nguồn trả về khác phiên.

API đầu vào được kiểm tra trước khi đưa giá vào bộ nhớ đệm và worker. Phản hồi thiếu mã hoặc OHLCV sai cấu trúc được ghi lỗi riêng cho mã tương ứng. Phía server từ chối trang VNDirect có trường code khác mã yêu cầu và sử dụng cơ chế nguồn dự phòng hiện có.

## Kiểm chứng

Chạy `node --import tsx scripts/audit-market-http.mjs` từ thư mục dự án. Bài kiểm chứng dùng client tải giá, HTTP local và marketHandler của app với dữ liệu nguồn giả lập. Trên danh sách 352 mã và VNINDEX, lượt đầu có 89 request. Mô phỏng FPT lỗi cả hai nguồn và VCB chỉ có 100/400 nến. Lượt tiếp theo chỉ gọi FPT, nhận đủ 352 mã và VNINDEX, giữ chuỗi ngắn của VCB. Thử nghiệm này đo luồng tải và khôi phục, chưa đo thời gian xử lý toàn bộ giao diện.

Trình duyệt thử nghiệm báo 404 khi mở máy chủ local. Truy cập trực tiếp Finfo từ môi trường chạy bị timeout. Kiểm thử giao diện đầu cuối và xác nhận dữ liệu toàn thị trường từ nguồn trực tuyến vẫn còn mở.
