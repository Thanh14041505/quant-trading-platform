# Finlens v1.135.0 · Kế hoạch đầu tư cuối phiên

## Một lượt quét trong Tổng quan

Chọn **Chuẩn bị cuối phiên** để chạy Scanner và lập revision T+ từ cùng kết quả. Nút tiếp tục dùng lại phần giá hợp lệ đã tải khi còn mã thiếu. Tiến độ tải giá, trạng thái phân tích, lỗi nguồn và độ phủ sàn/phiên nằm trong **Độ phủ và lỗi dữ liệu**. Sàn đến từ hồ sơ công ty có thông tin nguồn. Khi thiếu, mã được giữ trong nhóm chưa rõ sàn. Dữ liệu ngày chưa xác nhận đóng phiên và phiên cũ được ghi riêng trên giao diện.

Theo dõi điểm và lý do phân loại VNINDEX, độ rộng, exposure và dòng tiền. Bảng giá nhận bộ lọc ngành và thứ hạng tương đối 20 phiên so rổ quét. Dòng tiền ngoại, tự doanh, GTGD và chỉ báo dựa trên giá–khối lượng tiếp tục dùng các bảng nguồn riêng. Bộ lọc ngành, thứ tự sắp xếp, tab kỳ hạn và màn kế hoạch được lưu theo trình duyệt.

## Bổ sung dữ liệu và đọc kế hoạch

- **Bổ sung cơ bản, cổ tức và giao dịch** nhận danh sách mã thuộc rổ hiện tại. Chọn từng nguồn để tải. Dữ liệu cơ bản dùng lại gói đúng phiên còn đủ trường, lịch cổ tức dùng lại gói đã quan sát trong ngày và giao dịch dùng checkpoint/cooldown của Intraday. Nếu nguồn trả 401/403, lượt tải dừng để xử lý khóa. Khi có 429, giao diện hiển thị chờ hoặc lô cần tiếp tục. Các phần nguồn độc lập có thể hoàn tất riêng.
- **Cơ hội T+** hiển thị RAW, trạng thái cuối, setup, phễu lý do và điều kiện tiếp theo. Vé hiện hữu có giá, SL, TP, R:R và hiệu lực nếu đã ghi. Phiên có 0 READY/PROBE vẫn có thể xem nhóm chờ và hồ sơ kỳ hạn. Đối chiếu từng mã với Strategy Lab bằng revision, ngày, setup và nguồn.
- **Gom · Hold · Cổ tức** đọc bốn hồ sơ nghiên cứu có cùng parent T+. Một lần nhận gói cơ bản/cổ tức có thể cập nhật revision nghiên cứu riêng. Dùng kiểm tra PIT trên từng mã nếu cần ngày biết dữ liệu. Xuất JSON/CSV từ **Kế hoạch đầu tư phiên** để lấy ID, mốc quan sát, đơn vị VNĐ, trạng thái và nguồn của cả năm kỳ hạn.
- **Danh mục & cấp vốn** dùng bảng cấp vốn theo ảnh tài khoản xác nhận. Chỉ mở tính toán trong luồng cuối phiên khi có revision thật đang dùng. Nhập lô, cổ phiếu xác nhận bán được, tiền đã thanh toán, tiền chờ và room. Hệ thống trả số cổ phiếu và tiền giữ chỗ dự kiến theo đúng revision. Trạng thái giá hoặc cấu hình không khớp bị từ chối.
- **Theo dõi phiên tới** lấy điều kiện từ quyết định lưu. Sổ Forward theo revision chấm mô hình 5/10/20 phiên khi có đủ nến và dữ liệu cùng cơ sở giá. Mở Bàn giao dịch để theo dõi trong phiên, và Sổ giao dịch để nhập khớp thực. Có thể mở bản revision cũ trong cùng danh sách quét để đối chiếu lý do và bằng chứng tại phiên gốc.

## Giới hạn dữ liệu

Chất lượng kết quả phụ thuộc vào độ phủ nguồn. Lịch ngày VNINDEX và VNDirect Finfo chưa thay thế lịch sàn, lịch công bố và cơ sở cổ tức point-in-time hoàn chỉnh. Bản cũ có thể thiếu hồ sơ kỳ hạn tương ứng hoặc Forward chưa có định danh canonical. Nến D1 mô hình hóa bán được theo lịch thanh toán, còn giờ khớp giao dịch thực lấy từ sổ giao dịch. Mô phỏng tài khoản và hồ sơ nghiên cứu phục vụ bản kế hoạch, giao dịch thực được quản lý riêng. Kiểm định Hold/cổ tức 63/126/252 phiên thuộc P4.

[Chính sách danh mục P1](RELEASE-v1.133.md) · [Bằng chứng thiết lập P2](RELEASE-v1.134.md)
