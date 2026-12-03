# T+ Lab v1.51.0 — VSA test cung tại hỗ trợ

Trong T+ Scanner, mở Bộ lọc tự động, chọn khung Ngày D rồi chọn VSA · test cung tại hỗ trợ. Bảng giải thích cho biết ngày, biên nến, RVOL, mốc đang theo dõi và trạng thái chuẩn bị hoặc kích hoạt. Bấm Test đúng rule để mở Strategy Lab. Trong Replay, chọn mã và phiên để kiểm tra lại bằng nến đã đóng.

## Cách app xác định tín hiệu

- Chuẩn bị khi low thấp hơn low hôm trước và nằm ở hoặc dưới mức 101% của đáy thấp nhất 10 phiên trước, đồng thời đóng cửa giữ được đáy tham chiếu. Biên high−low và khối lượng mỗi thứ tối đa bằng 80% trung bình 20 phiên trước. Giá đóng ở ít nhất 60% biên tính từ đáy. Cần 20 phiên trước có khối lượng dương.
- Kích hoạt ở lần đóng vượt đỉnh nến test đầu tiên trong ba phiên sau. Nến xác nhận phải xanh, đóng cao hơn phiên trước, đóng từ 65% biên trở lên và RVOL ít nhất 1,2. RVOL dùng 20 phiên trước nến đang xét. Chạm đáy test, phiên trung gian không có giao dịch hoặc đã đóng vượt đỉnh mà thiếu xác nhận đều hủy lần test đó. Nếu có nhiều lần test hợp lệ, dùng lần gần nhất.
- Anchor là đỉnh nến test, SL tín hiệu là đáy nến test. Strategy Lab mô phỏng vào từ open phiên sau và có tín hiệu thoát khi đóng dưới đáy 10 phiên trước. Phí, trượt giá, SL và giới hạn giữ lệnh theo cấu hình mô phỏng. Scanner đưa trigger vào playbook giá–volume rồi kiểm tra vùng giá, rủi ro và các điều kiện ticket.
- Đây là một giả thuyết VSA long trên OHLCV. Dữ liệu giá–volume chỉ gợi ý áp lực cung tại hỗ trợ. Những ngưỡng cụ thể trên là lựa chọn của app.

## Hồ sơ và kiểm tra

Rule mới chỉ dùng khung D. Hồ sơ chuyển từ 64 lên 65 tổ hợp, mang phiên bản engine SMART-2.7. Sau khi nâng cấp, chạy lại Hồ sơ chiến thuật từng mã trong Strategy Lab để so sánh đủ 65 tổ hợp.

Trên 12 mã của provider-sample, có 192 nến đạt điều kiện chuẩn bị, 12 trigger qua bộ lọc đủ điều kiện lịch sử và 5 lệnh đóng ở kỳ kiểm tra. Số lệnh đóng khác số trigger do cửa sổ mẫu và cơ chế mô phỏng. Mẫu này còn quá nhỏ để đánh giá hiệu quả giao dịch.

Replay VSC ngày 04/01/2024 có trigger từ nến test 03/01. Giá điều chỉnh trong mẫu cho đỉnh test khoảng 14.234, đáy khoảng 14.039 và RVOL phiên xác nhận 5,02 lần. Ngày Replay dùng để kiểm tra logic và các mốc cố định trên cùng bộ giá đã lưu.
