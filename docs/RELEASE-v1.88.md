# T+ Lab v1.88 · Cơ sở giá và đồng hồ phiên

- Scanner và Hold dùng chung bộ chuẩn hóa VNDirect. Chuỗi thiếu một phần giá điều chỉnh bị loại. Khi chuyển nguồn, cả chuỗi được thay thế.
- Scanner tính lại khi qua 16 giờ và nửa đêm giờ Việt Nam. Snapshot trước giờ chốt vẫn cần quét lại.
- Nhật ký và Cohort so cùng các phiên VNINDEX. Portfolio giữ yêu cầu bán nếu thiếu phiên thực hiện.

Scanner chấp nhận chuỗi toàn giá thô nếu nguồn không cung cấp bất kỳ trường điều chỉnh nào. Hold tiếp tục yêu cầu giá điều chỉnh. VPS chưa xác minh điều chỉnh. Cảnh báo chênh giá đóng cửa trên 20% chỉ yêu cầu đối chiếu nguồn và quyền cổ đông. Snapshot VNDirect cũ thiếu cơ sở giá cần quét lại, bản lưu cũ không bị tự xóa.

Mốc 16 giờ là quy ước chốt D1 của ứng dụng. Đổi ngày hoặc quay về tab qua mốc này chỉ tính lại trạng thái và không tự gọi API. Lịch hậu kiểm lấy từ VNINDEX đã tải nên không phát hiện được ngày bị thiếu đồng thời ở cả hai chuỗi. Khối lượng bằng 0 không đủ để kết luận mã bị đình chỉ.
