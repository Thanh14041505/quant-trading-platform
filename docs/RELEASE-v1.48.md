# T+ Lab v1.48.0 — Hồ sơ chiến thuật từng mã

Sau khi quét danh sách mã và VNINDEX, mở Strategy Lab → Hồ sơ chiến thuật từng mã. Nút chạy ghi rõ số mã đã tải. Worker chạy lần lượt từng mã và lưu kết quả vào IndexedDB sau mỗi mã. Có thể dừng, tải lại trang và chạy tiếp trong cùng trình duyệt, cùng địa chỉ app. Khi thay đổi ngày chốt hoặc dữ liệu nguồn, app tính lại. Bảng chi tiết giữ cả tổ hợp âm, thiếu mẫu và không có lệnh.

Mỗi mã được thử qua 64 tổ hợp Smart Filter và khung D/W được Strategy Lab hỗ trợ. Rule Dao Găm đa khung chỉ tính một lần. VNINDEX là chuẩn tham chiếu. Bộ nghiên cứu dùng các nến đã chốt đến phiên liền trước nến D đã chốt gần nhất của VNINDEX và yêu cầu giá của mã có mặt đúng ngày ấy. Mã thiếu dữ liệu được ghi trong danh sách lỗi. Trong phiên, ngày chốt nghiên cứu có thể lùi thêm một phiên so với lần quét sau đóng cửa.

70% đầu dùng để chọn rule có lãi ròng và lãi bình quân dương, tối thiểu 20 lệnh đóng. Xếp theo lãi bình quân mỗi lệnh, rồi số lệnh, ID và khung. 30% sau dùng để kiểm tra rule đã chọn. Nhãn bằng chứng mạnh nhất yêu cầu ít nhất 20 lệnh kiểm tra, lợi nhuận ròng và trung bình dương, ít nhất hai fold dương trong ba fold, và kết quả dương khi tăng chi phí. Mô phỏng dùng phí và trượt giá trong cấu hình, thoát theo rule, SL tín hiệu, tối đa 20 phiên và tối thiểu ba phiên trước khi bán.

Trong Bảng Scanner, nhãn “Đúng rule có bằng chứng lịch sử” xuất hiện khi mã có trigger đúng rule và đúng khung sau ngày chốt nghiên cứu, đồng thời vượt kiểm tra ngoài mẫu. Chi tiết mã cho biết tên rule, số lệnh test, lợi nhuận ròng và trạng thái chờ. Quyết định entry vẫn qua điều kiện của ticket. Hồ sơ lưu bản mới nhất theo mã và cấu hình, áp dụng trong Scanner. Replay theo lịch sử từng phiên và tự tải toàn bộ mã trên ba sàn nằm ngoài phạm vi bản này.

Kiểm tra bằng dữ liệu mẫu đã lưu, ngày chốt 22/10/2026. ACB có MA_FLOW khung D đứng đầu với 21 lệnh kỳ chọn. Kỳ kiểm tra có 11 lệnh, return ròng +2,85%, nhãn “Mẫu nhỏ”. VSC chưa có tổ hợp vượt điều kiện kỳ chọn. Đây là kiểm tra hành vi của phần mềm trên hai mã.
