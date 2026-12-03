# v1.44.0 · Phương pháp phù hợp tại phiên scan

Trong T+ Scanner → Bảng Scanner, xem cột Phương pháp theo cấu trúc cạnh Trade Setup / Call. Bấm mã và xem bảng phương pháp, bằng chứng đạt/thiếu, trigger, cap và SL/TP1 của đúng playbook. Giá hiển thị theo nghìn VNĐ. CSV lưu ID, trạng thái ứng viên và các phương pháp đồng hạng.

Xếp các playbook thuộc họ chủ đạo có ít nhất một bằng chứng dẫn dắt đạt. Ưu tiên setup đã hình thành, sau đó so tỷ lệ trọng số dẫn dắt đạt, rồi tỷ lệ xác nhận đạt. Tỷ lệ dùng trọng số checklist của chính playbook. Khi đồng hạng, sắp ID để hiển thị ổn định và liệt kê các tên ngang hạng. Khi toàn bộ setup còn thiếu, giao diện cho xem phương pháp gần nhất nếu có bằng chứng. CONT-1 chỉ tham gia khi có episode hợp lệ. Những họ khác có trigger và không có blocker được ghi riêng, mỗi họ chỉ ghi một lần.

Phương pháp hiển thị mô tả cấu trúc của snapshot. Các checklist khác nhau về độ khó. Xếp hạng chưa được hiệu chỉnh theo lợi nhuận hoặc lịch sử riêng từng mã. D đang hình thành được ghi rõ. Phiên và chế độ dữ liệu lấy từ Scanner. Quyền mua và quy mô vẫn qua playbook chính cùng các cổng thực thi hiện có.

Mở chẩn đoán bên dưới Scanner để xem số lượng và danh sách mã theo kết luận, gồm chưa có setup hoặc setup ngoài họ chủ đạo. Mỗi mã chỉ thuộc một nhóm. Bảng bằng chứng thiếu bên dưới có thể đếm cùng mã ở nhiều điều kiện.

Chạy local bằng Node >=22.9, npm ci, rồi npm run dev -- --port 8081. Kiểm tra với npm test và npm run build. Test hồi quy dùng dữ liệu Replay VIX/VND đóng gói trong docs/entry-v143.
