# Kiểm tra1.34.0

- Build TypeScript/Vite đạt;361/361 kiểm thử đạt,0 skip.11 test mới: POW thực tế, pivot phải3 nến, prefix và future mutation, tuổi10/cap, vô hiệu hóa close hai chiều không hồi sinh, chưa chốt D, khởi tạo8 nến, cùng nến chưa rõ thứ tự, worker/filter/UI SSR đồng bộ, empty state.
- Module pivots được tách nguyên hàm từ model, không đổi điều kiện tie/left/right. Đối chiếu với ZIP1.33.0 hash `34f91d04bb2a1db6ed2ea711a8bff42a67f31ad2ba3b9b07905cd534ad914c27` trên13 feed/cấu hình/clock giống nhau: **0 thay đổi** decision, primary, score, entry, SL, TP1/TP2.
- Dữ liệu nguồn thật đã có trong dự án,13 mã chọn, không gọi thêm API. Snapshot/rule đếm trước gate UI: swing lớn5 mã high/4 mã low; pivot ngắn6 high/12 low. Một mã có thể ở cả hai phía. Đây không phải universe352 trong app.
- Tại nguồn POW đã đóng26/10: high13.30 ngày30/09 xác nhận15/10, tuổi7; low12.05 ngày14/09 xác nhận30/09, tuổi18. High còn lọc gần đây, low là mốc cũ. Low ngắn12.10 xác nhận21/10 có tuổi3. Không lấy ảnh để dựng dữ liệu.
- Các trường `today` trong audit nghĩa tuổi0 ở phiên đã chốt cuối **từng feed**, không nhất thiết ngày hiện tại hoặc cùng ngày giữa các mã. UI hiển thị ngày nguồn và loại dữ liệu cũ mặc định.
- Tính mới13 TurnPack: 28.79ms. Stress352 lần trên chính13 lịch sử lặp vòng: 133.46ms. Chỉ là phép đo Node local phần awareness, **không** phải352 mã thật khác nhau, tổng thời gian scan, API hay Chrome. Không cộng chi phí này thành cam kết tốc độ.
- Mỗi pack lưu tối đa4 mốc; chỉ kiểm tra phá mốc cho những điểm cần trả về. Tái dùng OHLCV đã tải/worker phân tích, không thêm dependency hoặc nguồn dữ liệu.
- Còn cảnh báo main chunk>500kB. Chưa kiểm tra click/visual Chrome. SSR, TypeScript, quy tắc và audit đạt không thay thế kiểm tra trình duyệt.
- Không kiểm định lợi nhuận từ mốc: đây là thông tin cấu trúc, không là chiến thuật hoàn chỉnh.8% có độ trễ và có thể bỏ chuyển động nhỏ, pivot3/3 nhạy nhiễu hơn. Nến D không biết đường đi intraday; source điều chỉnh hồi tố có thể làm kết quả pivot thay đổi khi giá lịch sử thay đổi.

Kiểm tra local: quét/phân tích lại; chọn4 bộ lọc nâng cao và tab mới; đổi8%/3-3, tuổi0/10, sort GTGD, xem mốc đã phá, thêm watchlist; vào POW kiểm tra ngày/giá và tooltip vàng. Mọi mốc phải có ngày tạo và ngày xác nhận riêng.
