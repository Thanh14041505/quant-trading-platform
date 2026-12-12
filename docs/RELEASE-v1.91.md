# T+ Lab v1.91 · Wyckoff và VSA theo từng phiên

- Trong Strategy Lab, đặt bước lấy mẫu bằng 1 để đọc thống kê chuyển pha A–E, Spring, Test, SOS, LPS và các nhánh phân phối.
- Lọc khối lượng ở ngày xác nhận, xem thời gian tới mốc kế tiếp, tỷ lệ vô hiệu và lợi suất sau phí.

Tại **Strategy Lab → Kiểm định tín hiệu và trọng số**, chạy bước 1 và chọn tập thời gian cùng kỳ 3/5/10/20/40 phiên. Mở **Wyckoff và VSA**. Bấm tên hàng để xem 50 lượt gần nhất hoặc xuất JSON để đọc tất cả trong `phases`.

- Phân pha lại trên từng lát giá đã đóng. Một pha chỉ ghi khi đủ bằng chứng. AR trễ hai phiên so với đỉnh/đáy phản ứng. Pha B có thể chuyển thẳng sang D. Tỷ lệ chuyển là số lượt tới pha tiếp theo chia số lượt đủ kỳ, gồm cả lượt bị vô hiệu hoặc hết hạn trong mẫu số.
- Mỗi chu kỳ gắn với mốc đầu tiên. Mất dấu chu kỳ trước khi có kết quả được tách khỏi mẫu cùng các ca thiếu giá. Không nối hai chu kỳ. Mốc VSA được ghép theo ngày phản ứng ban đầu, luôn theo dõi 5 phiên. Cột thời gian chờ chỉ lấy các lượt thành công.
- Bối cảnh tích lũy, phân phối hoặc chưa rõ hướng được giữ theo ngày ghi nhận. Lợi suất ròng từ mở cửa hôm sau đến đóng cửa cuối kỳ đo trên toàn bộ lượt đủ kỳ. Không giả định bán khống tại phân phối. Tách cửa sổ vượt ranh giới, chưa đáo hạn và thiếu dữ liệu. Một cổ phiếu có thể tạo nhiều mốc liên quan nhau.
