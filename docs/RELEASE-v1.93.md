# T+ Lab v1.93 · Đánh giá chiến thuật theo Market Regime

- So từng quy tắc D và nhóm tín hiệu ở năm trạng thái VNINDEX tại lúc kích hoạt.
- Đối chiếu ba tập thời gian, chi phí tăng, số kỳ không chồng lấn và độ phủ từng nhóm.

**Strategy Lab → Kiểm định tín hiệu và trọng số → Chiến thuật theo Market Regime**. Chọn kỳ và tập thời gian, lọc thị trường rồi bấm tên chiến thuật. Bảng đầu xếp theo số lượt đủ kỳ. Hai bảng dưới giữ cùng chiến thuật để so các giai đoạn và các trạng thái.

Từng ngày lấy mẫu chạy lại quy tắc D của Scanner, chỉ ghi kích hoạt đủ điều kiện và đã biết ở ngày đó. Dùng trạng thái từ giá VNINDEX đã đóng tại ngày tín hiệu, không dùng trạng thái ngày thoát. Mỗi mã, ngày và quy tắc chỉ có một lượt. Nếu nhiều quy tắc cùng kích hoạt, chúng chia sẻ một kết quả giá. Xem `regimeSignals` trong JSON.

Tổng mẫu tách riêng cửa sổ qua tập, chưa đủ kỳ và thiếu phiên. Rổ đồng vốn lấy trung bình các mã cùng ngày, bỏ ngày có kết quả khuyết rồi chọn kỳ không chồng nhau theo thứ tự thời gian. Dấu sao nhắc mẫu dưới 30 lượt, dưới 3 mã hoặc dưới 5 kỳ rời. Đây là cảnh báo thực hành. Kiểm tra trên dữ liệu mới trước khi thay đổi quy tắc.
