# T+ Lab v1.104 · Chuẩn bị phiên kế tiếp

## Tổng quan

- **Lọc GTGD TB20** nằm ngay dưới phần diễn giải Amihud. Mặc định từ 5 tỷ đồng, tính cả ngày chốt, dùng chung với Bảng giá RVOL20 và bản đồ. Lọc trước khi tìm mã, xếp và giới hạn số dòng. Khi bật, loại mã thiếu TB20. Khi tắt, vẫn cần đủ dữ liệu tính Amihud. Phân vị và thứ tự khuyến nghị dùng rổ gốc để tránh thay đổi chiến thuật khi xem bảng. [Công thức Amihud và tâm lý](RELEASE-v1.103.md).
- **Thời gian thoát** bằng giá trị vị thế chia cho GTGD TB20 nhân tỷ lệ tham gia ở mẫu số, làm tròn lên. Ví dụ 300 triệu / (5 tỷ × 2%) = 3 phiên. Khi GTGD giảm một nửa cần 6 phiên. Mô hình giả định có thể bán đều sau khi cổ phiếu được phép giao dịch. Giá trị vị thế và tỷ lệ ở đây chỉ dùng cho bảng so sánh.
- **So với phiên trước** đọc bản chốt đầu tiên của phiên VNINDEX liền trước đã lưu tại trình duyệt với cùng rổ và cấu hình. Cần ít nhất 70% rổ có kết quả chung. Mã thiếu giá hoặc bị chặn do dữ liệu được bỏ qua. Độ rộng chỉ tính trên các mã đủ MA50 ở cả hai ngày. Nhấn dòng để xem biểu đồ.
- **Ghim điều kiện** trên thẻ T+ hoặc Hold lưu vùng và mốc xem lại tại ngày ghim. Về vùng cần giá đóng từ ngoài vào trong. Kiểm định cần phiên trước đóng trên vùng, giá thấp nhất chạm biên trên và đóng giữ biên dưới. Đóng xuyên mốc xem lại được ưu tiên. Thông báo tiền mặt cần chạy Quét cổ tức và có ngày công bố sau ngày ghim. Cảnh báo hiện trong ứng dụng theo phiên đã chốt, không chạy nền khi đóng trình duyệt. Ghim lại cùng mã, kỳ hạn và điều kiện để cập nhật mốc.
- **Ước tính từng lệnh** nhận từng dòng như `SSI,1000` trong tab hiện tại. Các mã phải thuộc rổ có giá. Vốn tham chiếu gồm cả giá trị vị thế đang giữ. Ước tính tiền khả dụng bằng vốn trừ giá trị các mã đã nhập, chưa tính tiền chờ về, margin hoặc lệnh đang treo. Mỗi ứng viên được tính riêng, theo giá chốt, phí và trượt giá trong cài đặt. Lấy mức thấp nhất theo tiền còn lại, ngân sách rủi ro, trần mã, trần ngành, tỷ lệ tham gia và số CP cho phép của kế hoạch. Làm tròn xuống lô 100. Thăm dò dùng tối đa nửa ngân sách rủi ro. So lỗ tại SL với kịch bản bán thấp hơn SL 3%. Giới hạn ngành 40% và tỷ lệ tham gia 1% là mặc định có thể đổi.

## So sánh hai cách chọn mã

**Khuyến nghị tổng hợp → Sổ forward** lưu lần ghi đủ điều kiện đầu tiên theo phiên, rổ và cấu hình từ v1.104. **Strategy Lab → Kiểm định → Replay ticket T+** dùng dữ liệu tại ngày mô phỏng và giữ nguyên ranh giới từng tập thời gian. Replay dùng giá × khối lượng, vì GTGD khớp tải hôm nay có thể chưa được biết tại ngày đó. Sổ cũ vẫn chấm từng lệnh.

Cả hai cách xét toàn bộ mã đủ điều kiện mua hoặc thăm dò trước giới hạn 12 dòng. Một bên lấy hai điểm cao nhất, bên kia xếp ưu tiên Amihud rồi điểm. Cần đủ bằng chứng ghi lại tất cả lệnh đã phát. Mỗi suất có cùng giá trị giả định, cùng quy định khớp, phí và kỳ giữ. Chỉ đưa cặp vào thống kê khi cả hai bên đã đóng hoặc xác định không khớp. Không khớp tính 0% ròng. “Tệ nhất” là lệnh đóng có lợi suất thấp nhất. Cặp còn kẹt được đếm riêng. Đánh dấu **Chỉ dòng tiền yếu** để xét tỷ lệ GTGD 5/20 dưới 0,8.

Đọc số cặp có danh sách khác nhau trước khi so kết quả. Một phiên chỉ có một ứng viên sẽ cho cùng kết quả. Nhiều phiên liên tiếp có thể lặp mã. Đây là đánh giá từng suất, chưa mô phỏng tài khoản chung vốn hay tác động của quy mô lệnh.

## Sức khỏe thị trường và vĩ mô

Trong Tổng quan và T+ Scanner, mở **Lịch sử chuyển pha** để xem 20 hoặc 60 phiên. Bấm từng cột để xem căn cứ tại ngày đó. Dùng rổ hiện tại và ít nhất 200 nến chỉ số, mỗi điểm chỉ lấy nến đến ngày xem. Màu xám biểu thị chưa rõ pha.

**Lan tỏa ngành** dùng RS20 bình quân so VNINDEX và thay đổi tỷ trọng GTGD giữa hai cụm 5 phiên liền nhau trên cùng mẫu. Khi cả hai dương, ngành có ít nhất 3 mã và phủ 70%, kiểm tra mức đóng góp vào tổng lợi suất dương của ngành. Một mã chiếm trên 50% được gắn nhãn tập trung. Nếu đóng góp phân tán và ít nhất một nửa trên MA50 thì gắn nhãn lan tỏa. Xem thêm Tác động VN-Index để đối chiếu ảnh hưởng của vốn hóa.

**Fundamental & Hold → Chu kỳ & tích sản → Vĩ mô & nguồn** cho nhập từng kỳ hoặc nối tệp JSON. Cần tên nguồn hoặc URL, ngày cuối kỳ, giá trị, ngày công bố. Bản sửa giữ nguyên kỳ và dùng ngày công bố mới. Hệ thống từ chối hai giá trị hoặc nguồn khác nhau cùng khóa. Tra cứu tại ngày trước bản sửa sẽ thấy số cũ. Số liệu do người dùng nhập, có kiểm tra hạn theo chuỗi.

## Hold và khả năng chi trả

Đọc tiền mặt 12 tháng / EPS TTM như một tỷ lệ gần đúng do cửa sổ quyền và kỳ báo cáo có thể lệch nhau. Khi tỷ lệ vượt 100%, EPS không dương, CFO/doanh thu TTM không dương ở doanh nghiệp phi tài chính hoặc có khoản đặc biệt trong 12 tháng, ứng viên mất ưu tiên gom cổ tức. Thẻ vẫn hiển thị căn cứ kỹ thuật, chất lượng và định giá. Thiếu chỉ tiêu hiển thị dấu gạch. Khoản đặc biệt dựa trên từ khóa trong ghi chú và cần đối chiếu công bố.

Trong **Cổ tức và tích sản**, mở lịch sự kiện một mã phi tài chính để nhập CFO, chi đầu tư và cổ tức thực trả ba năm theo BCTC. Tính tổng dòng tiền tự do chia tổng tiền thực trả, với chi đầu tư và tiền trả nhập dưới dạng số dương. Các ô nhập này tạm thời, phục vụ đối chiếu tại chỗ. Ngân hàng dùng nợ xấu và tỷ lệ bao phủ khi có dữ liệu.
