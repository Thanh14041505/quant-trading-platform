# v1.45.0 · Kế hoạch đã lưu cho phiên kế

## Sử dụng

1. Sau 16:00 giờ Việt Nam, cập nhật T+ Scanner với dữ liệu D đã chốt của mã và VNINDEX. Chờ phân tích hoàn tất. Nhật ký trong IndexedDB ghi lần quan sát đầu của ngày, cấu hình và tập mã. Snapshot tải trước khi nến chốt cần cập nhật lại. Cuối tuần có thể lập kế hoạch từ phiên thứ Sáu nếu cả mã và VNINDEX cùng phiên.
2. Mở T+ Scanner → Kế hoạch đã lưu. Xem tên phương pháp, entry, cap thực tế = min(mép trên vùng, cap sau phí), SL, TP1, trigger và lý do tại thời điểm lập. Mỗi lượt chỉ ghi ticket chính đã thành ứng viên, mã qua lọc, có cap khả thi và thuộc nhóm mua/thăm dò/chờ giá/chờ breakout/chờ xác nhận. Các mã thiếu giá, hết hiệu lực hoặc quá cap theo quyết định EXTENDED không vào danh sách.
3. Cập nhật giá trong phiên kế hoặc sau close. Chọn lại lượt gốc nếu vừa có lượt kế hoạch mới. Bảng so với phiên ngay sau ngày giá gốc trên lịch VNINDEX. Khi mã nghỉ giao dịch ở phiên ấy, đổi nguồn hoặc thiếu/thay đổi close gốc, bảng ghi lý do. Mốc giữ nguyên kể cả khi Scanner hiện tại chuyển phương pháp hay MA di chuyển. Thông báo hiển thị trong bảng khi feed được cập nhật, không có tiến trình polling nền riêng.
4. Lọc để xem các kế hoạch chạm vùng, chạm SL, đóng giữ hoặc có giá vượt cap. Tỷ lệ và số đếm thuộc về lượt được chọn. Một mã có thể cùng thuộc nhiều nhóm. Giá được hiển thị theo nghìn VNĐ.

## Cách đọc

Biên nến giao [entry low, cap] là “chạm vùng”. Nếu đã chạm, chưa chạm SL và close chốt từ đáy vùng trở lên thì tính “đóng giữ”. Có thể kiểm tra cả điểm vượt cap khi high > cap. D1 có thể chạm nhiều mốc trong cùng nến; bảng giữ các dấu vết chứ không mô phỏng giá khớp hoặc PnL. Nến trong phiên có thể ghi nhận chạm SL hoặc vùng, còn đóng giữ chỉ được đánh giá khi có giá chốt.

Xác nhận đòi hỏi quan sát cuối phiên kế của cùng mã, nguồn, phiên bản, cấu hình, phương pháp/episode, entry, cap, SL và TP1, có trigger thực sự. Nếu kế hoạch động đã đổi mốc hoặc thiếu quan sát, trạng thái là chưa ghi nhận xác nhận cùng kế hoạch. Khi trigger gốc còn thiếu, có xác nhận cuối phiên, high vượt cap nhưng close quay về từ cap trở xuống, có đủ bằng chứng high đã vượt cap trước quan sát cuối phiên. Các trường hợp thứ tự mơ hồ chỉ ghi sự kiện giá.

## Lưu và phục hồi

Kế hoạch được lưu cùng nhật ký DESK-11, sao lưu và nhập lại bằng chức năng nhật ký ở Bàn giao dịch. DESK-10 và cũ hơn vẫn đọc được; cohort Strength tiếp tục nhận các phiên bản tương thích. Kế hoạch mới chỉ được ghi từ lượt quan sát mới. So sánh kết quả theo version mới trong những phần nghiên cứu vốn phân tách phiên bản.

Kiểm tra VND phiên 22/07/2025 với cấu hình Replay minProfitPct=6 trên dữ liệu lưu trong dự án. CONT-1 có entry 18,42–19,12, cap 18,85, SL 17,18 và TP1 21,29 nghìn VNĐ (giá hiển thị làm tròn). Phiên kế 23/07 giao vùng, có giá vượt cap và đóng giữ; đây là quan sát trên mẫu lịch sử dùng phát triển.
